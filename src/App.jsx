import { useEffect } from 'react'
import SyncStatus from './components/SyncStatus.jsx'
import Toast from './components/Toast.jsx'
import { AppProvider, useApp } from './context/AppContext.jsx'
import AccountManageView from './views/AccountManageView.jsx'
import AssignTaView from './views/AssignTaView.jsx'
import ChangePasswordView from './views/ChangePasswordView.jsx'
import ClassSelectView from './views/ClassSelectView.jsx'
import DashboardView from './views/DashboardView.jsx'
import GradeTableView from './views/GradeTableView.jsx'
import LoginView from './views/LoginView.jsx'
import PasswordManageView from './views/PasswordManageView.jsx'
import RosterView from './views/RosterView.jsx'
import StudentReportView from './views/StudentReportView.jsx'

function ClassScoped({ children }) {
  const { user, currentClassId, setView, setCurrentClassId, logout, ds } = useApp()
  const allowed = Boolean(currentClassId && ds.canAccessClass(user, currentClassId))

  useEffect(() => {
    if (allowed) return
    if (user?.role === 'admin' || user?.role === 'teacher') {
      setCurrentClassId(null)
      setView('classSelect')
    }
  }, [allowed, user?.role, setCurrentClassId, setView])

  if (!allowed) {
    if (user?.role === 'admin' || user?.role === 'teacher') {
      return <ClassSelectView />
    }
    return (
      <div className="page-shell flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <p className="text-stone-500">無權存取此班級資料</p>
        <button type="button" onClick={logout} className="text-teal-700">
          返回登入
        </button>
      </div>
    )
  }
  return children
}

function Router() {
  const { view, user, logout } = useApp()

  if (!user || view === 'login') {
    return <LoginView />
  }

  // Role guards
  if (user.role === 'student' && !['studentReport', 'changePassword'].includes(view)) {
    return (
      <ClassScoped>
        <StudentReportView />
      </ClassScoped>
    )
  }
  if (user.role === 'ta' && !['gradeTable', 'changePassword'].includes(view)) {
    return (
      <ClassScoped>
        <GradeTableView />
      </ClassScoped>
    )
  }

  switch (view) {
    case 'classSelect':
      return <ClassSelectView />
    case 'dashboard':
      return (
        <ClassScoped>
          <DashboardView />
        </ClassScoped>
      )
    case 'gradeTable':
      return (
        <ClassScoped>
          <GradeTableView />
        </ClassScoped>
      )
    case 'studentReport':
      return (
        <ClassScoped>
          <StudentReportView />
        </ClassScoped>
      )
    case 'roster':
      return (
        <ClassScoped>
          <RosterView />
        </ClassScoped>
      )
    case 'assignTa':
      return (
        <ClassScoped>
          <AssignTaView />
        </ClassScoped>
      )
    case 'accountManage':
      return <AccountManageView />
    case 'passwordManage':
      return <PasswordManageView />
    case 'changePassword':
      return <ChangePasswordView />
    default:
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3">
          <p className="text-stone-500">未知頁面</p>
          <button type="button" onClick={logout} className="text-teal-700">
            重新登入
          </button>
        </div>
      )
  }
}

export default function App() {
  return (
    <AppProvider>
      <SyncStatus />
      <Router />
      <ToastBridge />
    </AppProvider>
  )
}

function ToastBridge() {
  const { toast } = useApp()
  return <Toast toast={toast} />
}
