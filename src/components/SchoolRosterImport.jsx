import { Download, FileSpreadsheet, ImageIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { useApp } from '../context/AppContext.jsx'
import { buildSampleRosterWorkbook, parseRosterFile } from '../lib/rosterImport.js'
import { downloadBlob } from '../lib/utils.js'

const IMAGE_RE = /\.(png|jpe?g|webp|gif|bmp)$/i

function isImageUpload(file) {
  return Boolean(file?.type?.startsWith('image/') || IMAGE_RE.test(file?.name || ''))
}

export default function SchoolRosterImport() {
  const { user, showToast, ds } = useApp()
  const fileRef = useRef(null)
  const [parsing, setParsing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)

  if (user?.role !== 'admin') return null

  const runParse = async (file) => {
    if (!file) return
    setParsing(true)
    setResult(null)
    setOcrProgress(null)
    try {
      const opts = {
        schoolWide: true,
        mimeType: file.type,
        onProgress: (p) => setOcrProgress(p),
      }
      let parsed
      if (isImageUpload(file)) {
        parsed = await parseRosterFile(file, file.name || 'screenshot.png', {
          ...opts,
          file,
        })
      } else {
        const buffer = await file.arrayBuffer()
        parsed = await parseRosterFile(buffer, file.name, opts)
      }
      if (!parsed.ok) {
        showToast(parsed.error, 'error')
        return
      }
      setPreview(parsed)
      const teacherCount = parsed.teachers?.length || 0
      showToast(
        `已偵測 ${parsed.rows.length} 人・${parsed.classNames?.length || 0} 班` +
          (teacherCount ? `・${teacherCount} 位導師` : ''),
        'success',
      )
    } catch {
      showToast(
        '讀取失敗，請上傳 .xlsx／.xls／.csv／PDF，或清晰截圖圖片',
        'error',
      )
    } finally {
      setParsing(false)
      setOcrProgress(null)
    }
  }

  const onPickFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    await runParse(file)
  }

  const applyImport = () => {
    if (!preview?.rows?.length) return
    const res = ds.importSchoolRoster(preview.rows, user, {
      teachers: preview.teachers || [],
    })
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setResult(res)
    setPreview(null)
    const tCount =
      (res.createdTeacherAccounts?.length || 0) + (res.updatedTeacherAccounts?.length || 0)
    showToast(
      `全校名冊已匯入 ${res.count} 人` + (tCount ? `・已設定 ${tCount} 位導師` : ''),
      'success',
    )
  }

  const downloadSample = () => {
    const wb = buildSampleRosterWorkbook({ schoolWide: true })
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    downloadBlob(
      new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      '全校名冊範本.xlsx',
    )
  }

  const progressPct =
    ocrProgress && typeof ocrProgress.progress === 'number'
      ? Math.round(Math.min(1, Math.max(0, ocrProgress.progress)) * 100)
      : null

  return (
    <section className="mt-5 rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/80 via-[#FFFEFB] to-[#FFFEFB] p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-teal-950">全校名冊匯入</h2>
          <p className="mt-1 text-sm text-stone-500">
            僅管理員可操作。支援「國一1 黃佩綾」這類標題：自動分班並建立導師帳號（如
            t11），學生帳密＝學號。教師不可自行改名冊。也可上傳名冊截圖圖片辨識。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={parsing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-3 py-2 text-sm font-semibold text-white shadow-md disabled:opacity-60"
          >
            {parsing ? (
              <ImageIcon className="h-4 w-4 animate-pulse" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            {parsing
              ? progressPct != null
                ? `辨識中 ${progressPct}%…`
                : '解析中…'
              : '上傳全校名冊（xlsx／pdf／截圖）'}
          </button>
          <button
            type="button"
            onClick={downloadSample}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-[#F7F4EE]"
          >
            <Download className="h-4 w-4" />
            下載 xlsx 範本
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.XLSX,.xls,.XLS,.csv,.CSV,.pdf,.PDF,.png,.PNG,.jpg,.JPG,.jpeg,.JPEG,.webp,.WEBP,.gif,.GIF,.bmp,.BMP,application/pdf,text/csv,image/png,image/jpeg,image/webp,image/gif,image/bmp,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            className="hidden"
            onChange={onPickFile}
          />
        </div>
      </div>

      {parsing && progressPct != null && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs text-stone-500">
            <span>截圖 OCR 辨識中（首次會下載語系檔）</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {preview && (
        <div className="mt-4 animate-fade-in-up rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-stone-800">
                預覽：{preview.rows.length} 人
                {preview.classNames?.length
                  ? `・班級 ${preview.classNames.join('、')}`
                  : ''}
              </p>
              <p className="mt-0.5 text-xs text-stone-400">
                偵測：標題班級／導師、座號、姓名、學號
                {preview.layout?.includes('ocr') ? '（截圖 OCR）' : ''}
              </p>
              {!!preview.teachers?.length && (
                <p className="mt-1 text-xs text-teal-800">
                  導師：
                  {preview.teachers
                    .map((t) => `${t.className}→${t.teacherName}`)
                    .join('、')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={applyImport}
              className="rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              確認匯入全校名冊
            </button>
          </div>
          <div className="mt-3 max-h-56 overflow-auto rounded-lg border border-stone-100">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-[#F7F4EE] text-stone-500">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">班級</th>
                  <th className="px-3 py-2 text-left font-medium">座號</th>
                  <th className="px-3 py-2 text-left font-medium">學號</th>
                  <th className="px-3 py-2 text-left font-medium">姓名</th>
                  <th className="px-3 py-2 text-left font-medium">帳密</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 50).map((r) => (
                  <tr key={`${r.className}-${r.studentNo}`} className="border-t border-stone-100">
                    <td className="px-3 py-1.5 text-stone-700">{r.className}</td>
                    <td className="px-3 py-1.5 tabular-nums text-stone-700">{r.seatNo}</td>
                    <td className="px-3 py-1.5 tabular-nums text-stone-700">{r.studentNo}</td>
                    <td className="px-3 py-1.5 text-stone-800">{r.name}</td>
                    <td className="px-3 py-1.5 tabular-nums text-teal-800">{r.studentNo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.rows.length > 50 && (
            <p className="mt-2 text-xs text-stone-400">僅顯示前 50 筆預覽…</p>
          )}
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          <p className="font-semibold">
            匯入完成：共 {result.count} 人
            {result.createdClasses?.length
              ? `・新建班級 ${result.createdClasses.join('、')}`
              : ''}
          </p>
          {result.classStats && (
            <p className="mt-1 text-xs text-teal-800/80">
              {Object.entries(result.classStats)
                .map(([k, v]) => `${k} ${v}人`)
                .join('・')}
            </p>
          )}
          {(result.createdTeacherAccounts?.length > 0 ||
            result.updatedTeacherAccounts?.length > 0) && (
            <div className="mt-2 space-y-1 text-xs">
              <p className="font-semibold text-teal-900">導師帳號</p>
              {[
                ...(result.createdTeacherAccounts || []),
                ...(result.updatedTeacherAccounts || []),
              ].map((t) => (
                <p key={`${t.username}-${t.name}`}>
                  {t.name}（{(t.classes || []).join('、')}）→ 帳號 {t.username}
                  {t.password && t.password !== '(沿用原密碼)'
                    ? `／密碼 ${t.password}`
                    : '／沿用原密碼'}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
