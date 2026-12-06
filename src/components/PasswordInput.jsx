import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

export default function PasswordInput({
  value,
  onChange,
  placeholder = '請輸入密碼',
  id = 'password',
  autoComplete = 'current-password',
}) {
  const [show, setShow] = useState(false)

  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-xl border border-stone-200 bg-[#FFFEFB] px-4 py-3 pr-12 text-stone-900 outline-none transition-all duration-200 placeholder:text-stone-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition-all duration-200 hover:bg-stone-100 hover:text-stone-700"
        aria-label={show ? '隱藏密碼' : '顯示密碼'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}
