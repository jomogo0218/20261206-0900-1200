import SyncStatus from './components/SyncStatus.jsx'
import Toast from './components/Toast.jsx'
import { AppProvider, useApp } from './context/AppContext.jsx'
import AccountManageView from './views/AccountManageView.jsx'
import ChangePasswordView from './views/ChangePasswordView.jsx'
import ClassSelectView from './views/ClassSelectView.jsx'
import DashboardView from './views/DashboardView.jsx'
import GradeTableView from './views/GradeTableView.jsx'
import LoginView from './views/LoginView.jsx'
import RosterView from './views/RosterView.jsx'
import StudentReportView from './views/StudentReportView.jsx'

function Router() {
  const { view, user, logout } = useApp()

  if (!user || view === 'login') {
    return <LoginView />
  }

  // Role guards
  if (user.role === 'student' && !['studentReport', 'changePassword'].includes(view)) {
    return <StudentReportView />
  }
  if (user.role === 'ta' && !['gradeTable', 'changePassword'].includes(view)) {
    return <GradeTableView />
  }

  switch (view) {
    case 'classSelect':
      return <ClassSelectView />
    case 'dashboard':
      return <DashboardView />
    case 'gradeTable':
      return <GradeTableView />
    case 'studentReport':
      return <StudentReportView />
    case 'roster':
      return <RosterView />
    case 'accountManage':
      return <AccountManageView />
    case 'changePassword':
      return <ChangePasswordView />
    default:
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3">
          <p className="text-slate-500">未知頁面</p>
          <button type="button" onClick={logout} className="text-blue-600">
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
