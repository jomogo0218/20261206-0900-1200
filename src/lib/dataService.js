import {
  canViewPassword,
  CHANNEL_NAME,
  SESSION_KEY,
  SHEETS_POLL_MS,
  STORAGE_KEY,
} from './constants.js'
import { isFirebaseConfigured } from './firebaseConfig.js'
import { isSheetsConfigured } from './sheetsConfig.js'
import { sheetsLoad, sheetsMeta, sheetsSave } from './sheetsSync.js'
import { createSeedData } from './seedData.js'
import { clampScore, uid } from './utils.js'

let channel = null
const listeners = new Set()
let sheetsPushTimer = null
let sheetsPollTimer = null
let sheetsSyncing = false
let sheetsStatus = { ok: false, message: '未連線', updatedAt: null }
const sheetsStatusListeners = new Set()

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function setSheetsStatus(next) {
  sheetsStatus = { ...sheetsStatus, ...next }
  sheetsStatusListeners.forEach((fn) => fn(sheetsStatus))
}

export function getSheetsStatus() {
  return sheetsStatus
}

export function subscribeSheetsStatus(listener) {
  sheetsStatusListeners.add(listener)
  listener(sheetsStatus)
  return () => sheetsStatusListeners.delete(listener)
}

function writeStore(data, { broadcast = true, skipCloud = false } = {}) {
  const next = { ...data, updatedAt: new Date().toISOString() }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  if (broadcast) {
    try {
      getChannel()?.postMessage({ type: 'sync', updatedAt: next.updatedAt })
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((fn) => fn(next))
  if (!skipCloud && isSheetsConfigured()) {
    scheduleSheetsPush(next)
  }
  return next
}

function scheduleSheetsPush(data) {
  if (sheetsPushTimer) clearTimeout(sheetsPushTimer)
  sheetsPushTimer = setTimeout(() => {
    void pushToSheets(data)
  }, 700)
}

async function pushToSheets(data) {
  if (!isSheetsConfigured() || sheetsSyncing) return
  sheetsSyncing = true
  setSheetsStatus({ message: '上傳中…' })
  try {
    const res = await sheetsSave(data)
    if (!res.ok) {
      setSheetsStatus({ ok: false, message: res.error || '上傳失敗' })
      return
    }
    setSheetsStatus({
      ok: true,
      message: '已同步 Google 試算表',
      updatedAt: res.updatedAt || data.updatedAt,
    })
  } catch (err) {
    setSheetsStatus({ ok: false, message: err?.message || '上傳失敗' })
  } finally {
    sheetsSyncing = false
  }
}

/** 從 Google 試算表拉取；若遠端較新則覆寫本機 */
export async function pullFromSheets({ force = false } = {}) {
  if (!isSheetsConfigured()) {
    setSheetsStatus({ ok: false, message: '未設定雲端' })
    return { ok: false, error: '未設定雲端' }
  }
  try {
    if (!force) {
      const meta = await sheetsMeta()
      if (meta.ok && meta.updatedAt) {
        const local = readStore()
        if (local?.updatedAt && local.updatedAt >= meta.updatedAt) {
          setSheetsStatus({
            ok: true,
            message: '已是最新',
            updatedAt: local.updatedAt,
          })
          return { ok: true, skipped: true }
        }
      }
    }
    setSheetsStatus({ message: '下載中…' })
    const res = await sheetsLoad()
    if (!res.ok) {
      setSheetsStatus({ ok: false, message: res.error || '下載失敗' })
      return res
    }
    if (!res.data?.users?.length) {
      // 雲端尚空：上傳本機
      const local = ensureData()
      await pushToSheets(local)
      return { ok: true, seeded: true }
    }
    writeStore(res.data, { broadcast: true, skipCloud: true })
    setSheetsStatus({
      ok: true,
      message: '已從試算表更新',
      updatedAt: res.data.updatedAt,
    })
    return { ok: true, data: res.data }
  } catch (err) {
    setSheetsStatus({ ok: false, message: err?.message || '下載失敗' })
    return { ok: false, error: err?.message || '下載失敗' }
  }
}

/** 啟動輪詢（App 載入後呼叫一次） */
export function startSheetsSync() {
  if (sheetsPollTimer) clearInterval(sheetsPollTimer)
  if (!isSheetsConfigured()) {
    setSheetsStatus({ ok: false, message: '本機模式' })
    return () => {}
  }
  void pullFromSheets({ force: true })
  sheetsPollTimer = setInterval(() => {
    void pullFromSheets({ force: false })
  }, SHEETS_POLL_MS)
  return () => {
    if (sheetsPollTimer) clearInterval(sheetsPollTimer)
    sheetsPollTimer = null
  }
}

/** 套用新網址後重新同步 */
export async function reconnectSheets() {
  if (sheetsPollTimer) {
    clearInterval(sheetsPollTimer)
    sheetsPollTimer = null
  }
  if (!isSheetsConfigured()) {
    setSheetsStatus({ ok: false, message: '本機模式' })
    return { ok: true, mode: 'local' }
  }
  const pulled = await pullFromSheets({ force: true })
  startSheetsSync()
  return pulled
}

function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME)
    channel.onmessage = (event) => {
      if (event.data?.type === 'sync') {
        const data = ensureData()
        listeners.forEach((fn) => fn(data))
      } else if (event.data?.type === 'presence') {
        const data = ensureData()
        listeners.forEach((fn) => fn(data))
      }
    }
  }
  return channel
}

export function ensureData() {
  let data = readStore()
  if (!data?.users?.length) {
    data = createSeedData()
    writeStore(data, { broadcast: false })
  }
  return data
}

export function subscribe(listener) {
  listeners.add(listener)
  getChannel()
  return () => listeners.delete(listener)
}

export function getBackendMode() {
  if (isSheetsConfigured()) return 'sheets'
  if (isFirebaseConfigured()) return 'firebase'
  return 'local'
}

export function resetToSeed() {
  const data = createSeedData()
  writeStore(data)
  return data
}

/* ---------- Session / Presence ---------- */

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setSession(session) {
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY)
    return
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function touchPresence(userId) {
  if (!userId) return
  const data = ensureData()
  const onlineUsers = { ...(data.onlineUsers || {}) }
  const cutoff = Date.now() - 45000
  Object.keys(onlineUsers).forEach((id) => {
    if (onlineUsers[id] < cutoff) delete onlineUsers[id]
  })
  onlineUsers[userId] = Date.now()
  // 線上狀態僅本機／分頁同步，不上傳到試算表
  writeStore({ ...data, onlineUsers }, { skipCloud: true })
  try {
    getChannel()?.postMessage({ type: 'presence' })
  } catch {
    /* ignore */
  }
}

export function clearPresence(userId) {
  if (!userId) return
  const data = ensureData()
  const onlineUsers = { ...(data.onlineUsers || {}) }
  delete onlineUsers[userId]
  writeStore({ ...data, onlineUsers }, { skipCloud: true })
}

export function countOnline(data = ensureData()) {
  const cutoff = Date.now() - 45000
  return Object.values(data.onlineUsers || {}).filter((t) => t >= cutoff).length
}

/* ---------- Auth ---------- */

export function login(username, password) {
  const data = ensureData()
  const user = data.users.find(
    (u) => u.username === username.trim() && u.password === password,
  )
  if (!user) return { ok: false, error: '帳號或密碼錯誤，請重新輸入' }
  const safe = sanitizeUser(user)
  setSession({ userId: user.id, loggedInAt: new Date().toISOString() })
  touchPresence(user.id)
  return { ok: true, user: safe }
}

export function logout() {
  const session = getSession()
  if (session?.userId) clearPresence(session.userId)
  setSession(null)
}

export function getCurrentUser() {
  const session = getSession()
  if (!session?.userId) return null
  const data = ensureData()
  const user = data.users.find((u) => u.id === session.userId)
  return user ? sanitizeUser(user) : null
}

function sanitizeUser(user) {
  const { password, ...rest } = user
  return rest
}

/* ---------- Class access ---------- */

export function canAccessClass(actor, classId) {
  if (!actor || !classId) return false
  if (actor.role === 'admin') return true
  return (actor.classIds || []).includes(classId)
}

export function assertClassAccess(actor, classId) {
  if (!canAccessClass(actor, classId)) {
    return { ok: false, error: '僅能管理所屬班級的資料' }
  }
  return { ok: true }
}

/* ---------- Queries ---------- */

export function getClasses(data = ensureData()) {
  return [...data.classes].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
}

export function getAccessibleClasses(actor, data = ensureData()) {
  const all = getClasses(data)
  if (!actor) return []
  if (actor.role === 'admin') return all
  const allowed = new Set(actor.classIds || [])
  return all.filter((c) => allowed.has(c.id))
}

export function getUsersForClass(classId, data = ensureData()) {
  return getUsers(data).filter((u) => (u.classIds || []).includes(classId))
}

export function getUsersVisibleTo(actor, { classId } = {}, data = ensureData()) {
  if (!actor) return []
  let raw = data.users
  if (actor.role === 'admin' && !classId) {
    // 全校
  } else if (classId) {
    if (!canAccessClass(actor, classId)) return []
    raw = raw.filter((u) => (u.classIds || []).includes(classId))
  } else {
    const allowed = new Set(actor.classIds || [])
    raw = raw.filter(
      (u) => (u.classIds || []).some((id) => allowed.has(id)) || u.id === actor.id,
    )
  }
  return raw.map((u) => {
    const safe = sanitizeUser(u)
    if (canViewPassword(actor, u)) {
      return { ...safe, password: u.password }
    }
    return safe
  })
}

export function getClassById(classId, data = ensureData()) {
  return data.classes.find((c) => c.id === classId) || null
}

export function getStudents(classId, data = ensureData()) {
  return data.students
    .filter((s) => s.classId === classId)
    .sort((a, b) => a.seatNo.localeCompare(b.seatNo, 'zh-Hant', { numeric: true }))
}

export function getAssessments(classId, { subjects } = {}, data = ensureData()) {
  let list = data.assessments.filter((a) => a.classId === classId)
  if (subjects?.length) {
    list = list.filter((a) => subjects.includes(a.subject))
  }
  return list.sort((a, b) => new Date(a.date) - new Date(b.date))
}

export function getGradesForAssessment(assessmentId, data = ensureData()) {
  return data.grades.filter((g) => g.assessmentId === assessmentId)
}

export function getGrade(assessmentId, studentId, data = ensureData()) {
  return (
    data.grades.find((g) => g.assessmentId === assessmentId && g.studentId === studentId) ||
    null
  )
}

export function getClassStats(classId, { subjects } = {}, data = ensureData()) {
  const students = getStudents(classId, data)
  const assessments = getAssessments(classId, { subjects }, data)
  let reported = 0
  let total = students.length * assessments.length
  for (const asm of assessments) {
    for (const stu of students) {
      const g = getGrade(asm.id, stu.id, data)
      if (g?.score !== null && g?.score !== undefined) reported += 1
    }
  }
  return {
    studentCount: students.length,
    assessmentCount: assessments.length,
    reportRate: total ? Math.round((reported / total) * 100) : 0,
  }
}

export function getUsers(data = ensureData()) {
  return data.users.map(sanitizeUser)
}

/* ---------- Mutations ---------- */

export function changePassword(userId, oldPassword, newPassword) {
  const data = ensureData()
  const idx = data.users.findIndex((u) => u.id === userId)
  if (idx < 0) return { ok: false, error: '找不到帳號' }
  if (data.users[idx].password !== oldPassword) {
    return { ok: false, error: '目前密碼不正確' }
  }
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: '新密碼至少需 4 個字元' }
  }
  const users = [...data.users]
  users[idx] = { ...users[idx], password: newPassword }
  writeStore({ ...data, users })
  return { ok: true }
}

/** 管理員專用：重設任一帳號密碼（不需舊密碼） */
export function adminSetPassword(userId, newPassword, actor) {
  if (!actor || actor.role !== 'admin') {
    return { ok: false, error: '僅系統管理員可重設他人密碼' }
  }
  if (!newPassword || String(newPassword).length < 4) {
    return { ok: false, error: '新密碼至少需 4 個字元' }
  }
  const data = ensureData()
  const idx = data.users.findIndex((u) => u.id === userId)
  if (idx < 0) return { ok: false, error: '找不到帳號' }
  const users = [...data.users]
  users[idx] = { ...users[idx], password: String(newPassword) }
  writeStore({ ...data, users })
  return { ok: true, username: users[idx].username }
}

/** 管理員專用：列出含密碼的帳號（供密碼管理頁） */
export function getUsersForAdminPasswordManage(actor, data = ensureData()) {
  if (!actor || actor.role !== 'admin') return []
  return [...data.users]
    .map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      password: u.password,
      classIds: u.classIds || [],
    }))
    .sort((a, b) => {
      const order = { admin: 0, teacher: 1, ta: 2, student: 3 }
      return (order[a.role] ?? 9) - (order[b.role] ?? 9) || a.username.localeCompare(b.username, 'zh-Hant')
    })
}

export function upsertUser(payload, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  // 新建帳號僅管理員；教師不可建立
  if (!payload.id && actor.role !== 'admin') {
    return { ok: false, error: '僅管理員可建立帳號' }
  }
  const data = ensureData()
  const classIds = payload.classIds || []
  if (actor.role === 'teacher') {
    const allowed = new Set(actor.classIds || [])
    if (!classIds.length || classIds.some((id) => !allowed.has(id))) {
      return { ok: false, error: '僅能編輯所屬班級的帳號' }
    }
  }
  const users = [...data.users]
  const exists = users.find(
    (u) => u.username === payload.username && u.id !== payload.id,
  )
  if (exists) return { ok: false, error: '此帳號名稱已被使用' }

  if (payload.id) {
    const idx = users.findIndex((u) => u.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到帳號' }
    const target = users[idx]
    if (
      actor.role === 'teacher' &&
      !(target.classIds || []).some((id) => (actor.classIds || []).includes(id))
    ) {
      return { ok: false, error: '無法編輯其他班級的帳號' }
    }
    users[idx] = {
      ...users[idx],
      username: payload.username,
      displayName: payload.displayName,
      role: payload.role,
      classIds,
      subjects: payload.subjects || [],
      studentId: payload.studentId || null,
      ...(payload.password ? { password: payload.password } : {}),
    }
  } else {
    if (!payload.password) return { ok: false, error: '請設定密碼' }
    users.push({
      id: uid('user'),
      username: payload.username,
      password: payload.password,
      displayName: payload.displayName,
      role: payload.role,
      classIds,
      subjects: payload.subjects || [],
      studentId: payload.studentId || null,
    })
  }
  writeStore({ ...data, users })
  return { ok: true }
}

/**
 * 取得某班各科小老師列表（subject -> user[]），每科人數可不限
 */
export function getClassSubjectTas(classId, data = ensureData()) {
  const map = {}
  for (const u of data.users) {
    if (u.role !== 'ta') continue
    if (!(u.classIds || []).includes(classId)) continue
    for (const subject of u.subjects || []) {
      if (!map[subject]) map[subject] = []
      map[subject].push(u)
    }
  }
  return map
}

/** @deprecated 使用 getClassSubjectTas */
export function getClassSubjectTaMap(classId, data = ensureData()) {
  const map = getClassSubjectTas(classId, data)
  const single = {}
  for (const [subject, list] of Object.entries(map)) {
    single[subject] = list[0] || null
  }
  return single
}

/**
 * 教師／管理員為本班新增／移除某科小老師（各科人數可不相同）
 * @param {{ classId: string, subject: string, userId: string, enabled: boolean }} params
 */
export function setSubjectTaMembership({ classId, subject, userId, enabled }, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '僅教師或管理員可指定小老師' }
  }
  if (!classId || !subject || !userId) return { ok: false, error: '請指定班級、科目與人員' }
  const access = assertClassAccess(actor, classId)
  if (!access.ok) return access

  const data = ensureData()
  const users = data.users.map((u) => ({
    ...u,
    subjects: [...(u.subjects || [])],
    classIds: [...(u.classIds || [])],
  }))
  const idx = users.findIndex((u) => u.id === userId)
  if (idx < 0) return { ok: false, error: '找不到帳號' }
  const target = users[idx]

  if (target.role === 'admin' || target.role === 'teacher') {
    return { ok: false, error: '不可將管理員或教師設為小老師' }
  }

  const inClass = (target.classIds || []).includes(classId)
  const isStudentOfClass =
    target.studentId &&
    data.students.some((s) => s.id === target.studentId && s.classId === classId)
  const wasTaHere = target.role === 'ta' && inClass
  if (!inClass && !isStudentOfClass && !wasTaHere) {
    return { ok: false, error: '只能指定本班學生或本班小老師' }
  }

  if (enabled) {
    const classIds = inClass
      ? target.classIds
      : [...new Set([...(target.classIds || []), classId])]
    const subjects = [...new Set([...(target.subjects || []), subject])]
    users[idx] = {
      ...target,
      role: 'ta',
      classIds,
      subjects,
    }
  } else {
    const subjects = (target.subjects || []).filter((s) => s !== subject)
    const next = { ...target, subjects }
    if (!subjects.length && target.role === 'ta') {
      next.role = 'student'
    }
    users[idx] = next
  }

  writeStore({ ...data, users })
  return { ok: true }
}

/**
 * 相容舊介面：指定單一小老師會先清掉該科其他人再指派；userId 為 null 表示清空該科
 */
export function assignSubjectTa({ classId, subject, userId }, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '僅教師或管理員可指定小老師' }
  }
  if (!classId || !subject) return { ok: false, error: '請指定班級與科目' }
  const access = assertClassAccess(actor, classId)
  if (!access.ok) return access

  const data = ensureData()
  const current = getClassSubjectTas(classId, data)[subject] || []
  for (const u of current) {
    const res = setSubjectTaMembership(
      { classId, subject, userId: u.id, enabled: false },
      actor,
    )
    if (!res.ok) return res
  }
  if (userId) {
    return setSubjectTaMembership({ classId, subject, userId, enabled: true }, actor)
  }
  return { ok: true }
}

export function deleteUser(userId, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  if (userId === actor.id) return { ok: false, error: '無法刪除目前登入的帳號' }
  const data = ensureData()
  const target = data.users.find((u) => u.id === userId)
  if (!target) return { ok: false, error: '找不到帳號' }
  if (actor.role === 'teacher') {
    const overlap = (target.classIds || []).some((id) => (actor.classIds || []).includes(id))
    if (!overlap) return { ok: false, error: '無法刪除其他班級的帳號' }
  }
  writeStore({ ...data, users: data.users.filter((u) => u.id !== userId) })
  return { ok: true }
}

export function upsertClass(payload, actor) {
  if (!actor || actor.role !== 'admin') {
    return { ok: false, error: '僅管理員可新增／編輯班級' }
  }
  const data = ensureData()
  const classes = [...data.classes]
  const users = [...data.users]
  if (payload.id) {
    const idx = classes.findIndex((c) => c.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到班級' }
    classes[idx] = { ...classes[idx], name: payload.name }
  } else {
    const newId = uid('class')
    classes.push({ id: newId, name: payload.name, createdAt: new Date().toISOString() })
  }
  writeStore({ ...data, classes, users })
  return { ok: true }
}

export function deleteClass(classId, actor) {
  if (!actor || actor.role !== 'admin') return { ok: false, error: '僅管理員可刪除班級' }
  const data = ensureData()
  const assessmentIds = data.assessments.filter((a) => a.classId === classId).map((a) => a.id)
  writeStore({
    ...data,
    classes: data.classes.filter((c) => c.id !== classId),
    students: data.students.filter((s) => s.classId !== classId),
    assessments: data.assessments.filter((a) => a.classId !== classId),
    grades: data.grades.filter((g) => !assessmentIds.includes(g.assessmentId)),
    users: data.users.map((u) => ({
      ...u,
      classIds: (u.classIds || []).filter((id) => id !== classId),
      studentId:
        u.studentId && data.students.find((s) => s.id === u.studentId)?.classId === classId
          ? null
          : u.studentId,
    })),
  })
  return { ok: true }
}

/**
 * 匯入班級名冊
 * @param {string} classId
 * @param {string | Array<{seatNo:string,name:string,studentNo?:string}>} source 文字或已解析列
 * @param {object} actor
 */
export function importRoster(classId, source, actor) {
  if (!actor || actor.role !== 'admin') {
    return { ok: false, error: '僅管理員可匯入／修改名冊' }
  }
  const access = assertClassAccess(actor, classId)
  if (!access.ok) return access
  const data = ensureData()

  let parsed = []
  if (Array.isArray(source)) {
    parsed = source
      .map((r) => ({
        seatNo: String(r.seatNo || '').padStart(2, '0'),
        name: String(r.name || '').trim(),
        studentNo: String(r.studentNo || '').trim(),
      }))
      .filter((r) => r.name)
  } else {
    for (const raw of String(source || '').split('\n')) {
      const line = raw.trim()
      if (!line) continue
      const parts = line.split(/[\s,\t]+/).filter(Boolean)
      if (parts.length < 2) continue
      if (parts.length >= 3) {
        parsed.push({
          seatNo: parts[0].padStart(2, '0'),
          studentNo: parts[1],
          name: parts.slice(2).join(''),
        })
      } else {
        parsed.push({
          seatNo: parts[0].padStart(2, '0'),
          studentNo: '',
          name: parts.slice(1).join(''),
        })
      }
    }
  }

  // 學號缺漏時以座號衍生，確保可登入
  let autoSeat = 1
  parsed = parsed.map((r) => {
    let seatNo = r.seatNo && /^\d+$/.test(r.seatNo) ? r.seatNo.padStart(2, '0') : ''
    if (!seatNo) {
      seatNo = String(autoSeat).padStart(2, '0')
    }
    autoSeat = Math.max(autoSeat, Number(seatNo) + 1)
    const studentNo = r.studentNo || `s${seatNo}`
    return { ...r, seatNo, studentNo }
  })

  if (!parsed.length) {
    return { ok: false, error: '無法解析名單，請確認 Excel 或文字格式（需含姓名、學號）' }
  }

  // 學號不可重複
  const seenNo = new Set()
  for (const row of parsed) {
    if (seenNo.has(row.studentNo)) {
      return { ok: false, error: `學號重複：${row.studentNo}` }
    }
    seenNo.add(row.studentNo)
  }

  let students = data.students.filter((s) => s.classId !== classId)
  let users = [...data.users]
  const createdAccounts = []
  const updatedAccounts = []

  for (const row of parsed) {
    const studentId = `${classId}_stu_${row.studentNo}`
    students.push({
      id: studentId,
      classId,
      seatNo: row.seatNo,
      studentNo: row.studentNo,
      name: row.name,
    })

    // 以學號作為初始帳號與密碼
    const username = row.studentNo
    const password = row.studentNo
    const existing = users.find(
      (u) =>
        u.role === 'student' &&
        (u.username === username ||
          (u.classIds?.includes(classId) && u.studentId === studentId)),
    )

    if (!existing) {
      if (users.some((u) => u.username === username && u.role !== 'student')) {
        return {
          ok: false,
          error: `學號「${username}」與現有非學生帳號衝突，請調整後再匯入`,
        }
      }
      // 若其他班級已使用同帳號，加上班級前綴避免衝突
      let finalUsername = username
      let finalPassword = password
      const clash = users.find((u) => u.username === finalUsername)
      if (clash) {
        finalUsername = `${classId.replace('class_', '')}_${username}`
        finalPassword = finalUsername
      }
      users.push({
        id: uid('user'),
        username: finalUsername,
        password: finalPassword,
        displayName: row.name,
        role: 'student',
        classIds: [classId],
        subjects: [],
        studentId,
      })
      createdAccounts.push({
        username: finalUsername,
        password: finalPassword,
        name: row.name,
        seatNo: row.seatNo,
        studentNo: row.studentNo,
      })
    } else {
      users = users.map((u) =>
        u.id === existing.id
          ? {
              ...u,
              username,
              password,
              displayName: row.name,
              studentId,
              classIds: [classId],
            }
          : u,
      )
      updatedAccounts.push({
        username,
        password,
        name: row.name,
        seatNo: row.seatNo,
        studentNo: row.studentNo,
      })
    }
  }

  const keepIds = new Set(parsed.map((p) => `${classId}_stu_${p.studentNo}`))
  const removedStudentIds = data.students
    .filter((s) => s.classId === classId && !keepIds.has(s.id))
    .map((s) => s.id)

  // 移除此班舊學生帳號（未被保留者）
  const removedSet = new Set(removedStudentIds)
  users = users.filter(
    (u) => !(u.role === 'student' && u.studentId && removedSet.has(u.studentId)),
  )

  writeStore({
    ...data,
    students,
    users,
    grades: data.grades.filter((g) => !removedStudentIds.includes(g.studentId)),
  })
  return {
    ok: true,
    createdAccounts,
    updatedAccounts,
    count: parsed.length,
  }
}

function teacherUsernameFromClass(className) {
  const m = String(className).match(/國([一二三四五六])\s*(\d{1,2})/)
  if (m) {
    const gradeMap = { 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6' }
    return `t${gradeMap[m[1]] || 'x'}${m[2]}`
  }
  const compact = String(className).replace(/\s+/g, '')
  return `t_${compact}`
}

/**
 * 管理員匯入全校名冊
 * rows: [{ className, seatNo, studentNo, name, teacherName? }]
 * teachers: [{ className, teacherName }]（可選，來自標題列）
 * 自動建立班級、學生帳號（學號＝帳密），並依標題設定導師帳號
 */
export function importSchoolRoster(rows, actor, { teachers = [] } = {}) {
  if (!actor || actor.role !== 'admin') {
    return { ok: false, error: '僅管理員可匯入全校名冊' }
  }
  if (!Array.isArray(rows) || !rows.length) {
    return { ok: false, error: '沒有可匯入的資料' }
  }

  const data = ensureData()
  let classes = [...data.classes]
  let students = [...data.students]
  let users = [...data.users]
  let grades = [...data.grades]

  const createdAccounts = []
  const updatedAccounts = []
  const createdTeacherAccounts = []
  const updatedTeacherAccounts = []
  const createdClasses = []
  const classStats = {}

  const ensureClass = (className) => {
    const name = String(className || '').trim()
    if (!name) return null
    let cls = classes.find((c) => c.name === name)
    if (!cls) {
      cls = { id: uid('class'), name, createdAt: new Date().toISOString() }
      classes.push(cls)
      createdClasses.push(name)
    }
    return cls
  }

  // 彙整各班導師：優先 teachers 參數，其次 rows 上的 teacherName
  const teacherByClass = new Map()
  for (const t of teachers || []) {
    const className = String(t.className || '').trim()
    const teacherName = String(t.teacherName || '').trim()
    if (className && teacherName) teacherByClass.set(className, teacherName)
  }

  // 全校學號不可重複
  const seenNo = new Set()
  const normalized = []
  for (const raw of rows) {
    const className = String(raw.className || '').trim()
    const name = String(raw.name || '').trim()
    const studentNo = String(raw.studentNo || '').trim()
    const teacherName = String(raw.teacherName || '').trim()
    let seatNo = String(raw.seatNo || '').trim()
    if (!className || !name || !studentNo) continue
    if (seenNo.has(studentNo)) {
      return { ok: false, error: `學號重複：${studentNo}` }
    }
    seenNo.add(studentNo)
    if (!/^\d+$/.test(seatNo)) seatNo = ''
    else seatNo = seatNo.padStart(2, '0')
    if (teacherName && !teacherByClass.has(className)) {
      teacherByClass.set(className, teacherName)
    }
    normalized.push({ className, name, studentNo, seatNo, teacherName })
  }
  if (!normalized.length) {
    return { ok: false, error: '找不到有效資料（需含班級、姓名、學號）' }
  }

  // 依班級補座號
  const seatCounters = new Map()
  for (const row of normalized) {
    if (!row.seatNo) {
      const next = (seatCounters.get(row.className) || 0) + 1
      seatCounters.set(row.className, next)
      row.seatNo = String(next).padStart(2, '0')
    } else {
      seatCounters.set(
        row.className,
        Math.max(seatCounters.get(row.className) || 0, Number(row.seatNo)),
      )
    }
  }

  // 受影響班級：先清掉舊學生（全校覆蓋該班名冊）
  const touchedClassIds = new Set()
  const classIdByName = new Map()
  for (const row of normalized) {
    const cls = ensureClass(row.className)
    if (cls) {
      touchedClassIds.add(cls.id)
      classIdByName.set(cls.name, cls.id)
    }
  }

  const removedStudentIds = students
    .filter((s) => touchedClassIds.has(s.classId))
    .map((s) => s.id)
  const removedSet = new Set(removedStudentIds)
  students = students.filter((s) => !removedSet.has(s.id))
  users = users.filter(
    (u) => !(u.role === 'student' && u.studentId && removedSet.has(u.studentId)),
  )
  grades = grades.filter((g) => !removedSet.has(g.studentId))

  for (const row of normalized) {
    const cls = ensureClass(row.className)
    if (!cls) continue
    classStats[cls.name] = (classStats[cls.name] || 0) + 1

    const studentId = `${cls.id}_stu_${row.studentNo}`
    students.push({
      id: studentId,
      classId: cls.id,
      seatNo: row.seatNo,
      studentNo: row.studentNo,
      name: row.name,
    })

    const username = row.studentNo
    const password = row.studentNo
    const existing = users.find((u) => u.role === 'student' && u.username === username)

    if (!existing) {
      if (users.some((u) => u.username === username && u.role !== 'student')) {
        return {
          ok: false,
          error: `學號「${username}」與現有非學生帳號衝突，請調整後再匯入`,
        }
      }
      users.push({
        id: uid('user'),
        username,
        password,
        displayName: row.name,
        role: 'student',
        classIds: [cls.id],
        subjects: [],
        studentId,
      })
      createdAccounts.push({
        username,
        password,
        name: row.name,
        seatNo: row.seatNo,
        studentNo: row.studentNo,
        className: cls.name,
      })
    } else {
      users = users.map((u) =>
        u.id === existing.id
          ? {
              ...u,
              username,
              password,
              displayName: row.name,
              studentId,
              classIds: [cls.id],
            }
          : u,
      )
      updatedAccounts.push({
        username,
        password,
        name: row.name,
        seatNo: row.seatNo,
        studentNo: row.studentNo,
        className: cls.name,
      })
    }
  }

  // 依標題設定／更新導師帳號，並綁定班級
  // 同名導師合併多班；帳號規則：t{年級}{班別}（如 國一1 → t11）
  const teacherNameToClassIds = new Map()
  for (const [className, teacherName] of teacherByClass.entries()) {
    const classId = classIdByName.get(className)
    if (!classId || !teacherName) continue
    if (!teacherNameToClassIds.has(teacherName)) {
      teacherNameToClassIds.set(teacherName, [])
    }
    teacherNameToClassIds.get(teacherName).push({ className, classId })
  }

  for (const [teacherName, classList] of teacherNameToClassIds.entries()) {
    const primaryClass = classList[0]
    const allClassIds = [...new Set(classList.map((c) => c.classId))]
    let username = teacherUsernameFromClass(primaryClass.className)
    // 若帳號衝突且不是同一位教師，改用姓名後綴
    const clash = users.find((u) => u.username === username)
    if (clash && !(clash.role === 'teacher' && clash.displayName === teacherName)) {
      username = `t_${teacherName}`
    }
    const password = username

    const existingByName = users.find(
      (u) => u.role === 'teacher' && u.displayName === teacherName,
    )
    const existingByUser = users.find((u) => u.username === username)

    if (existingByName || (existingByUser && existingByUser.role === 'teacher')) {
      const targetId = (existingByName || existingByUser).id
      users = users.map((u) => {
        if (u.id !== targetId) return u
        const merged = new Set([...(u.classIds || []), ...allClassIds])
        // 移除此匯入涉及班級中、其他教師的重複綁定（一班一位導師）
        return {
          ...u,
          displayName: teacherName,
          username: u.username || username,
          classIds: [...merged],
        }
      })
      // 其他教師從這些班解除（避免一班多導師）
      users = users.map((u) => {
        if (u.role !== 'teacher' || u.id === targetId) return u
        return {
          ...u,
          classIds: (u.classIds || []).filter((id) => !allClassIds.includes(id)),
        }
      })
      updatedTeacherAccounts.push({
        username: (existingByName || existingByUser).username || username,
        password: '(沿用原密碼)',
        name: teacherName,
        classes: classList.map((c) => c.className),
      })
    } else {
      if (users.some((u) => u.username === username)) {
        username = `t_${primaryClass.className}_${Date.now().toString(36).slice(-4)}`
      }
      // 其他教師先從這些班解除
      users = users.map((u) => {
        if (u.role !== 'teacher') return u
        return {
          ...u,
          classIds: (u.classIds || []).filter((id) => !allClassIds.includes(id)),
        }
      })
      users.push({
        id: uid('user'),
        username,
        password,
        displayName: teacherName,
        role: 'teacher',
        classIds: allClassIds,
        subjects: [],
        studentId: null,
      })
      createdTeacherAccounts.push({
        username,
        password,
        name: teacherName,
        classes: classList.map((c) => c.className),
      })
    }
  }

  // 管理員帳號自動納入新班級（方便選班）
  users = users.map((u) => {
    if (u.role !== 'admin') return u
    const nextIds = new Set([...(u.classIds || []), ...touchedClassIds])
    return { ...u, classIds: [...nextIds] }
  })

  writeStore({ ...data, classes, students, users, grades })
  return {
    ok: true,
    count: normalized.length,
    createdAccounts,
    updatedAccounts,
    createdTeacherAccounts,
    updatedTeacherAccounts,
    createdClasses,
    classStats,
    teacherBindings: [...teacherByClass.entries()].map(([className, teacherName]) => ({
      className,
      teacherName,
    })),
  }
}

export function upsertAssessment(payload, actor) {
  if (!actor || !['admin', 'teacher', 'ta'].includes(actor.role)) {
    return { ok: false, error: '權限不足' }
  }
  const data = ensureData()
  const assessments = [...data.assessments]
  let grades = [...data.grades]
  let assessmentId = payload.id

  const assertTaSubject = (subject, classId) => {
    if (actor.role !== 'ta') return { ok: true }
    if (!(actor.classIds || []).includes(classId)) {
      return { ok: false, error: '僅能管理所屬班級' }
    }
    if (!(actor.subjects || []).includes(subject)) {
      return { ok: false, error: '小老師僅能新增／編輯自己負責科目的考試' }
    }
    return { ok: true }
  }

  if (payload.id) {
    const idx = assessments.findIndex((a) => a.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到項目' }
    const access = assertClassAccess(actor, assessments[idx].classId)
    if (!access.ok) return access
    const subjectCheck = assertTaSubject(
      payload.subject || assessments[idx].subject,
      assessments[idx].classId,
    )
    if (!subjectCheck.ok) return subjectCheck
    // 小老師不可改科目到自己未負責的科
    if (
      actor.role === 'ta' &&
      payload.subject &&
      !(actor.subjects || []).includes(payload.subject)
    ) {
      return { ok: false, error: '小老師僅能管理自己負責的科目' }
    }
    assessments[idx] = {
      ...assessments[idx],
      name: payload.name,
      subject: payload.subject,
      date: payload.date,
      maxScore: Number(payload.maxScore),
      passScore: Number(payload.passScore),
      allowSelfReport: Boolean(payload.allowSelfReport),
      deadline: payload.deadline || null,
      locked: actor.role === 'ta' ? assessments[idx].locked : Boolean(payload.locked),
    }
  } else {
    const access = assertClassAccess(actor, payload.classId)
    if (!access.ok) return access
    const subjectCheck = assertTaSubject(payload.subject, payload.classId)
    if (!subjectCheck.ok) return subjectCheck
    assessmentId = uid('asm')
    assessments.push({
      id: assessmentId,
      classId: payload.classId,
      name: payload.name,
      subject: payload.subject,
      date: payload.date || new Date().toISOString(),
      maxScore: Number(payload.maxScore) || 100,
      passScore: Number(payload.passScore) || 60,
      allowSelfReport: Boolean(payload.allowSelfReport),
      deadline: payload.deadline || null,
      locked: false,
      createdBy: actor.id,
      createdAt: new Date().toISOString(),
    })
    const students = getStudents(payload.classId, data)
    for (const stu of students) {
      grades.push({
        id: uid('grd'),
        assessmentId,
        studentId: stu.id,
        score: null,
        reportedBy: null,
        reportedByName: null,
        reportedAt: null,
        updatedAt: null,
      })
    }
  }
  writeStore({ ...data, assessments, grades })
  return { ok: true, id: assessmentId }
}

export function deleteAssessment(assessmentId, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '僅教師可刪除考試項目' }
  }
  const data = ensureData()
  const asm = data.assessments.find((a) => a.id === assessmentId)
  if (!asm) return { ok: false, error: '找不到項目' }
  const access = assertClassAccess(actor, asm.classId)
  if (!access.ok) return access
  writeStore({
    ...data,
    assessments: data.assessments.filter((a) => a.id !== assessmentId),
    grades: data.grades.filter((g) => g.assessmentId !== assessmentId),
  })
  return { ok: true }
}

export function setAssessmentLocked(assessmentId, locked, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  const data = ensureData()
  const asm = data.assessments.find((a) => a.id === assessmentId)
  if (!asm) return { ok: false, error: '找不到項目' }
  const access = assertClassAccess(actor, asm.classId)
  if (!access.ok) return access
  const assessments = data.assessments.map((a) =>
    a.id === assessmentId ? { ...a, locked: Boolean(locked) } : a,
  )
  writeStore({ ...data, assessments })
  return { ok: true }
}

export function saveGrade({ assessmentId, studentId, score }, actor) {
  if (!actor) return { ok: false, error: '尚未登入' }
  const data = ensureData()
  const asm = data.assessments.find((a) => a.id === assessmentId)
  if (!asm) return { ok: false, error: '找不到考試項目' }

  // Permission checks（含班級隔離）
  if (actor.role === 'student') {
    if (!actor.classIds?.includes(asm.classId)) {
      return { ok: false, error: '僅能回報所屬班級的成績' }
    }
    if (actor.studentId !== studentId) return { ok: false, error: '僅能回報自己的成績' }
    if (asm.locked) return { ok: false, error: '此項目已鎖定，無法修改' }
    if (!asm.allowSelfReport) return { ok: false, error: '此項目未開放自行回報' }
    if (asm.deadline && new Date(asm.deadline) < new Date()) {
      return { ok: false, error: '已超過回報截止時間' }
    }
  } else if (actor.role === 'ta') {
    if (!actor.subjects?.includes(asm.subject)) {
      return { ok: false, error: '僅能管理負責科目的成績' }
    }
    if (!actor.classIds?.includes(asm.classId)) {
      return { ok: false, error: '僅能管理所屬班級的成績' }
    }
  } else if (actor.role === 'teacher' || actor.role === 'admin') {
    const access = assertClassAccess(actor, asm.classId)
    if (!access.ok) return access
  } else {
    return { ok: false, error: '權限不足' }
  }

  const normalized =
    score === '' || score === null || score === undefined
      ? null
      : clampScore(score, asm.maxScore)
  if (score !== '' && score !== null && score !== undefined && normalized === null) {
    return { ok: false, error: '分數格式不正確' }
  }

  const nowIso = new Date().toISOString()
  const grades = [...data.grades]
  const idx = grades.findIndex(
    (g) => g.assessmentId === assessmentId && g.studentId === studentId,
  )
  const entry = {
    id: idx >= 0 ? grades[idx].id : uid('grd'),
    assessmentId,
    studentId,
    score: normalized,
    reportedBy: actor.role,
    reportedByName: actor.displayName,
    reportedAt: normalized === null ? null : nowIso,
    updatedAt: nowIso,
  }
  if (idx >= 0) grades[idx] = entry
  else grades.push(entry)

  writeStore({ ...data, grades })
  return { ok: true, grade: entry }
}

export function canStudentEdit(assessment, studentId, actor) {
  if (!actor || actor.role !== 'student' || actor.studentId !== studentId) return false
  if (!assessment.allowSelfReport) return false
  if (assessment.locked) return false
  if (assessment.deadline && new Date(assessment.deadline) < new Date()) return false
  return true
}
