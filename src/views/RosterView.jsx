import { ArrowLeft, Upload } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'

export default function RosterView() {
  const { data, user, currentClassId, setView, showToast, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const students = ds.getStudents(currentClassId, data)
  const [text, setText] = useState(
    students.map((s) => `${s.seatNo} ${s.name}`).join('\n'),
  )
  const [result, setResult] = useState(null)

  const importRoster = () => {
    const res = ds.importRoster(currentClassId, text, user)
    if (!res.ok) {
      showToast(res.error, 'error')
      return
    }
    setResult(res)
    showToast(`已匯入 ${res.count} 位學生`, 'success')
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12">
      <div className="mx-auto max-w-3xl px-4 pt-16 sm:px-6 sm:pt-20">
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          返回主選單
        </button>
        <h1 className="text-2xl font-bold text-slate-900">學生名冊</h1>
        <p className="mt-1 text-sm text-slate-500">
          {cls?.name}・支援貼上「座號 姓名」批次匯入，並自動產生學生登入帳號
        </p>

        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <label className="mb-2 block text-sm font-medium text-slate-700">
            批次匯入（每行：座號 姓名）
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            className="w-full rounded-xl border border-slate-200 px-3 py-3 font-mono text-sm outline-none transition-all duration-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
            placeholder={'01 王小明\n02 陳雅婷'}
          />
          <button
            type="button"
            onClick={importRoster}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-md sm:w-auto"
          >
            <Upload className="h-4 w-4" />
            匯入並產生學生帳號
          </button>
          {result?.createdAccounts?.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <p className="font-semibold">新產生帳號（預設密碼 student123）</p>
              <ul className="mt-2 space-y-1 tabular-nums">
                {result.createdAccounts.map((a) => (
                  <li key={a.username}>
                    {a.name}：{a.username} / {a.password}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">座號</th>
                <th className="px-4 py-3 text-left font-medium">姓名</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 tabular-nums font-medium text-slate-700">
                    {s.seatNo}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800">{s.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
