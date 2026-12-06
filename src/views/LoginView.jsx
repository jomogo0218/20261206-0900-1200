import { ClipboardList, Server } from 'lucide-react'
import { useState } from 'react'
import AuthShell from '../components/AuthShell.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useApp } from '../context/AppContext.jsx'
import { TEST_ACCOUNTS_INFO } from '../lib/seedData.js'

export default function LoginView() {
  const { login, resetDemo } = useApp()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showHints, setShowHints] = useState(false)

  const onSubmit = (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const result = login(username, password)
    setLoading(false)
    if (!result.ok) {
      setError(result.error)
    }
  }

  return (
    <AuthShell>
      <div className="animate-fade-in-up w-full max-w-md">
        <div className="rounded-2xl border border-white/60 bg-[#FFFEFB] p-6 shadow-2xl shadow-teal-950/25 sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-lg shadow-teal-700/25">
              <ClipboardList className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-teal-950">課堂管理系統</h1>
            <p className="mt-1.5 text-sm text-stone-500">請先登入以繼續使用</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-stone-700">
                帳號
              </label>
              <input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="請輸入帳號"
                className="field-focus w-full rounded-xl border border-stone-200 bg-[#FFFEFB] px-4 py-3 text-stone-900 outline-none transition-all duration-200 placeholder:text-stone-400"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-stone-700">
                密碼
              </label>
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            <div
              className={`overflow-hidden transition-all duration-200 ${error ? 'max-h-16 opacity-100' : 'max-h-0 opacity-0'}`}
            >
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !username || !password}
              className="btn-primary w-full rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed"
            >
              {loading ? '登入中…' : '登入'}
            </button>
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50/70 px-3 py-2.5 text-xs text-teal-800/80">
            <Server className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>已連線到伺服器：請使用您的個人帳號登入</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className="font-medium text-teal-700 transition-all duration-200 hover:text-teal-800"
            >
              {showHints ? '隱藏測試帳號' : '顯示測試帳號'}
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="text-stone-400 transition-all duration-200 hover:text-rose-600"
            >
              清空測試資料
            </button>
          </div>

          {showHints && (
            <div className="mt-3 space-y-2 rounded-xl border border-stone-200/80 bg-[#F7F4EE] p-3 text-xs text-stone-600">
              {TEST_ACCOUNTS_INFO.map((a) => (
                <button
                  key={a.username}
                  type="button"
                  onClick={() => {
                    setUsername(a.username)
                    setPassword(a.password)
                    setError('')
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition-all duration-200 hover:bg-[#FFFEFB]"
                >
                  <span>
                    <span className="font-semibold text-stone-800">{a.username}</span>
                    <span className="text-stone-400"> / {a.password}</span>
                  </span>
                  <span className="text-stone-400">{a.role}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </AuthShell>
  )
}
