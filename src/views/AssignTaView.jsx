import { ArrowLeft, UserCheck } from 'lucide-react'
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { SUBJECTS } from '../lib/constants.js'

export default function AssignTaView() {
  const { data, user, currentClassId, setView, showToast, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const canManage = user?.role === 'admin' || user?.role === 'teacher'

  const students = useMemo(
    () => (currentClassId ? ds.getStudents(currentClassId, data) : []),
    [currentClassId, data, ds],
  )

  /** 本班可被指定為小老師的帳號：學生帳號 + 已是本班小老師 */
  const candidates = useMemo(() => {
    if (!currentClassId) return []
    const studentIds = new Set(students.map((s) => s.id))
    return data.users
      .filter((u) => {
        if (u.role === 'admin' || u.role === 'teacher') return false
        if (
          (u.classIds || []).includes(currentClassId) &&
          (u.role === 'student' || u.role === 'ta')
        ) {
          return true
        }
        if (u.studentId && studentIds.has(u.studentId)) return true
        return false
      })
      .map((u) => {
        const stu = u.studentId ? students.find((s) => s.id === u.studentId) : null
        const label = stu
          ? `${stu.seatNo} ${stu.name}`
          : `${u.displayName}（${u.username}）`
        return { ...u, label, seatNo: stu?.seatNo || '' }
      })
      .sort((a, b) =>
        String(a.seatNo || a.displayName).localeCompare(
          String(b.seatNo || b.displayName),
          'zh-Hant',
          { numeric: true },
        ),
      )
  }, [currentClassId, data.users, students])

  const taMap = useMemo(
    () => (currentClassId ? ds.getClassSubjectTas(currentClassId, data) : {}),
    [currentClassId, data, ds],
  )

  if (!canManage) {
    return (
      <div className="page-shell flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <p className="text-stone-500">僅教師或管理員可指定小老師</p>
        <button type="button" onClick={() => setView('dashboard')} className="text-teal-700">
          返回主選單
        </button>
      </div>
    )
  }

  if (!cls || !currentClassId) {
    return (
      <div className="page-shell flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <p className="text-stone-500">請先選擇班級</p>
        <button type="button" onClick={() => setView('classSelect')} className="text-teal-700">
          前往選班
        </button>
      </div>
    )
  }

  const onToggle = (subject, userId, enabled) => {
    const res = ds.setSubjectTaMembership(
      { classId: currentClassId, subject, userId, enabled },
      user,
    )
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    showToast(
      enabled ? `已加入「${subject}」小老師` : `已移除「${subject}」小老師`,
      'success',
    )
  }

  return (
    <div className="page-shell pb-12">
      <div className="mx-auto max-w-2xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"
        >
          <ArrowLeft className="h-4 w-4" />
          返回主選單
        </button>

        <header className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-teal-950">
            <UserCheck className="h-6 w-6 text-teal-700" />
            選各科小老師
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            班級{' '}
            <span className="font-semibold text-teal-800">{cls.name}</span>
            ：各科可勾選多名小老師，人數可不同
          </p>
        </header>

        {!candidates.length ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-[#FFFEFB] px-4 py-10 text-center text-sm text-stone-500">
            本班尚無可指定的學生帳號。請先由管理員匯入名冊建立學生帳號。
          </div>
        ) : (
          <div className="space-y-3">
            {SUBJECTS.map((subject) => {
              const selected = taMap[subject] || []
              const selectedIds = new Set(selected.map((u) => u.id))
              return (
                <div
                  key={subject}
                  className="rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-4 shadow-sm"
                >
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-teal-950">{subject}</p>
                    <p className="text-xs text-stone-400">
                      已選 {selected.length} 人
                      {selected.length
                        ? `：${selected.map((u) => u.displayName).join('、')}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {candidates.map((c) => {
                      const checked = selectedIds.has(c.id)
                      return (
                        <label
                          key={c.id}
                          className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-all duration-200 ${
                            checked
                              ? 'border-teal-500 bg-teal-50 text-teal-800'
                              : 'border-stone-200 bg-white text-stone-600 hover:border-teal-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={(e) => onToggle(subject, c.id, e.target.checked)}
                          />
                          {c.label}
                        </label>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
