import { GraduationCap, LogOut, Settings2, Users } from 'lucide-react'
import AuthShell from '../components/AuthShell.jsx'
import { useApp } from '../context/AppContext.jsx'

export default function ClassSelectView() {
  const { data, selectClass, setView, logout, ds } = useApp()
  const classes = ds.getClasses(data)

  return (
    <AuthShell>
      <div className="animate-fade-in-up w-full max-w-3xl">
        <div className="rounded-2xl border border-white/50 bg-white p-6 shadow-2xl shadow-slate-950/30 sm:p-8">
          <div className="mb-6 text-center sm:text-left">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">選擇班級</h1>
            <p className="mt-1 text-sm text-slate-500">請選擇要進入的班級</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {classes.map((cls) => {
              const stats = ds.getClassStats(cls.id, {}, data)
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => selectClass(cls.id)}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg hover:shadow-blue-600/10"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-xl bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
                      {cls.name}
                    </span>
                    <Users className="h-4 w-4 text-slate-300 transition-all duration-200 group-hover:text-blue-500" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs text-slate-400">學生人數</p>
                      <p className="tabular-nums text-2xl font-bold text-slate-900">
                        {stats.studentCount}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">最新回報率</p>
                      <p className="tabular-nums text-lg font-semibold text-emerald-600">
                        {stats.reportRate}%
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-400">
                    考試／作業項目{' '}
                    <span className="tabular-nums font-medium text-slate-600">
                      {stats.assessmentCount}
                    </span>
                  </p>
                </button>
              )
            })}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setView('accountManage')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all duration-200 hover:bg-slate-50"
            >
              <Settings2 className="h-4 w-4" />
              班級／帳號管理
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              登出
            </button>
          </div>
        </div>
      </div>
    </AuthShell>
  )
}
