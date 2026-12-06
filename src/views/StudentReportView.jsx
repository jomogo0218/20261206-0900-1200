import {
  CheckCircle2,
  Clock3,
  Lock,
  LogOut,
  Send,
  KeyRound,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { clampScore, formatDate, formatDateTime } from '../lib/utils.js'

export default function StudentReportView() {
  const { data, user, currentClassId, logout, setView, showToast, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const student = data.students.find((s) => s.id === user?.studentId)
  const assessments = ds
    .getAssessments(currentClassId, {}, data)
    .slice()
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const items = useMemo(() => {
    if (!student) return []
    return assessments.map((asm) => {
      const grade = ds.getGrade(asm.id, student.id, data)
      const editable = ds.canStudentEdit(asm, student.id, user)
      return { asm, grade, editable }
    })
  }, [assessments, student, data, user, ds])

  if (!student || !cls) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] p-6">
        <p className="text-slate-500">找不到綁定的學生資料，請聯絡教師。</p>
        <button
          type="button"
          onClick={logout}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm text-white"
        >
          登出
        </button>
      </div>
    )
  }

  const reportedCount = items.filter(
    (i) => i.grade?.score !== null && i.grade?.score !== undefined,
  ).length

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <div className="mx-auto max-w-lg px-4 pt-16 sm:pt-20">
        <header className="mb-6 animate-fade-in-up">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">{cls.name}・個人成績回報中心</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                <span className="tabular-nums">{student.seatNo}</span> {student.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                僅顯示您個人的成績，已回報{' '}
                <span className="tabular-nums font-semibold text-emerald-600">
                  {reportedCount}/{items.length}
                </span>
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setView('changePassword')}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm"
              >
                <KeyRound className="h-3.5 w-3.5" />
                改密碼
              </button>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                登出
              </button>
            </div>
          </div>
        </header>

        <div className="space-y-3">
          {items.map(({ asm, grade, editable }) => (
            <ReportCard
              key={`${asm.id}-${grade?.updatedAt || 'empty'}`}
              asm={asm}
              grade={grade}
              editable={editable}
              onSubmit={(score) => {
                const result = ds.saveGrade(
                  { assessmentId: asm.id, studentId: student.id, score },
                  user,
                )
                if (!result.ok) showToast(result.error, 'error')
                else showToast('回報成功，已同步至總表', 'success')
              }}
            />
          ))}
          {!items.length && (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-slate-400">
              目前尚無考試或作業項目
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ReportCard({ asm, grade, editable, onSubmit }) {
  const hasScore = grade?.score !== null && grade?.score !== undefined
  const [value, setValue] = useState(hasScore ? String(grade.score) : '')
  const failing = hasScore && grade.score < asm.passScore

  const status = (() => {
    if (asm.locked) return { label: '已鎖定', icon: Lock, color: 'text-amber-700 bg-amber-50' }
    if (!asm.allowSelfReport)
      return { label: '未開放回報', icon: Lock, color: 'text-slate-500 bg-slate-100' }
    if (asm.deadline && new Date(asm.deadline) < new Date())
      return { label: '已截止', icon: Clock3, color: 'text-rose-600 bg-rose-50' }
    if (hasScore)
      return { label: '已回報', icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' }
    return { label: '待回報', icon: Clock3, color: 'text-blue-700 bg-blue-50' }
  })()
  const StatusIcon = status.icon

  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            {asm.subject}
          </span>
          <h2 className="mt-1.5 text-base font-semibold text-slate-900">{asm.name}</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {formatDate(asm.date)}・滿分{' '}
            <span className="tabular-nums">{asm.maxScore}</span>・及格{' '}
            <span className="tabular-nums">{asm.passScore}</span>
            {asm.deadline ? `・截止 ${formatDateTime(asm.deadline)}` : ''}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${status.color}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {status.label}
        </span>
      </div>

      {editable ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={asm.maxScore}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="輸入分數"
            className="w-full rounded-xl border border-slate-200 px-3 py-3 text-lg tabular-nums outline-none transition-all duration-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
          />
          <button
            type="button"
            onClick={() => {
              const n = clampScore(value, asm.maxScore)
              if (n === null && value !== '') {
                return
              }
              if (value === '') return
              if (Number(value) < 0 || Number(value) > asm.maxScore) return
              onSubmit(n)
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all duration-200 hover:from-blue-500 hover:to-indigo-500"
          >
            <Send className="h-4 w-4" />
            送出回報
          </button>
        </div>
      ) : (
        <div
          className={`rounded-xl px-4 py-3 text-center text-2xl tabular-nums font-bold ${
            hasScore
              ? failing
                ? 'bg-rose-50 text-rose-600'
                : 'bg-slate-50 text-slate-900'
              : 'bg-slate-50 text-slate-300'
          }`}
        >
          {hasScore ? grade.score : '—'}
        </div>
      )}

      {hasScore && (
        <p className="mt-2 text-center text-xs text-slate-400">
          已回報（{formatDateTime(grade.reportedAt || grade.updatedAt)}）
          {grade.reportedBy === 'ta'
            ? '・由小老師補登'
            : grade.reportedBy === 'teacher' || grade.reportedBy === 'admin'
              ? '・由教師補登'
              : ''}
        </p>
      )}
    </article>
  )
}
