import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import Modal from '../components/Modal.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useApp } from '../context/AppContext.jsx'
import { ROLE_LABELS, ROLES, SUBJECTS } from '../lib/constants.js'

export default function AccountManageView() {
  const { data, user, currentClassId, setView, showToast, ds } = useApp()
  const classes = ds.getClasses(data)
  const users = ds.getUsers(data)
  const [editing, setEditing] = useState(null)
  const [showClassForm, setShowClassForm] = useState(false)
  const [className, setClassName] = useState('')

  const fromClassSelect = !currentClassId

  const sortedUsers = useMemo(
    () =>
      [...users].sort((a, b) => {
        const order = { admin: 0, teacher: 1, ta: 2, student: 3 }
        return (order[a.role] ?? 9) - (order[b.role] ?? 9)
      }),
    [users],
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      <div className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={() => setView(fromClassSelect ? 'classSelect' : 'dashboard')}
          className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {fromClassSelect ? '返回選班' : '返回主選單'}
        </button>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">帳號管理</h1>
            <p className="mt-1 text-sm text-slate-500">建立帳號、設定角色與各科小老師科目權限</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditing({
                id: null,
                username: '',
                password: '',
                displayName: '',
                role: ROLES.STUDENT,
                classIds: currentClassId ? [currentClassId] : [],
                subjects: [],
                studentId: null,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-md"
          >
            <Plus className="h-4 w-4" />
            建立帳號
          </button>
        </div>

        <section className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">班級管理</h2>
            <button
              type="button"
              onClick={() => {
                setClassName('')
                setShowClassForm(true)
              }}
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              ＋ 新增班級
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
              >
                {c.name}
                {user?.role === 'admin' && (
                  <button
                    type="button"
                    title="刪除班級"
                    onClick={() => {
                      if (confirm(`確定刪除班級「${c.name}」及相關資料？`)) {
                        ds.deleteClass(c.id, user)
                        showToast('已刪除班級', 'success')
                      }
                    }}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </section>

        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">帳號</th>
                  <th className="px-4 py-3 text-left font-medium">顯示名稱</th>
                  <th className="px-4 py-3 text-left font-medium">角色</th>
                  <th className="px-4 py-3 text-left font-medium">班級／科目</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {sortedUsers.map((u) => {
                  const classNames = (u.classIds || [])
                    .map((id) => classes.find((c) => c.id === id)?.name || id)
                    .join('、')
                  return (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-medium text-slate-800">{u.username}</td>
                      <td className="px-4 py-3 text-slate-700">{u.displayName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {classNames || '—'}
                        {u.role === 'ta' && u.subjects?.length
                          ? `・${u.subjects.join('、')}`
                          : ''}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...u,
                              password: '',
                              classIds: u.classIds || [],
                              subjects: u.subjects || [],
                            })
                          }
                          className="mr-2 inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`確定刪除帳號「${u.username}」？`)) {
                              const res = ds.deleteUser(u.id, user)
                              if (!res.ok) showToast(res.error, 'error')
                              else showToast('已刪除帳號', 'success')
                            }
                          }}
                          className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editing && (
        <UserFormModal
          key={editing.id || 'new'}
          initial={editing}
          classes={classes}
          students={data.students}
          onClose={() => setEditing(null)}
          onSave={(payload) => {
            const res = ds.upsertUser(payload, user)
            if (!res.ok) {
              showToast(res.error, 'error')
              return
            }
            showToast(payload.id ? '已更新帳號' : '已建立帳號', 'success')
            setEditing(null)
          }}
        />
      )}

      <Modal open={showClassForm} title="新增班級" onClose={() => setShowClassForm(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!className.trim()) return
            const res = ds.upsertClass({ name: className.trim() }, user)
            if (!res.ok) showToast(res.error, 'error')
            else {
              showToast('已新增班級', 'success')
              setShowClassForm(false)
            }
          }}
          className="space-y-3"
        >
          <input
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="例如：國二3"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white"
          >
            建立
          </button>
        </form>
      </Modal>
    </div>
  )
}

function UserFormModal({ initial, classes, students, onClose, onSave }) {
  const [form, setForm] = useState(initial)

  const classStudents = useMemo(() => {
    const classId = form.classIds?.[0]
    if (!classId) return []
    return students
      .filter((s) => s.classId === classId)
      .sort((a, b) => a.seatNo.localeCompare(b.seatNo, 'zh-Hant', { numeric: true }))
  }, [students, form.classIds])

  const toggleSubject = (subject) => {
    const set = new Set(form.subjects || [])
    if (set.has(subject)) set.delete(subject)
    else set.add(subject)
    setForm({ ...form, subjects: [...set] })
  }

  return (
    <Modal open title={form.id ? '編輯帳號' : '建立帳號'} onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.username.trim() || !form.displayName.trim()) return
          if (form.role === 'ta' && !(form.subjects || []).length) {
            alert('小老師必須指定至少一個負責科目')
            return
          }
          onSave(form)
        }}
        className="space-y-3"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">帳號</span>
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">顯示名稱</span>
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
              required
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">
            {form.id ? '重設密碼（留空則不變更）' : '密碼'}
          </span>
          <PasswordInput
            value={form.password || ''}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="new-password"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">角色權限</span>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
          >
            {Object.entries(ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">所屬班級</p>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => {
              const checked = (form.classIds || []).includes(c.id)
              return (
                <label
                  key={c.id}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-all duration-200 ${
                    checked
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => {
                      const set = new Set(form.classIds || [])
                      if (set.has(c.id)) set.delete(c.id)
                      else set.add(c.id)
                      setForm({ ...form, classIds: [...set] })
                    }}
                  />
                  {c.name}
                </label>
              )
            })}
          </div>
        </div>

        {form.role === 'ta' && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">負責科目（可多選）</p>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((s) => {
                const checked = (form.subjects || []).includes(s)
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSubject(s)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-all duration-200 ${
                      checked
                        ? 'border-violet-500 bg-violet-50 text-violet-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {form.role === 'student' && (
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">綁定學生（座號）</span>
            <select
              value={form.studentId || ''}
              onChange={(e) => setForm({ ...form, studentId: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
            >
              <option value="">— 請選擇 —</option>
              {classStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.seatNo} {s.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white"
        >
          儲存
        </button>
      </form>
    </Modal>
  )
}
