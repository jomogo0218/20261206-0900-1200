import {
  ArrowLeft,
  ClipboardCopy,
  Download,
  Filter,
  Lock,
  LockOpen,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import Modal from '../components/Modal.jsx'
import { useApp } from '../context/AppContext.jsx'
import { FILTERS, SUBJECTS } from '../lib/constants.js'
import { calcAverage, copyText, downloadBlob, formatDate, formatDateTime, pct } from '../lib/utils.js'

export default function GradeTableView() {
  const { data, user, currentClassId, setView, showToast, ds, roleLabel, logout } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const isTeacher = user?.role === 'admin' || user?.role === 'teacher'
  const isTA = user?.role === 'ta'
  const subjectsFilter = isTA ? user.subjects || [] : null
  const classAllowed = ds.canAccessClass(user, currentClassId)

  const students = classAllowed ? ds.getStudents(currentClassId, data) : []
  const assessments = classAllowed
    ? ds.getAssessments(currentClassId, { subjects: subjectsFilter || undefined }, data)
    : []

  const [filter, setFilter] = useState(FILTERS.ALL)
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState(null) // { assessmentId, studentId }
  const [draft, setDraft] = useState('')
  const [missingModal, setMissingModal] = useState(null)
  const inputRef = useRef(null)

  const rows = useMemo(() => {
    return students.map((stu) => {
      const scores = assessments.map((asm) => {
        const g = ds.getGrade(asm.id, stu.id, data)
        return { asm, grade: g }
      })
      const avg = calcAverage(scores.map((s) => s.grade?.score).filter((v) => v !== null && v !== undefined))
      const reported = scores.filter((s) => s.grade?.score !== null && s.grade?.score !== undefined).length
      const completion = pct(reported, assessments.length)
      return { stu, scores, avg, reported, completion }
    })
  }, [students, assessments, data, ds])

  const visibleRows = useMemo(() => {
    if (filter === FILTERS.ALL) return rows
    if (filter === FILTERS.UNREPORTED) {
      return rows.filter((r) => r.scores.some((s) => s.grade?.score === null || s.grade?.score === undefined))
    }
    return rows.filter((r) =>
      r.scores.some(
        (s) =>
          s.grade?.score !== null &&
          s.grade?.score !== undefined &&
          s.grade.score < s.asm.passScore,
      ),
    )
  }, [rows, filter])

  const overallRate = useMemo(() => {
    const total = students.length * assessments.length
    if (!total) return 0
    let reported = 0
    for (const r of rows) reported += r.reported
    return pct(reported, total)
  }, [rows, students.length, assessments.length])

  const startEdit = (assessmentId, studentId, currentScore) => {
    if (!isTeacher && !isTA) return
    const asm = assessments.find((a) => a.id === assessmentId)
    if (isTA && !user.subjects?.includes(asm?.subject)) return
    setEditing({ assessmentId, studentId })
    setDraft(currentScore === null || currentScore === undefined ? '' : String(currentScore))
    setTimeout(() => inputRef.current?.focus(), 30)
  }

  const commitEdit = () => {
    if (!editing) return
    const result = ds.saveGrade(
      {
        assessmentId: editing.assessmentId,
        studentId: editing.studentId,
        score: draft === '' ? null : draft,
      },
      user,
    )
    if (!result.ok) showToast(result.error, 'error')
    else showToast('成績已同步', 'success')
    setEditing(null)
  }

  const listMissing = (assessmentId) => {
    const asm = assessments.find((a) => a.id === assessmentId) || null
    const missing = students.filter((stu) => {
      const g = ds.getGrade(assessmentId || assessments[0]?.id, stu.id, data)
      // if no specific assessment, list anyone missing any of visible assessments
      if (assessmentId) {
        return g?.score === null || g?.score === undefined
      }
      return assessments.some((a) => {
        const gg = ds.getGrade(a.id, stu.id, data)
        return gg?.score === null || gg?.score === undefined
      })
    })

    // When called without id for "all missing names" across subject
    if (!assessmentId) {
      const lines = []
      for (const asmItem of assessments) {
        const miss = students.filter((stu) => {
          const g = ds.getGrade(asmItem.id, stu.id, data)
          return g?.score === null || g?.score === undefined
        })
        if (miss.length) {
          lines.push(`【${asmItem.name}】`)
          lines.push(...miss.map((s) => `${s.seatNo} ${s.name}`))
          lines.push('')
        }
      }
      setMissingModal({
        title: '未回報同學名單',
        text: lines.join('\n').trim() || '目前沒有未回報同學',
      })
      return
    }

    setMissingModal({
      title: `${asm?.name || ''}・未回報名單`,
      text:
        missing.map((s) => `${s.seatNo} ${s.name}`).join('\n') || '目前沒有未回報同學',
    })
  }

  const exportReport = (format) => {
    const header = ['座號', '姓名', ...assessments.map((a) => `${a.subject}-${a.name}`), '個人平均', '回報完成度%']
    const body = students.map((stu) => {
      const scores = assessments.map((asm) => {
        const g = ds.getGrade(asm.id, stu.id, data)
        return g?.score ?? ''
      })
      const avg = calcAverage(scores.filter((v) => v !== ''))
      const reported = scores.filter((v) => v !== '').length
      return [
        stu.seatNo,
        stu.name,
        ...scores,
        avg ?? '',
        pct(reported, assessments.length),
      ]
    })
    const aoa = [header, ...body]
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, cls?.name || '成績總表')
    const filename = `${cls?.name || '班級'}_成績作業總表`
    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(ws)
      downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`)
    } else {
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      downloadBlob(
        new Blob([buf], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        `${filename}.xlsx`,
      )
    }
    showToast(`已匯出 ${format.toUpperCase()}`, 'success')
  }

  if (!cls) {
    return <div className="p-8 text-stone-500">找不到班級</div>
  }

  return (
    <div className="page-shell pb-12">
      <div className="mx-auto max-w-[1400px] px-3 pt-16 sm:px-5 sm:pt-20">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {!isTA && (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="mb-2 inline-flex items-center gap-1 text-sm text-stone-500 transition-all duration-200 hover:text-stone-800"
              >
                <ArrowLeft className="h-4 w-4" />
                返回主選單
              </button>
            )}
            <h1 className="text-xl font-bold text-stone-900 sm:text-2xl">成績與作業總表</h1>
            <p className="mt-1 text-sm text-stone-500">
              {isTA ? (
                <>
                  目前權限：{cls.name}・{roleLabel}（
                  {(user.subjects || []).join('、')}
                  ：可新增考試並登入成績）
                </>
              ) : (
                <>
                  {cls.name}・共{' '}
                  <span className="tabular-nums font-semibold text-stone-700">
                    {assessments.length}
                  </span>{' '}
                  項・整體回報率{' '}
                  <span className="tabular-nums font-semibold text-teal-700">
                    {overallRate}%
                  </span>
                </>
              )}
            </p>
          </div>
          {isTA && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setView('changePassword')}
                className="rounded-xl border border-stone-200 bg-[#FFFEFB] px-3 py-2 text-sm text-stone-600 transition-all duration-200 hover:bg-[#F7F4EE]"
              >
                修改密碼
              </button>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl border border-stone-200 bg-[#FFFEFB] px-3 py-2 text-sm text-stone-600 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
              >
                登出
              </button>
            </div>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-3 shadow-sm">
          {(isTeacher || (isTA && (user.subjects || []).length > 0)) && (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-3 py-2 text-sm font-semibold text-white shadow-md shadow-teal-700/20 transition-all duration-200 hover:from-teal-500 hover:to-teal-600"
            >
              <Plus className="h-4 w-4" />
              新增考試／作業
            </button>
          )}

          <div className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-[#F7F4EE] p-1">
            <Filter className="ml-2 h-3.5 w-3.5 text-stone-400" />
            {[
              { id: FILTERS.ALL, label: '全部顯示' },
              { id: FILTERS.UNREPORTED, label: '僅看未回報' },
              { id: FILTERS.FAILING, label: '僅看不及格' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 sm:text-sm ${
                  filter === f.id
                    ? 'bg-[#FFFEFB] text-stone-900 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => listMissing(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FFFEFB] px-3 py-2 text-sm font-medium text-stone-700 transition-all duration-200 hover:bg-[#F7F4EE]"
          >
            <ClipboardCopy className="h-4 w-4" />
            列出未回報名單
          </button>

          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportReport('xlsx')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 transition-all duration-200 hover:bg-teal-100"
            >
              <Download className="h-4 w-4" />
              匯出 .xlsx
            </button>
            <button
              type="button"
              onClick={() => exportReport('csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FFFEFB] px-3 py-2 text-sm font-medium text-stone-700 transition-all duration-200 hover:bg-[#F7F4EE]"
            >
              <Download className="h-4 w-4" />
              匯出 .csv
            </button>
          </div>
        </div>

        <div className="grade-table-wrap scrollbar-thin shadow-sm">
          <table className="grade-table min-w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky-left border-b border-r border-stone-200 px-2 py-3 text-center font-semibold text-stone-600">
                  座號
                </th>
                <th className="sticky-left-2 border-b border-r border-stone-200 px-3 py-3 text-left font-semibold text-stone-600">
                  姓名
                </th>
                {assessments.map((asm) => (
                  <th
                    key={asm.id}
                    className="min-w-[120px] border-b border-stone-200 px-2 py-3 text-center font-semibold text-stone-700"
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                        {asm.subject}
                      </span>
                      <span className="max-w-[110px] leading-tight">{asm.name}</span>
                      <span className="tabular-nums text-[10px] font-normal text-stone-400">
                        {formatDate(asm.date)}・滿分 {asm.maxScore}
                      </span>
                      <div className="mt-1 flex flex-wrap justify-center gap-1">
                        <button
                          type="button"
                          title="未回報名單"
                          onClick={() => listMissing(asm.id)}
                          className="rounded-md bg-[#FFFEFB] px-1.5 py-0.5 text-[10px] text-stone-500 ring-1 ring-stone-200 hover:bg-[#F7F4EE]"
                        >
                          催繳
                        </button>
                        {isTeacher && (
                          <>
                            <button
                              type="button"
                              title={asm.locked ? '解除鎖定' : '鎖定成績'}
                              onClick={() => {
                                ds.setAssessmentLocked(asm.id, !asm.locked, user)
                                showToast(asm.locked ? '已解除鎖定' : '已鎖定成績', 'success')
                              }}
                              className="rounded-md bg-[#FFFEFB] px-1.5 py-0.5 text-[10px] text-stone-500 ring-1 ring-stone-200 hover:bg-[#F7F4EE]"
                            >
                              {asm.locked ? (
                                <Lock className="inline h-3 w-3 text-teal-700" />
                              ) : (
                                <LockOpen className="inline h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="刪除項目"
                              onClick={() => {
                                if (confirm(`確定刪除「${asm.name}」？`)) {
                                  ds.deleteAssessment(asm.id, user)
                                  showToast('已刪除項目', 'success')
                                }
                              }}
                              className="rounded-md bg-[#FFFEFB] px-1.5 py-0.5 text-[10px] text-rose-500 ring-1 ring-stone-200 hover:bg-rose-50"
                            >
                              <Trash2 className="inline h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </th>
                ))}
                <th className="min-w-[88px] border-b border-stone-200 px-2 py-3 text-center font-semibold text-stone-600">
                  個人平均
                </th>
                <th className="min-w-[96px] border-b border-stone-200 px-2 py-3 text-center font-semibold text-stone-600">
                  回報完成度
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ stu, scores, avg, completion }) => (
                <tr key={stu.id} className="hover:bg-[#F7F4EE]/80">
                  <td className="sticky-left border-b border-r border-stone-100 px-2 py-2 text-center tabular-nums font-medium text-stone-700">
                    {stu.seatNo}
                  </td>
                  <td className="sticky-left-2 border-b border-r border-stone-100 px-3 py-2 font-medium text-stone-800">
                    {stu.name}
                  </td>
                  {scores.map(({ asm, grade }) => {
                    const isEditing =
                      editing?.assessmentId === asm.id && editing?.studentId === stu.id
                    const hasScore = grade?.score !== null && grade?.score !== undefined
                    const failing = hasScore && grade.score < asm.passScore
                    const tip = hasScore
                      ? `${grade.reportedBy === 'student' ? '學生自行回報' : grade.reportedBy === 'ta' ? '由小老師補登' : '由教師補登'}・${formatDateTime(grade.updatedAt || grade.reportedAt)}`
                      : '尚未回報'

                    return (
                      <td
                        key={asm.id}
                        className="border-b border-stone-100 px-1.5 py-1.5 text-center"
                        title={tip}
                        onClick={() => {
                          if (!isEditing) startEdit(asm.id, stu.id, grade?.score)
                        }}
                      >
                        {isEditing ? (
                          <input
                            ref={inputRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit()
                              if (e.key === 'Escape') setEditing(null)
                            }}
                            className="w-16 rounded-lg border border-teal-400 px-2 py-1 text-center tabular-nums outline-none ring-4 ring-teal-500/15"
                          />
                        ) : hasScore ? (
                          <span
                            className={`inline-flex min-w-[3rem] cursor-pointer justify-center rounded-lg px-2 py-1 tabular-nums font-semibold transition-all duration-200 ${
                              failing
                                ? 'bg-rose-50 text-rose-600'
                                : 'text-stone-800 hover:bg-teal-50'
                            }`}
                          >
                            {grade.score}
                          </span>
                        ) : (
                          <span className="inline-flex cursor-pointer rounded-lg bg-stone-100 px-2 py-1 text-xs font-medium text-stone-400 transition-all duration-200 hover:bg-stone-200/80">
                            待回報
                          </span>
                        )}
                      </td>
                    )
                  })}
                  <td className="border-b border-stone-100 px-2 py-2 text-center tabular-nums font-semibold text-stone-700">
                    {avg ?? '—'}
                  </td>
                  <td className="border-b border-stone-100 px-2 py-2 text-center">
                    <span
                      className={`tabular-nums text-sm font-semibold ${
                        completion === 100 ? 'text-teal-700' : 'text-stone-600'
                      }`}
                    >
                      {completion}%
                    </span>
                  </td>
                </tr>
              ))}
              {!visibleRows.length && (
                <tr>
                  <td
                    colSpan={assessments.length + 4}
                    className="px-4 py-10 text-center text-stone-400"
                  >
                    目前沒有符合篩選條件的學生
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddAssessmentModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        classId={currentClassId}
        user={user}
        ds={ds}
        showToast={showToast}
        allowedSubjects={isTA ? user.subjects || [] : SUBJECTS}
      />

      <Modal
        open={Boolean(missingModal)}
        title={missingModal?.title || '未回報名單'}
        onClose={() => setMissingModal(null)}
      >
        <pre className="mb-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-[#F7F4EE] p-3 text-sm text-stone-700">
          {missingModal?.text}
        </pre>
        <button
          type="button"
          onClick={async () => {
            await copyText(missingModal?.text || '')
            showToast('已複製到剪貼簿', 'success')
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <ClipboardCopy className="h-4 w-4" />
          一鍵複製名單
        </button>
      </Modal>
    </div>
  )
}

function AddAssessmentModal({ open, onClose, classId, user, ds, showToast, allowedSubjects }) {
  const subjectOptions =
    allowedSubjects?.length > 0 ? allowedSubjects : SUBJECTS
  const defaultSubject = subjectOptions[0] || '國文'
  const [form, setForm] = useState({
    name: '',
    subject: defaultSubject,
    date: new Date().toISOString().slice(0, 10),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: '',
  })

  const submit = (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      showToast('請填寫名稱', 'error')
      return
    }
    if (!subjectOptions.includes(form.subject)) {
      showToast('只能新增自己負責科目的考試', 'error')
      return
    }
    const result = ds.upsertAssessment(
      {
        classId,
        name: form.name.trim(),
        subject: form.subject,
        date: new Date(form.date).toISOString(),
        maxScore: form.maxScore,
        passScore: form.passScore,
        allowSelfReport: form.allowSelfReport,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      },
      user,
    )
    if (!result.ok) {
      showToast(result.error, 'error')
      return
    }
    showToast('已新增考試／作業', 'success')
    onClose()
    setForm({
      name: '',
      subject: defaultSubject,
      date: new Date().toISOString().slice(0, 10),
      maxScore: 100,
      passScore: 60,
      allowSelfReport: true,
      deadline: '',
    })
  }

  return (
    <Modal open={open} title="新增考試／作業" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="名稱">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="field-input"
            placeholder="例如：數學單元測驗"
          />
        </Field>
        <Field label="所屬科目">
          <select
            value={subjectOptions.includes(form.subject) ? form.subject : defaultSubject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="field-input"
          >
            {subjectOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="日期">
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="field-input"
            />
          </Field>
          <Field label="截止時間（選填）">
            <input
              type="datetime-local"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="field-input"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="滿分">
            <input
              type="number"
              value={form.maxScore}
              onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })}
              className="field-input tabular-nums"
            />
          </Field>
          <Field label="及格線">
            <input
              type="number"
              value={form.passScore}
              onChange={(e) => setForm({ ...form, passScore: Number(e.target.value) })}
              className="field-input tabular-nums"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={form.allowSelfReport}
            onChange={(e) => setForm({ ...form, allowSelfReport: e.target.checked })}
            className="h-4 w-4 rounded border-stone-300 text-teal-700"
          />
          開放學生回家自行回報
        </label>
        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md"
        >
          建立項目
        </button>
      </form>
      <style>{`
        .field-input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid #e7e0d4;
          background: #fffefb;
          padding: 0.625rem 0.875rem;
          outline: none;
        }
        .field-input:focus {
          border-color: #14b8a6;
          box-shadow: 0 0 0 4px rgb(20 184 166 / 0.16);
        }
      `}</style>
    </Modal>
  )
}

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-stone-700">{label}</span>
      {children}
    </label>
  )
}
