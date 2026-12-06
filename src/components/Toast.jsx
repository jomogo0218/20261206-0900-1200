import { CheckCircle2, Info, AlertTriangle } from 'lucide-react'

export default function Toast({ toast }) {
  if (!toast) return null
  const Icon =
    toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertTriangle : Info
  const colors =
    toast.type === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : toast.type === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-slate-200 bg-white text-slate-800'

  return (
    <div className="fixed bottom-5 left-1/2 z-[90] w-[min(92vw,380px)] -translate-x-1/2 animate-fade-in-up">
      <div
        className={`flex items-center gap-2 rounded-2xl border px-4 py-3 shadow-xl ${colors}`}
      >
        <Icon className="h-5 w-5 shrink-0" />
        <p className="text-sm font-medium">{toast.message}</p>
      </div>
    </div>
  )
}
