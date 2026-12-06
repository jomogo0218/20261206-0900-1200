import { Cloud, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { useApp } from '../context/AppContext.jsx'
import {
  DEFAULT_SHEETS_WEBAPP_URL,
  getSheetsWebAppUrl,
  setSheetsWebAppUrl,
} from '../lib/sheetsConfig.js'
import { sheetsPing } from '../lib/sheetsSync.js'

export default function CloudSetupModal({ open, onClose }) {
  const { user, showToast, ds, refresh } = useApp()
  const [url, setUrl] = useState('')
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState(() => ds.getSheetsStatus())

  useEffect(() => {
    if (open) setUrl(getSheetsWebAppUrl() || DEFAULT_SHEETS_WEBAPP_URL)
  }, [open])

  useEffect(() => {
    return ds.subscribeSheetsStatus(setStatus)
  }, [ds])

  if (user?.role !== 'admin') return null

  const save = async () => {
    setSheetsWebAppUrl(url)
    setTesting(true)
    try {
      if (!url.trim()) {
        await ds.reconnectSheets()
        refresh()
        showToast('已改回本機模式', 'success')
        onClose?.()
        return
      }
      const ping = await sheetsPing(url.trim())
      if (!ping.ok) {
        showToast(ping.error || '連線失敗，請檢查部署權限', 'error')
        return
      }
      const res = await ds.reconnectSheets()
      refresh()
      if (!res.ok && !res.seeded) {
        showToast(res.error || '同步失敗', 'error')
        return
      }
      showToast('已連接 Google 試算表雲端', 'success')
      onClose?.()
    } catch (err) {
      showToast(err?.message || '連線失敗', 'error')
    } finally {
      setTesting(false)
    }
  }

  return (
    <Modal open={open} title="Google 試算表雲端" onClose={onClose} wide>
      <div className="space-y-4 text-sm text-stone-600">
        <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
          <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <p className="font-medium text-teal-950">多裝置同步成績與帳號</p>
            <p className="mt-1 text-xs text-teal-900/80">
              狀態：{status.message}
              {status.updatedAt ? `・${status.updatedAt}` : ''}
            </p>
          </div>
        </div>

        <ol className="list-decimal space-y-2 pl-5 text-stone-600">
          <li>新建一個 Google 試算表</li>
          <li>
            擴充功能 → Apps Script，貼上專案內{' '}
            <code className="rounded bg-stone-100 px-1 text-xs">google-apps-script/Code.gs</code>{' '}
            全部內容並儲存
          </li>
          <li>
            部署 → 新增部署 → 網頁應用程式
            <ul className="mt-1 list-disc pl-5 text-xs text-stone-500">
              <li>執行身分：我</li>
              <li>具有存取權的使用者：任何人</li>
            </ul>
          </li>
          <li>複製網址，貼到下方後按「儲存並連線」</li>
        </ol>

        <a
          href="https://sheets.google.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-800"
        >
          開啟 Google 試算表
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <label className="block">
          <span className="mb-1.5 block font-medium text-stone-700">
            Apps Script 網頁應用程式網址
          </span>
          <textarea
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            rows={3}
            placeholder="https://script.google.com/macros/s/…/exec"
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 font-mono text-xs outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
          />
        </label>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 px-4 py-2 text-stone-600"
          >
            取消
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={() => void save()}
            className="rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            {testing ? '連線中…' : '儲存並連線'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
