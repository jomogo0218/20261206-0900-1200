import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import PasswordInput from '../components/PasswordInput.jsx'
import { useApp } from '../context/AppContext.jsx'

export default function ChangePasswordView() {
  const { user, setView, showToast, ds } = useApp()
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const back = () => {
    if (user?.role === 'student') setView('studentReport')
    else if (user?.role === 'ta') setView('gradeTable')
    else setView('dashboard')
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (newPassword !== confirm) {
      showToast('兩次新密碼不一致', 'error')
      return
    }
    const res = ds.changePassword(user.id, oldPassword, newPassword)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    showToast('密碼已更新', 'success')
    back()
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      <div className="mx-auto max-w-md px-4 pt-16 sm:pt-20">
        <button
          type="button"
          onClick={back}
          className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          返回
        </button>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">修改我的密碼</h1>
          <p className="mt-1 text-sm text-slate-500">請輸入目前密碼與新密碼</p>
          <form onSubmit={onSubmit} className="mt-5 space-y-3">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">目前密碼</span>
              <PasswordInput
                id="old-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">新密碼</span>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">確認新密碼</span>
              <PasswordInput
                id="confirm-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 text-sm font-semibold text-white shadow-md"
            >
              儲存新密碼
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
