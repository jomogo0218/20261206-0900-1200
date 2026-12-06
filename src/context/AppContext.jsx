import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import * as ds from '../lib/dataService.js'
import { ROLE_LABELS } from '../lib/constants.js'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [data, setData] = useState(() => ds.ensureData())
  const [user, setUser] = useState(() => ds.getCurrentUser())
  const [currentClassId, setCurrentClassId] = useState(() => {
    const u = ds.getCurrentUser()
    if (!u) return null
    if (u.role === 'ta' || u.role === 'student') return u.classIds?.[0] || null
    return null
  })
  const [view, setView] = useState(() => {
    const u = ds.getCurrentUser()
    if (!u) return 'login'
    if (u.role === 'student') return 'studentReport'
    if (u.role === 'ta') return 'gradeTable'
    return 'classSelect'
  })
  const [toast, setToast] = useState(null)

  useEffect(() => {
    return ds.subscribe((next) => {
      setData({ ...next })
      const current = ds.getCurrentUser()
      setUser(current)
    })
  }, [])

  useEffect(() => {
    return ds.startSheetsSync()
  }, [])

  useEffect(() => {
    if (!user) return undefined
    ds.touchPresence(user.id)
    const timer = setInterval(() => ds.touchPresence(user.id), 15000)
    return () => clearInterval(timer)
  }, [user?.id])

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() })
    setTimeout(() => setToast(null), 2600)
  }, [])

  const login = useCallback(
    (username, password) => {
      const result = ds.login(username, password)
      if (!result.ok) return result
      setUser(result.user)
      setData(ds.ensureData())
      if (result.user.role === 'student') {
        setCurrentClassId(result.user.classIds?.[0] || null)
        setView('studentReport')
      } else if (result.user.role === 'ta') {
        setCurrentClassId(result.user.classIds?.[0] || null)
        setView('gradeTable')
      } else {
        setCurrentClassId(null)
        setView('classSelect')
      }
      return result
    },
    [],
  )

  const logout = useCallback(() => {
    ds.logout()
    setUser(null)
    setCurrentClassId(null)
    setView('login')
  }, [])

  const selectClass = useCallback((classId) => {
    const current = ds.getCurrentUser()
    if (!ds.canAccessClass(current, classId)) {
      showToast('僅能進入所屬班級', 'error')
      return
    }
    setCurrentClassId(classId)
    setView('dashboard')
  }, [showToast])

  const refresh = useCallback(() => {
    setData(ds.ensureData())
    setUser(ds.getCurrentUser())
  }, [])

  const resetDemo = useCallback(() => {
    ds.resetToSeed()
    ds.logout()
    setUser(null)
    setCurrentClassId(null)
    setView('login')
    showToast('已清空並還原測試資料', 'success')
  }, [showToast])

  const roleLabel = useMemo(() => {
    if (!user) return ''
    if (user.role === 'ta') {
      const subjects = (user.subjects || []).join('、')
      return `${subjects}小老師`
    }
    return ROLE_LABELS[user.role] || user.role
  }, [user])

  const onlineCount = ds.countOnline(data)
  const backendMode = ds.getBackendMode()

  const value = {
    data,
    user,
    view,
    setView,
    currentClassId,
    setCurrentClassId,
    selectClass,
    login,
    logout,
    refresh,
    resetDemo,
    showToast,
    toast,
    roleLabel,
    onlineCount,
    backendMode,
    ds,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
