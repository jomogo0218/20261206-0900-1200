import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import Modal from '../components/Modal.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import SchoolRosterImport from '../components/SchoolRosterImport.jsx'
import { useApp } from '../context/AppContext.jsx'
import { canViewPassword, ROLE_LABELS, ROLES, SUBJECTS } from '../lib/constants.js'

function gradeOfClassName(name = '') {
  const m = String(name).match(/國([一二三四五六])/)
  if (m) return `國${m[1]}`
  if (/^7/.test(name) || /七年/.test(name)) return '國一'
  if (/^8/.test(name) || /八年/.test(name)) return '國二'
  if (/^9/.test(name) || /九年/.test(name)) return '國三'
  return '其他'
}

const GRADE_OPTIONS = ['全部年級', '國一', '國二', '國三', '其他']
const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: '全部角色' },
  { value: 'admin', label: '管理員' },
  { value: 'teacher', label: '教師' },
  { value: 'ta', label: '小老師' },
  { value: 'student', label: '學生' },
]

function FilterSelect({ label, value, onChange, children }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-stone-600">
      <span className="shrink-0 font-medium text-stone-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none transition-all duration-200 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
      >
        {children}
      </select>
    </label>
  )
}

export default function AccountManageView() {
  const { data, user, currentClassId, setView, showToast, ds } = useApp()
  const classes = ds.getAccessibleClasses(user, data)
  const users = ds.getUsersVisibleTo(user, { classId: currentClassId || undefined }, data)
  const [editing, setEditing] = useState(null)
  const [showClassForm, setShowClassForm] = useState(false)
  const [className, setClassName] = useState('')
  const [gradeFilter, setGradeFilter] = useState('全部年級')
  const [roleFilter, setRoleFilter] = useState('all')
  const [classFilter, setClassFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState(() => new Set())

  const fromClassSelect = !currentClassId
  const currentClassName = currentClassId
    ? ds.getClassById(currentClassId, data)?.name
    : null

  const filteredClasses = useMemo(() => {
    if (gradeFilter === '全部年級') return classes
    return classes.filter((c) => gradeOfClassName(c.name) === gradeFilter)
  }, [classes, gradeFilter])

  const classesByGrade = useMemo(() => {
    const groups = {}
    for (const c of filteredClasses) {
      const g = gradeOfClassName(c.name)
      if (!groups[g]) groups[g] = []
      groups[g].push(c)
    }
    return groups
  }, [filteredClasses])

  const sortedUsers = useMemo(() => {
    let list = [...users]
    if (roleFilter !== 'all') {
      list = list.filter((u) => u.role === roleFilter)
    }
    if (classFilter !== 'all') {
      list = list.filter((u) => (u.classIds || []).includes(classFilter))
    } else if (gradeFilter !== '全部年級') {
      const gradeClassIds = new Set(
        classes.filter((c) => gradeOfClassName(c.name) === gradeFilter).map((c) => c.id),
      )
      list = list.filter(
        (u) =>
          u.role === 'admin' ||
          (u.classIds || []).some((id) => gradeClassIds.has(id)),
      )
    }
    return list.sort((a, b) => {
      const order = { admin: 0, teacher: 1, ta: 2, student: 3 }
      return (order[a.role] ?? 9) - (order[b.role] ?? 9)
    })
  }, [users, roleFilter, classFilter, gradeFilter, classes])

  const selectableUsers = useMemo(
    () => sortedUsers.filter((u) => u.id !== user?.id),
    [sortedUsers, user?.id],
  )
  const allSelectableSelected =
    selectableUsers.length > 0 && selectableUsers.every((u) => selectedIds.has(u.id))
  const selectedCount = [...selectedIds].filter((id) =>
    selectableUsers.some((u) => u.id === id),
  ).length

  const clearSelection = () => setSelectedIds(new Set())

  const toggleOne = (id) => {
    if (id === user?.id) return
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAllFiltered = () => {
    if (allSelectableSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        selectableUsers.forEach((u) => next.delete(u.id))
        return next
      })
      return
    }
    setSelectedIds((prev) => {
      const next = new Set(prev)
      selectableUsers.forEach((u) => next.add(u.id))
      return next
    })
  }

  const deleteSelected = () => {
    const ids = selectableUsers.filter((u) => selectedIds.has(u.id)).map((u) => u.id)
    if (!ids.length) {
      showToast('請先勾選要刪除的帳號', 'error')
      return
    }
    if (!confirm(`確定刪除已選取的 ${ids.length} 個帳號？此操作無法復原。`)) return

    let okCount = 0
    let failMsg = ''
    for (const id of ids) {
      const res = ds.deleteUser(id, user)
      if (res.ok) okCount += 1
      else if (!failMsg) failMsg = res.error
    }
    clearSelection()
    if (okCount) showToast(`已刪除 ${okCount} 個帳號`, 'success')
    if (failMsg) showToast(failMsg, 'error')
  }

  return (
    <div className="page-shell pb-12">
      <div className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={() => setView(fromClassSelect ? 'classSelect' : 'dashboard')}
          className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {fromClassSelect ? '返回選班' : '返回主選單'}
        </button>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">帳號管理</h1>
            <p className="mt-1 text-sm text-stone-500">
              {currentClassName
                ? `目前範圍：${currentClassName}（僅顯示／管理此班帳號）`
                : user?.role === 'admin'
                  ? '建立帳號、設定角色與各科小老師科目權限'
                  : '查看所屬班級帳號（建立帳號／新增班級僅管理員）'}
            </p>
          </div>
          {user?.role === 'admin' && (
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-3 py-2 text-sm font-semibold text-white shadow-md"
            >
              <Plus className="h-4 w-4" />
              建立帳號
            </button>
          )}
        </div>

        {user?.role === 'admin' && <SchoolRosterImport />}

        <section className="mt-5 rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-stone-900">班級管理</h2>
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect
                label="年級"
                value={gradeFilter}
                onChange={(v) => {
                  setGradeFilter(v)
                  setClassFilter('all')
                  clearSelection()
                }}
              >
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </FilterSelect>
              {user?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setClassName('')
                    setShowClassForm(true)
                  }}
                  className="text-sm font-medium text-teal-700 hover:text-teal-800"
                >
                  ＋ 新增班級
                </button>
              )}
            </div>
          </div>

          {Object.keys(classesByGrade).length === 0 ? (
            <p className="text-sm text-stone-400">此年級尚無班級</p>
          ) : (
            <div className="space-y-4">
              {Object.entries(classesByGrade).map(([grade, list]) => (
                <div key={grade}>
                  <p className="mb-2 text-xs font-semibold tracking-wide text-teal-800/80">
                    {grade}
                    <span className="ml-1 font-normal text-stone-400">（{list.length}）</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#F7F4EE] px-3 py-1.5 text-sm text-stone-700"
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
                            className="text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-5 overflow-hidden rounded-2xl border border-stone-200/80 bg-[#FFFEFB] shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 px-4 py-3">
            <p className="mr-auto text-sm font-semibold text-stone-800">
              帳號列表
              <span className="ml-2 font-normal text-stone-400">
                {sortedUsers.length} 筆
                {selectedCount > 0 ? `・已選 ${selectedCount}` : ''}
              </span>
            </p>
            <FilterSelect
              label="角色"
              value={roleFilter}
              onChange={(v) => {
                setRoleFilter(v)
                clearSelection()
              }}
            >
              {ROLE_FILTER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="班級"
              value={classFilter}
              onChange={(v) => {
                setClassFilter(v)
                clearSelection()
                if (v !== 'all') {
                  const cls = classes.find((c) => c.id === v)
                  if (cls) setGradeFilter(gradeOfClassName(cls.name))
                }
              }}
            >
              <option value="all">全部班級</option>
              {filteredClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FilterSelect>
            <button
              type="button"
              disabled={!selectedCount}
              onClick={deleteSelected}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition-all duration-200 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              刪除選取（{selectedCount}）
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[#F7F4EE] text-stone-500">
                <tr>
                  <th className="w-12 px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allSelectableSelected}
                      onChange={toggleAllFiltered}
                      disabled={!selectableUsers.length}
                      className="h-4 w-4 rounded border-stone-300 text-teal-700"
                      title="全選目前列表"
                      aria-label="全選目前列表"
                    />
                  </th>
                  <th className="px-4 py-3 text-left font-medium">帳號</th>
                  <th className="px-4 py-3 text-left font-medium">顯示名稱</th>
                  <th className="px-4 py-3 text-left font-medium">角色</th>
                  <th
                    className="px-4 py-3 text-left font-medium"
                    title="僅可查看低一階帳號密碼；小老師與學生同階"
                  >
                    密碼
                  </th>
                  <th className="px-4 py-3 text-left font-medium">班級／科目</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {sortedUsers.map((u) => {
                  const classNames = (u.classIds || [])
                    .map((id) => classes.find((c) => c.id === id)?.name || id)
                    .join('、')
                  const isSelf = u.id === user?.id
                  const checked = selectedIds.has(u.id)
                  return (
                    <tr
                      key={u.id}
                      className={`border-t border-stone-100 ${checked ? 'bg-teal-50/40' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isSelf}
                          onChange={() => toggleOne(u.id)}
                          className="h-4 w-4 rounded border-stone-300 text-teal-700 disabled:opacity-40"
                          title={isSelf ? '無法刪除目前登入帳號' : '選取'}
                          aria-label={`選取 ${u.username}`}
                        />
                      </td>
                      <td className="px-4 py-3 font-medium text-stone-800">{u.username}</td>
                      <td className="px-4 py-3 text-stone-700">{u.displayName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-stone-700">
                        {canViewPassword(user, u) && u.password ? (
                          <span className="font-medium text-teal-800">{u.password}</span>
                        ) : (
                          <span className="text-stone-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-500">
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
                          className="mr-2 inline-flex rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => {
                            if (confirm(`確定刪除帳號「${u.username}」？`)) {
                              const res = ds.deleteUser(u.id, user)
                              if (!res.ok) showToast(res.error, 'error')
                              else {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev)
                                  next.delete(u.id)
                                  return next
                                })
                                showToast('已刪除帳號', 'success')
                              }
                            }
                          }}
                          className="inline-flex rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {!sortedUsers.length && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-stone-400">
                      沒有符合篩選條件的帳號
                    </td>
                  </tr>
                )}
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
            className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 py-2.5 text-sm font-semibold text-white"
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
            <span className="mb-1.5 block font-medium text-stone-700">帳號</span>
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-stone-700">顯示名稱</span>
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
              required
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-stone-700">
            {form.id ? '重設密碼（留空則不變更）' : '密碼'}
          </span>
          <PasswordInput
            value={form.password || ''}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="new-password"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-stone-700">角色權限</span>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
          >
            {Object.entries(ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">所屬班級</p>
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => {
              const checked = (form.classIds || []).includes(c.id)
              return (
                <label
                  key={c.id}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-all duration-200 ${
                    checked
                      ? 'border-teal-500 bg-teal-50 text-teal-800'
                      : 'border-stone-200 bg-[#FFFEFB] text-stone-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => {
                      // 教師／管理員僅能指派自己可存取的班級；單選切換較符合「一班一權限」操作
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
          <p className="mt-1.5 text-xs text-stone-400">帳號僅能管理所屬班級的成績與名冊</p>
        </div>

        {form.role === 'ta' && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-700">負責科目（可多選）</p>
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
                        ? 'border-teal-500 bg-teal-50 text-teal-800'
                        : 'border-stone-200 bg-[#FFFEFB] text-stone-600'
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
            <span className="mb-1.5 block font-medium text-stone-700">綁定學生（座號）</span>
            <select
              value={form.studentId || ''}
              onChange={(e) => setForm({ ...form, studentId: e.target.value || null })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15"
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
          className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 py-2.5 text-sm font-semibold text-white"
        >
          儲存
        </button>
      </form>
    </Modal>
  )
}
