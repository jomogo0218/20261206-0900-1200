import { ArrowLeft, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { useApp } from '../context/AppContext.jsx'
import {
  buildSampleRosterWorkbook,
  parseRosterFile,
  parseRosterText,
} from '../lib/rosterImport.js'
import { downloadBlob } from '../lib/utils.js'

export default function RosterView() {
  const { data, user, currentClassId, setView, showToast, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const students = ds.getStudents(currentClassId, data)
  const isAdmin = user?.role === 'admin'
  const fileRef = useRef(null)

  const [text, setText] = useState('')
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [parsing, setParsing] = useState(false)

  const applyImport = (rows) => {
    const res = ds.importRoster(currentClassId, rows, user)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setResult(res)
    setPreview(null)
    showToast(`已匯入 ${res.count} 位學生`, 'success')
  }

  const onPickFile = async (e) => {
    if (!isAdmin) {
      showToast('僅管理員可匯入名冊', 'error')
      return
    }
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setParsing(true)
    setResult(null)
    try {
      const buffer = await file.arrayBuffer()
      const parsed = await parseRosterFile(buffer, file.name)
      if (!parsed.ok) {
        showToast(parsed.error, 'error')
        return
      }
      setPreview(parsed)
      showToast(`已偵測 ${parsed.rows.length} 筆資料，請確認後匯入`, 'success')
    } catch {
      showToast('讀取檔案失敗，請確認為 Excel／CSV／可選文字的 PDF', 'error')
    } finally {
      setParsing(false)
    }
  }

  const importFromText = () => {
    if (!isAdmin) {
      showToast('僅管理員可匯入名冊', 'error')
      return
    }
    const parsed = parseRosterText(text)
    if (!parsed.ok) {
      showToast(parsed.error, 'error')
      return
    }
    setPreview({
      ...parsed,
      mapping: { seat: '文字解析', studentNo: '文字解析', name: '文字解析' },
      filename: '貼上文字',
    })
  }

  const downloadSample = () => {
    const wb = buildSampleRosterWorkbook()
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    downloadBlob(
      new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      '班級名冊範本.xlsx',
    )
  }

  return (
    <div className="page-shell pb-12">
      <div className="mx-auto max-w-3xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"
        >
          <ArrowLeft className="h-4 w-4" />
          返回主選單
        </button>
        <h1 className="text-2xl font-bold text-teal-950">學生名冊</h1>
        <p className="mt-1 text-sm text-stone-500">
          {cls?.name}・
          {isAdmin
            ? '可匯入本班名冊；全校名冊請至「帳號管理」上傳'
            : '僅供檢視（名冊由管理員匯入，教師不可修改）'}
        </p>

        {isAdmin ? (
          <div className="mt-5 rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={parsing}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/20 transition-all duration-200 hover:from-teal-500 hover:to-teal-600 disabled:opacity-60"
              >
                <FileSpreadsheet className="h-4 w-4" />
                {parsing ? '解析中…' : '上傳本班 Excel／CSV／PDF'}
              </button>
              <button
                type="button"
                onClick={downloadSample}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 transition-all duration-200 hover:bg-[#F7F4EE]"
              >
                <Download className="h-4 w-4" />
                下載範本
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/pdf"
                className="hidden"
                onChange={onPickFile}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-stone-400">
              本班匯入需含「姓名／學號」（座號可選）。全校一次匯入請回選班頁的「帳號管理」。
            </p>

            <div className="my-5 h-px bg-stone-100" />

            <label className="mb-2 block text-sm font-medium text-stone-700">
              或貼上文字名單（可選）
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              className="w-full rounded-xl border border-stone-200 px-3 py-3 font-mono text-sm outline-none transition-all duration-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
              placeholder={'01 1140101 王小明\n02 1140102 陳雅婷'}
            />
            <button
              type="button"
              onClick={importFromText}
              className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 transition-all duration-200 hover:bg-teal-100"
            >
              <Upload className="h-4 w-4" />
              解析文字並預覽
            </button>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-stone-200/80 bg-[#FFFEFB] px-4 py-3 text-sm text-stone-500 shadow-sm">
            名冊由管理員於「帳號管理 → 全校名冊匯入」維護，教師僅能查看本班名單。
          </div>
        )}

        {isAdmin && preview && (
          <div className="mt-5 animate-fade-in-up rounded-2xl border border-teal-200/80 bg-[#FFFEFB] p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-teal-950">匯入預覽</h2>
                <p className="mt-1 text-sm text-stone-500">
                  來源：{preview.filename || '文字'}・共 {preview.rows.length} 人
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyImport(preview.rows)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                確認匯入 {preview.rows.length} 人
              </button>
            </div>
            <div className="mt-4 max-h-72 overflow-auto rounded-xl border border-stone-200">
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 bg-[#F7F4EE] text-stone-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">座號</th>
                    <th className="px-3 py-2 text-left font-medium">學號</th>
                    <th className="px-3 py-2 text-left font-medium">姓名</th>
                    <th className="px-3 py-2 text-left font-medium">帳號／密碼</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={`${r.studentNo}-${r.seatNo}`} className="border-t border-stone-100">
                      <td className="px-3 py-2 tabular-nums text-stone-700">{r.seatNo}</td>
                      <td className="px-3 py-2 tabular-nums text-stone-700">{r.studentNo}</td>
                      <td className="px-3 py-2 text-stone-800">{r.name}</td>
                      <td className="px-3 py-2 tabular-nums text-teal-800">
                        {r.studentNo} / {r.studentNo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isAdmin && result && (
          <div className="mt-5 animate-fade-in-up rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
            <p className="font-semibold">匯入完成：共 {result.count} 人</p>
          </div>
        )}

        <div className="mt-5 overflow-hidden rounded-2xl border border-stone-200/80 bg-[#FFFEFB] shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="bg-[#F7F4EE] text-stone-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">座號</th>
                <th className="px-4 py-3 text-left font-medium">學號</th>
                <th className="px-4 py-3 text-left font-medium">姓名</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-t border-stone-100">
                  <td className="px-4 py-2.5 tabular-nums font-medium text-stone-700">
                    {s.seatNo}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-stone-600">
                    {s.studentNo || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-stone-800">{s.name}</td>
                </tr>
              ))}
              {!students.length && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-stone-400">
                    {isAdmin ? '尚無名冊，請上傳匯入' : '尚無名冊，請聯絡管理員匯入'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
