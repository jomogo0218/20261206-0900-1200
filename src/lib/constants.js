export const ROLES = {
  ADMIN: 'admin',
  TEACHER: 'teacher',
  TA: 'ta',
  STUDENT: 'student',
}

export const ROLE_LABELS = {
  admin: '管理員',
  teacher: '教師',
  ta: '小老師',
  student: '學生',
}

/** 職級：數字越小權限越高；小老師與學生同階 */
export const ROLE_RANK = {
  admin: 0,
  teacher: 1,
  ta: 2,
  student: 2,
}

/** 僅可查看「低一階」帳號的密碼（同階不可看） */
export function canViewPassword(actor, target) {
  if (!actor?.role || !target?.role) return false
  const a = ROLE_RANK[actor.role]
  const t = ROLE_RANK[target.role]
  if (a == null || t == null) return false
  return t === a + 1
}

export const SUBJECTS = ['國文', '數學', '英文', '理化', '歷史', '地理', '公民', '其他']

export const STORAGE_KEY = 'grade_hw_system_v3'
export const SESSION_KEY = 'grade_hw_session_v1'
export const CHANNEL_NAME = 'grade_hw_sync_v1'
/** Google Sheet 雲端輪詢間隔（毫秒） */
export const SHEETS_POLL_MS = 12000

export const FILTERS = {
  ALL: 'all',
  UNREPORTED: 'unreported',
  FAILING: 'failing',
}
