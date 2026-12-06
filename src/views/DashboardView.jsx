import {
  ArrowLeftRight,
  ClipboardList,
  KeyRound,
  LogOut,
  Table2,
  Users,
  UserCog,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { greetingByHour, todayLabel } from '../lib/utils.js'

export default function DashboardView() {
  const { data, currentClassId, setView, setCurrentClassId, logout, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const stats = ds.getClassStats(currentClassId, {}, data)

  if (!cls) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-slate-500">
        找不到班級，請重新選擇。
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-10">
      <div className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-20">
        <header className="mb-8 animate-fade-in-up">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">主選單</h1>
            <span className="rounded-full bg-blue-600 px-3 py-1 text-sm font-semibold text-white shadow-sm">
              {cls.name}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-500 sm:text-base">
            {greetingByHour()}，{todayLabel()} 今天也請多指教
          </p>
        </header>

        <button
          type="button"
          onClick={() => setView('gradeTable')}
          className="group mb-4 flex w-full items-stretch overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-orange-50 to-white text-left shadow-md shadow-amber-600/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-amber-600/15"
        >
          <div className="flex items-center bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-white sm:px-5">
            <Table2 className="h-7 w-7" />
          </div>
          <div className="flex-1 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700/80">
                  核心功能
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
                  成績與作業總表（匯出／補登）
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  檢視全班成績、快速補登、鎖定與匯出報表
                </p>
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-white/80 px-3 py-2 text-right">
                <p className="text-[11px] text-slate-400">項目／回報率</p>
                <p className="tabular-nums text-sm font-bold text-amber-700">
                  {stats.assessmentCount}・{stats.reportRate}%
                </p>
              </div>
            </div>
          </div>
        </button>

        <div className="grid gap-3 sm:grid-cols-2">
          <FeatureCard
            icon={Users}
            iconClass="bg-sky-50 text-sky-600"
            title="學生名冊"
            desc="批次匯入座號姓名，一鍵產生學生帳號"
            onClick={() => setView('roster')}
          />
          <FeatureCard
            icon={UserCog}
            iconClass="bg-violet-50 text-violet-600"
            title="帳號管理（建立帳號／設定權限）"
            desc="管理教師、小老師與學生帳號權限"
            onClick={() => setView('accountManage')}
          />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setView('changePassword')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:bg-slate-50"
          >
            <KeyRound className="h-4 w-4" />
            修改我的密碼
          </button>
          <button
            type="button"
            onClick={() => {
              setCurrentClassId(null)
              setView('classSelect')
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-4 w-4" />
            切換班級
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            登出
          </button>
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ClipboardList className="h-3.5 w-3.5" />
          成績與作業回報管理系統
        </p>
      </div>
    </div>
  )
}

function FeatureCard({ icon: Icon, iconClass, title, desc, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}>
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{desc}</p>
    </button>
  )
}
