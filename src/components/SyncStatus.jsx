import { useApp } from '../context/AppContext.jsx'

export default function SyncStatus() {
  const { user, roleLabel, onlineCount, backendMode } = useApp()
  if (!user) return null

  return (
    <div className="pointer-events-none fixed right-3 top-3 z-50 sm:right-5 sm:top-4">
      <div className="pointer-events-auto inline-flex max-w-[min(92vw,420px)] items-center gap-2 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-xs text-slate-700 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:text-sm">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="pulse-dot absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        <span className="truncate">
          即時同步・{user.displayName}（{roleLabel}）・線上{' '}
          <span className="tabular-nums font-semibold text-slate-900">{onlineCount}</span> 人
        </span>
        <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 sm:inline">
          {backendMode === 'firebase' ? 'Cloud' : 'Local'}
        </span>
      </div>
    </div>
  )
}
