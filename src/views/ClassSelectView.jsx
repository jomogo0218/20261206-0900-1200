import { GraduationCap, KeyRound, LogOut, Settings2, Users } from 'lucide-react'
import AuthShell from '../components/AuthShell.jsx'
import { useApp } from '../context/AppContext.jsx'

export default function ClassSelectView() {
  const { data, user, selectClass, setView, logout, ds } = useApp()
  const classes = ds.getAccessibleClasses(user, data)
  const isAdmin = user?.role === 'admin'

  return (
    <AuthShell>
      <div className="animate-fade-in-up w-full max-w-3xl">
        <div className="rounded-2xl border border-white/60 bg-[#FFFEFB] p-6 shadow-2xl shadow-teal-950/25 sm:p-8">
          <div className="mb-6 text-center sm:text-left">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-teal-950">選擇班級</h1>
            <p className="mt-1 text-sm text-stone-500">
              請選擇要進入的班級（僅顯示您可管理的班級）
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {!classes.length && (
              <p className="col-span-full rounded-2xl border border-dashed border-stone-200 bg-[#F7F4EE] px-4 py-8 text-center text-sm text-stone-500">
                目前沒有可進入的班級，請聯絡管理員設定權限。
              </p>
            )}
            {classes.map((cls) => {
              const stats = ds.getClassStats(cls.id, {}, data)
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => selectClass(cls.id)}
                  className="group rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg hover:shadow-teal-700/10"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-xl bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
                      {cls.name}
                    </span>
                    <Users className="h-4 w-4 text-stone-300 transition-all duration-200 group-hover:text-teal-600" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs text-stone-400">學生人數</p>
                      <p className="tabular-nums text-2xl font-bold text-stone-900">
                        {stats.studentCount}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-stone-400">最新回報率</p>
                      <p className="tabular-nums text-lg font-semibold text-teal-700">
                        {stats.reportRate}%
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-stone-400">
                    考試／作業項目{' '}
                    <span className="tabular-nums font-medium text-stone-600">
                      {stats.assessmentCount}
                    </span>
                  </p>
                </button>
              )
            })}
          </div>

          <div className={`mt-6 grid gap-3 ${isAdmin ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => setView('accountManage')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-[#FFFEFB] px-4 py-3 text-sm font-medium text-stone-700 transition-all duration-200 hover:bg-[#F7F4EE]"
            >
              <Settings2 className="h-4 w-4" />
              班級／帳號管理
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView('passwordManage')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800 transition-all duration-200 hover:bg-teal-100"
              >
                <KeyRound className="h-4 w-4" />
                密碼管理
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-[#FFFEFB] px-4 py-3 text-sm font-medium text-stone-700 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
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
