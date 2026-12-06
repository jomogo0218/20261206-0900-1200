import { CHANNEL_NAME, SESSION_KEY, STORAGE_KEY } from './constants.js'
import { isFirebaseConfigured } from './firebaseConfig.js'
import { createSeedData } from './seedData.js'
import { clampScore, uid } from './utils.js'

let channel = null
const listeners = new Set()

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeStore(data, { broadcast = true } = {}) {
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
  return next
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
  return isFirebaseConfigured() ? 'firebase' : 'local'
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
  writeStore({ ...data, onlineUsers })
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
  writeStore({ ...data, onlineUsers })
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

/* ---------- Queries ---------- */

export function getClasses(data = ensureData()) {
  return [...data.classes].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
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

export function upsertUser(payload, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  const data = ensureData()
  const users = [...data.users]
  const exists = users.find(
    (u) => u.username === payload.username && u.id !== payload.id,
  )
  if (exists) return { ok: false, error: '此帳號名稱已被使用' }

  if (payload.id) {
    const idx = users.findIndex((u) => u.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到帳號' }
    users[idx] = {
      ...users[idx],
      username: payload.username,
      displayName: payload.displayName,
      role: payload.role,
      classIds: payload.classIds || [],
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
      classIds: payload.classIds || [],
      subjects: payload.subjects || [],
      studentId: payload.studentId || null,
    })
  }
  writeStore({ ...data, users })
  return { ok: true }
}

export function deleteUser(userId, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  if (userId === actor.id) return { ok: false, error: '無法刪除目前登入的帳號' }
  const data = ensureData()
  writeStore({ ...data, users: data.users.filter((u) => u.id !== userId) })
  return { ok: true }
}

export function upsertClass(payload, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  const data = ensureData()
  const classes = [...data.classes]
  if (payload.id) {
    const idx = classes.findIndex((c) => c.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到班級' }
    classes[idx] = { ...classes[idx], name: payload.name }
  } else {
    classes.push({ id: uid('class'), name: payload.name, createdAt: new Date().toISOString() })
  }
  writeStore({ ...data, classes })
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

export function importRoster(classId, lines, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '權限不足' }
  }
  const data = ensureData()
  const parsed = []
  for (const raw of lines.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const parts = line.split(/[\s,\t]+/).filter(Boolean)
    if (parts.length < 2) continue
    const seatNo = parts[0].padStart(2, '0')
    const name = parts.slice(1).join('')
    parsed.push({ seatNo, name })
  }
  if (!parsed.length) return { ok: false, error: '無法解析名單，請確認格式（座號 姓名）' }

  let students = data.students.filter((s) => s.classId !== classId)
  let users = [...data.users]
  const createdAccounts = []

  for (const row of parsed) {
    const studentId = `${classId}_stu_${row.seatNo}`
    students.push({
      id: studentId,
      classId,
      seatNo: row.seatNo,
      name: row.name,
    })

    const username = `s${row.seatNo}`
    const existing = users.find((u) => u.username === username && u.classIds?.includes(classId))
    if (!existing) {
      // unique username across system: class-prefixed if collision
      let finalUsername = username
      if (users.some((u) => u.username === finalUsername)) {
        finalUsername = `${classId.replace('class_', '')}_${row.seatNo}`
      }
      users.push({
        id: uid('user'),
        username: finalUsername,
        password: 'student123',
        displayName: row.name,
        role: 'student',
        classIds: [classId],
        subjects: [],
        studentId,
      })
      createdAccounts.push({ username: finalUsername, password: 'student123', name: row.name })
    } else {
      users = users.map((u) =>
        u.id === existing.id
          ? { ...u, displayName: row.name, studentId, classIds: [classId] }
          : u,
      )
    }
  }

  // remove orphan students grades for this class replaced roster
  const keepIds = new Set(parsed.map((p) => `${classId}_stu_${p.seatNo}`))
  const removedStudentIds = data.students
    .filter((s) => s.classId === classId && !keepIds.has(s.id))
    .map((s) => s.id)

  writeStore({
    ...data,
    students,
    users,
    grades: data.grades.filter((g) => !removedStudentIds.includes(g.studentId)),
  })
  return { ok: true, createdAccounts, count: parsed.length }
}

export function upsertAssessment(payload, actor) {
  if (!actor || (actor.role !== 'admin' && actor.role !== 'teacher')) {
    return { ok: false, error: '僅教師可新增／編輯考試項目' }
  }
  const data = ensureData()
  const assessments = [...data.assessments]
  let grades = [...data.grades]
  let assessmentId = payload.id

  if (payload.id) {
    const idx = assessments.findIndex((a) => a.id === payload.id)
    if (idx < 0) return { ok: false, error: '找不到項目' }
    assessments[idx] = {
      ...assessments[idx],
      name: payload.name,
      subject: payload.subject,
      date: payload.date,
      maxScore: Number(payload.maxScore),
      passScore: Number(payload.passScore),
      allowSelfReport: Boolean(payload.allowSelfReport),
      deadline: payload.deadline || null,
      locked: Boolean(payload.locked),
    }
  } else {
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

  // Permission checks
  if (actor.role === 'student') {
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
      return { ok: false, error: '不屬於此班級' }
    }
  } else if (actor.role !== 'admin' && actor.role !== 'teacher') {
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
