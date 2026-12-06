import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import CloudSetupModal from './CloudSetupModal.jsx'

export default function SyncStatus() {
  const { user, roleLabel, onlineCount, backendMode, ds } = useApp()
  const [cloudOpen, setCloudOpen] = useState(false)
  const [sheetsStatus, setSheetsStatus] = useState(() => ds.getSheetsStatus())

  useEffect(() => ds.subscribeSheetsStatus(setSheetsStatus), [ds])

  if (!user) return null

  const modeLabel =
    backendMode === 'sheets'
      ? 'Sheet'
      : backendMode === 'firebase'
        ? 'Cloud'
        : 'Local'

  return (
    <>
      <div className="pointer-events-none fixed right-3 top-3 z-50 sm:right-5 sm:top-4">
        <div className="pointer-events-auto inline-flex max-w-[min(92vw,480px)] items-center gap-2 rounded-full border border-teal-200/70 bg-[#FFFEFB]/92 px-3 py-1.5 text-xs text-stone-700 shadow-lg shadow-teal-950/10 backdrop-blur-md sm:text-sm">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span
              className={`pulse-dot absolute inline-flex h-full w-full rounded-full opacity-75 ${
                sheetsStatus.ok || backendMode === 'local' ? 'bg-teal-400' : 'bg-amber-400'
              }`}
            />
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                sheetsStatus.ok || backendMode === 'local' ? 'bg-teal-500' : 'bg-amber-500'
              }`}
            />
          </span>
          <span className="truncate">
            即時同步・{user.displayName}（{roleLabel}）・線上{' '}
            <span className="tabular-nums font-semibold text-stone-900">{onlineCount}</span> 人
          </span>
          {user.role === 'admin' ? (
            <button
              type="button"
              onClick={() => setCloudOpen(true)}
              title={backendMode === 'sheets' ? sheetsStatus.message : '設定 Google 試算表雲端'}
              className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100"
            >
              {modeLabel}
            </button>
          ) : (
            <span className="hidden rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500 sm:inline">
              {modeLabel}
            </span>
          )}
        </div>
      </div>
      <CloudSetupModal open={cloudOpen} onClose={() => setCloudOpen(false)} />
    </>
  )
}
