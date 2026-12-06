import {
  ArrowLeftRight,
  ClipboardList,
  KeyRound,
  LogOut,
  ShieldCheck,
  Table2,
  UserCheck,
  Users,
  UserCog,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { greetingByHour, todayLabel } from '../lib/utils.js'

export default function DashboardView() {
  const { data, user, currentClassId, setView, setCurrentClassId, logout, ds } = useApp()
  const cls = ds.getClassById(currentClassId, data)
  const stats = ds.getClassStats(currentClassId, {}, data)
  const isAdmin = user?.role === 'admin'
  const isTeacher = user?.role === 'teacher'
  const showAssignTa = isAdmin || isTeacher

  if (!cls) {
    return (
      <div className="page-shell flex items-center justify-center p-6 text-stone-500">
        找不到班級，請重新選擇。
      </div>
    )
  }

  return (
    <div className="page-shell pb-10">
      <div className="mx-auto max-w-4xl px-4 pt-16 sm:px-6 sm:pt-20">
        <header className="mb-8 animate-fade-in-up">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-teal-950 sm:text-3xl">主選單</h1>
            <span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-semibold text-white shadow-sm shadow-teal-700/20">
              {cls.name}
            </span>
          </div>
          <p className="mt-2 text-sm text-stone-500 sm:text-base">
            {greetingByHour()}，{todayLabel()} 今天也請多指教
          </p>
        </header>

        <button
          type="button"
          onClick={() => setView('gradeTable')}
          className="group mb-4 flex w-full items-stretch overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50 via-emerald-50/80 to-[#FFFEFB] text-left shadow-md shadow-teal-700/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-teal-700/15"
        >
          <div className="flex items-center bg-gradient-to-b from-teal-500 to-teal-700 px-4 text-white sm:px-5">
            <Table2 className="h-7 w-7" />
          </div>
          <div className="flex-1 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700/80">
                  核心功能
                </p>
                <h2 className="mt-1 text-lg font-bold text-teal-950 sm:text-xl">
                  成績與作業總表（匯出／補登）
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  檢視全班成績、快速補登、鎖定與匯出報表
                </p>
              </div>
              <div className="rounded-xl border border-teal-200/70 bg-[#FFFEFB]/80 px-3 py-2 text-right">
                <p className="text-[11px] text-stone-400">項目／回報率</p>
                <p className="tabular-nums text-sm font-bold text-teal-800">
                  {stats.assessmentCount}・{stats.reportRate}%
                </p>
              </div>
            </div>
          </div>
        </button>

        <div
          className={`grid gap-3 ${
            isAdmin ? 'sm:grid-cols-2' : showAssignTa ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          }`}
        >
          <FeatureCard
            icon={Users}
            iconClass="bg-teal-50 text-teal-700"
            title="學生名冊"
            desc="檢視本班名單（名冊由管理員匯入）"
            onClick={() => setView('roster')}
          />
          <FeatureCard
            icon={UserCog}
            iconClass="bg-emerald-50 text-teal-800"
            title={isAdmin ? '帳號管理（建立帳號／設定權限）' : '帳號管理'}
            desc={
              isAdmin
                ? '管理教師、小老師與學生帳號權限'
                : '查看所屬班級帳號與低一階密碼'
            }
            onClick={() => setView('accountManage')}
          />
          {showAssignTa && (
            <FeatureCard
              icon={UserCheck}
              iconClass="bg-teal-50 text-teal-800"
              title="選各科小老師"
              desc="為本班各科指定學生擔任小老師"
              onClick={() => setView('assignTa')}
            />
          )}
          {isAdmin && (
            <FeatureCard
              icon={ShieldCheck}
              iconClass="bg-teal-50 text-teal-800"
              title="密碼管理"
              desc="僅管理員可重設任一帳號密碼"
              onClick={() => setView('passwordManage')}
            />
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setView('changePassword')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200/80 bg-[#FFFEFB] px-4 py-3 text-sm font-medium text-stone-700 shadow-sm transition-all duration-200 hover:bg-white"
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
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200/80 bg-[#FFFEFB] px-4 py-3 text-sm font-medium text-stone-700 shadow-sm transition-all duration-200 hover:bg-white"
          >
            <ArrowLeftRight className="h-4 w-4" />
            切換班級
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200/80 bg-[#FFFEFB] px-4 py-3 text-sm font-medium text-stone-700 shadow-sm transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            登出
          </button>
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-xs text-stone-400">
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
      className="rounded-2xl border border-stone-200/80 bg-[#FFFEFB] p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg"
    >
      <div className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}>
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-semibold text-teal-950">{title}</h3>
      <p className="mt-1 text-sm text-stone-500">{desc}</p>
    </button>
  )
}
