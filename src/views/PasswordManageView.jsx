import { ArrowLeft, KeyRound, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import Modal from '../components/Modal.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useApp } from '../context/AppContext.jsx'
import { ROLE_LABELS } from '../lib/constants.js'

export default function PasswordManageView() {
  const { data, user, setView, currentClassId, showToast, ds } = useApp()
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const isAdmin = user?.role === 'admin'
  const users = isAdmin ? ds.getUsersForAdminPasswordManage(user, data) : []
  const classes = ds.getClasses(data)

  const filtered = useMemo(() => {
    let list = users
    if (roleFilter !== 'all') list = list.filter((u) => u.role === roleFilter)
    const keyword = q.trim().toLowerCase()
    if (keyword) {
      list = list.filter(
        (u) =>
          u.username.toLowerCase().includes(keyword) ||
          (u.displayName || '').toLowerCase().includes(keyword),
      )
    }
    return list
  }, [users, roleFilter, q])

  const back = () => {
    if (currentClassId) setView('dashboard')
    else setView('classSelect')
  }

  if (!isAdmin) {
    return (
      <div className="page-shell flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <p className="text-stone-500">僅系統管理員可使用密碼管理</p>
        <button type="button" onClick={back} className="text-teal-700">
          返回
        </button>
      </div>
    )
  }

  const openEdit = (u) => {
    setEditing(u)
    setNewPassword('')
    setConfirm('')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!editing) return
    if (newPassword !== confirm) {
      showToast('兩次新密碼不一致', 'error')
      return
    }
    const res = ds.adminSetPassword(editing.id, newPassword, user)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    showToast(`已更新「${editing.username}」的密碼`, 'success')
    setEditing(null)
    setNewPassword('')
    setConfirm('')
  }

  return (
    <div className="page-shell pb-12">
      <div className="mx-auto max-w-5xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={back}
          className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"
        >
          <ArrowLeft className="h-4 w-4" />
          返回
        </button>

        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-teal-950">
              <KeyRound className="h-6 w-6 text-teal-700" />
              密碼管理
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              僅系統管理員可重設他人密碼；請妥善保管帳密資訊。
            </p>
          </div>
        </header>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜尋帳號或姓名…"
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
            />
          </label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500"
          >
            <option value="all">全部角色</option>
            <option value="admin">管理員</option>
            <option value="teacher">教師</option>
            <option value="ta">小老師</option>
            <option value="student">學生</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-[#FFFEFB] shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[#F7F4EE] text-stone-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">帳號</th>
                  <th className="px-4 py-3 text-left font-medium">顯示名稱</th>
                  <th className="px-4 py-3 text-left font-medium">角色</th>
                  <th className="px-4 py-3 text-left font-medium">班級</th>
                  <th className="px-4 py-3 text-left font-medium">目前密碼</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const classNames = (u.classIds || [])
                    .map((id) => classes.find((c) => c.id === id)?.name || id)
                    .join('、')
                  return (
                    <tr key={u.id} className="border-t border-stone-100">
                      <td className="px-4 py-3 font-medium text-stone-800">{u.username}</td>
                      <td className="px-4 py-3 text-stone-700">{u.displayName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-500">{classNames || '—'}</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-teal-800">
                        {u.password || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          重設密碼
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {!filtered.length && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                      沒有符合的帳號
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `重設密碼：${editing.username}` : '重設密碼'}
      >
        {editing && (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-stone-500">
              {editing.displayName}（{ROLE_LABELS[editing.role]}）・目前密碼{' '}
              <span className="font-medium text-teal-800">{editing.password}</span>
            </p>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-stone-700">新密碼</span>
              <PasswordInput
                id="admin-new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-stone-700">確認新密碼</span>
              <PasswordInput
                id="admin-confirm-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-sm text-stone-600"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                儲存
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
