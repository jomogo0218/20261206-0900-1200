import { ROLES } from './constants.js'

const now = Date.now()
const daysAgo = (n) => new Date(now - n * 86400000).toISOString()
const daysLater = (n) => new Date(now + n * 86400000).toISOString()

export const TEST_ACCOUNTS_INFO = [
  { username: 'admin', password: 'admin123', role: '管理員', note: '可管理所有班級與帳號' },
  { username: 'teacher', password: 'teacher123', role: '教師', note: '僅國二5' },
  { username: 'teacher2', password: 'teacher123', role: '教師', note: '僅國二2' },
  { username: 'chinese_ta', password: 'ta123', role: '國文小老師', note: '國二5・僅國文科' },
  { username: 'math_ta', password: 'ta123', role: '數學小老師', note: '國二5・僅數學科' },
  { username: '08501', password: '08501', role: '學生', note: '國二5・座號01 王小明（帳密＝學號）' },
  { username: '08502', password: '08502', role: '學生', note: '國二5・座號02 陳雅婷（帳密＝學號）' },
]

function makeStudents(classId, names, studentNoPrefix) {
  return names.map((name, i) => {
    const seatNo = String(i + 1).padStart(2, '0')
    const studentNo = `${studentNoPrefix}${seatNo}`
    return {
      id: `${classId}_stu_${studentNo}`,
      classId,
      seatNo,
      studentNo,
      name,
    }
  })
}

const class2Students = makeStudents(
  'class_g82',
  [
    '林子傑', '黃思涵', '張宇軒', '劉佳穎', '吳承恩',
    '鄭欣怡', '許志豪', '蔡宜芳', '楊哲瑋', '周佩蓉',
  ],
  '082',
)

const class5Students = makeStudents(
  'class_g85',
  [
    '王小明', '陳雅婷', '李俊宏', '林美玲', '張家豪',
    '黃詩涵', '吳宗憲', '劉筱雯', '許建志', '鄭雅琪',
  ],
  '085',
)

const assessments = [
  {
    id: 'asm_g85_cn1',
    classId: 'class_g85',
    name: '國文第一次小考',
    subject: '國文',
    date: daysAgo(10),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(3),
    locked: false,
    createdAt: daysAgo(12),
  },
  {
    id: 'asm_g85_cn2',
    classId: 'class_g85',
    name: '國文作文作業',
    subject: '國文',
    date: daysAgo(5),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(2),
    locked: false,
    createdAt: daysAgo(6),
  },
  {
    id: 'asm_g85_ma1',
    classId: 'class_g85',
    name: '數學單元測驗',
    subject: '數學',
    date: daysAgo(8),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(1),
    locked: false,
    createdAt: daysAgo(9),
  },
  {
    id: 'asm_g85_ma2',
    classId: 'class_g85',
    name: '數學習作繳交',
    subject: '數學',
    date: daysAgo(3),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(5),
    locked: false,
    createdAt: daysAgo(4),
  },
  {
    id: 'asm_g85_en1',
    classId: 'class_g85',
    name: '英文單字小考',
    subject: '英文',
    date: daysAgo(6),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: false,
    deadline: null,
    locked: true,
    createdAt: daysAgo(7),
  },
  {
    id: 'asm_g85_sc1',
    classId: 'class_g85',
    name: '理化實驗報告',
    subject: '理化',
    date: daysAgo(4),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(4),
    locked: false,
    createdAt: daysAgo(5),
  },
  {
    id: 'asm_g82_cn1',
    classId: 'class_g82',
    name: '國文閱讀測驗',
    subject: '國文',
    date: daysAgo(7),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(2),
    locked: false,
    createdAt: daysAgo(8),
  },
  {
    id: 'asm_g82_ma1',
    classId: 'class_g82',
    name: '數學隨堂測驗',
    subject: '數學',
    date: daysAgo(4),
    maxScore: 100,
    passScore: 60,
    allowSelfReport: true,
    deadline: daysLater(3),
    locked: false,
    createdAt: daysAgo(5),
  },
]

function seededScore(seed, max = 100) {
  const x = Math.abs(Math.sin(seed) * 10000) % 100
  return Math.round(40 + (x / 100) * 55)
}

function buildGrades() {
  const grades = []
  const studentsByClass = {
    class_g85: class5Students,
    class_g82: class2Students,
  }

  for (const asm of assessments) {
    const students = studentsByClass[asm.classId] || []
    students.forEach((stu, idx) => {
      // leave some unreported for demo
      const skip =
        (asm.id === 'asm_g85_cn1' && [2, 5, 8].includes(idx)) ||
        (asm.id === 'asm_g85_cn2' && [0, 3, 6, 9].includes(idx)) ||
        (asm.id === 'asm_g85_ma1' && [1, 4, 7].includes(idx)) ||
        (asm.id === 'asm_g85_ma2' && [2, 5].includes(idx)) ||
        (asm.id === 'asm_g85_sc1' && [0, 1, 2, 3, 4].includes(idx)) ||
        (asm.id === 'asm_g82_cn1' && [1, 4].includes(idx)) ||
        (asm.id === 'asm_g82_ma1' && [3, 6, 8].includes(idx))

      if (skip) {
        grades.push({
          id: `grd_${asm.id}_${stu.id}`,
          assessmentId: asm.id,
          studentId: stu.id,
          score: null,
          reportedBy: null,
          reportedByName: null,
          reportedAt: null,
          updatedAt: null,
        })
        return
      }

      const score = seededScore(idx * 17 + asm.name.length * 3)
      const byStudent = idx % 3 !== 0
      grades.push({
        id: `grd_${asm.id}_${stu.id}`,
        assessmentId: asm.id,
        studentId: stu.id,
        score,
        reportedBy: byStudent ? 'student' : 'teacher',
        reportedByName: byStudent ? stu.name : '教師',
        reportedAt: daysAgo(Math.max(1, 9 - idx)),
        updatedAt: daysAgo(Math.max(1, 9 - idx)),
      })
    })
  }
  return grades
}

export function createSeedData() {
  return {
    version: 1,
    classes: [
      { id: 'class_g82', name: '國二2', createdAt: daysAgo(30) },
      { id: 'class_g85', name: '國二5', createdAt: daysAgo(30) },
    ],
    students: [...class2Students, ...class5Students],
    assessments,
    grades: buildGrades(),
    users: [
      {
        id: 'user_admin',
        username: 'admin',
        password: 'admin123',
        displayName: '系統管理員',
        role: ROLES.ADMIN,
        classIds: ['class_g82', 'class_g85'],
        subjects: [],
        studentId: null,
      },
      {
        id: 'user_teacher',
        username: 'teacher',
        password: 'teacher123',
        displayName: '王老師',
        role: ROLES.TEACHER,
        classIds: ['class_g85'],
        subjects: [],
        studentId: null,
      },
      {
        id: 'user_teacher2',
        username: 'teacher2',
        password: 'teacher123',
        displayName: '李老師',
        role: ROLES.TEACHER,
        classIds: ['class_g82'],
        subjects: [],
        studentId: null,
      },
      {
        id: 'user_chinese_ta',
        username: 'chinese_ta',
        password: 'ta123',
        displayName: '國文小老師',
        role: ROLES.TA,
        classIds: ['class_g85'],
        subjects: ['國文'],
        studentId: null,
      },
      {
        id: 'user_math_ta',
        username: 'math_ta',
        password: 'ta123',
        displayName: '數學小老師',
        role: ROLES.TA,
        classIds: ['class_g85'],
        subjects: ['數學'],
        studentId: null,
      },
      {
        id: 'user_s01',
        username: '08501',
        password: '08501',
        displayName: '王小明',
        role: ROLES.STUDENT,
        classIds: ['class_g85'],
        subjects: [],
        studentId: 'class_g85_stu_08501',
      },
      {
        id: 'user_s02',
        username: '08502',
        password: '08502',
        displayName: '陳雅婷',
        role: ROLES.STUDENT,
        classIds: ['class_g85'],
        subjects: [],
        studentId: 'class_g85_stu_08502',
      },
    ],
    onlineUsers: {},
    updatedAt: new Date().toISOString(),
  }
}
