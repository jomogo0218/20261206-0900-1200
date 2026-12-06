import { X } from 'lucide-react'
import { useEffect } from 'react'

export default function Modal({ open, title, onClose, children, wide = false }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-teal-950/45 backdrop-blur-[2px]"
        aria-label="關閉"
        onClick={onClose}
      />
      <div
        className={`animate-modal-in relative w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-auto rounded-2xl border border-stone-200/80 bg-[#FFFEFB] shadow-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-[#FFFEFB]/95 px-5 py-4 backdrop-blur">
          <h3 className="text-lg font-semibold text-stone-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-stone-500 transition-all duration-200 hover:bg-stone-100 hover:text-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}
