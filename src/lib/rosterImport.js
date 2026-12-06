import * as XLSX from 'xlsx'

const NAME_KEYS = ['姓名', '名字', '學生姓名', 'name', 'studentname', '學生']
const SEAT_KEYS = ['座號', '座位', '座次', 'seat', 'seatno', '座位號', '號次']
const CLASS_KEYS = ['班級', '班別', '班', 'class', 'classname', '班級名稱']
const STUDENT_NO_KEYS = [
  '學號',
  '學生學號',
  '學生編號',
  '學籍號',
  'studentid',
  'studentno',
  'sid',
  'id',
]

function looksLikeClassName(value) {
  const s = String(value ?? '').trim()
  if (!s) return false
  // 例：國二5、國一1、702、七孝、8年3班
  if (/^國[一二三]?[\s\-_]?\d{1,2}$/.test(s)) return true
  if (/^[\u4e00-\u9fffA-Za-z0-9]{2,12}$/.test(s) && /[\u4e00-\u9fff]/.test(s)) return true
  if (/^\d{3}$/.test(s)) return true
  return false
}

/** 從「國一1 黃佩綾」這類標題取出班級名稱 */
function extractClassFromTitle(title) {
  const s = String(title ?? '').trim()
  if (!s) return ''
  const m =
    s.match(/國[一二三四五六]\s*\d{1,2}/) ||
    s.match(/[\u4e00-\u9fff]{1,3}年\s*\d{1,2}\s*班?/) ||
    s.match(/\b\d{3}\b/)
  if (m) return m[0].replace(/\s+/g, '')
  const first = s.split(/\s+/)[0]
  if (looksLikeClassName(first) || /^國/.test(first)) return first.replace(/\s+/g, '')
  return s.split(/\s+/)[0] || s
}

/** 從「國一1 黃佩綾」同時取出班級與導師姓名 */
function extractClassAndTeacher(title) {
  const s = String(title ?? '').trim()
  const className = extractClassFromTitle(s)
  if (!className) return { className: '', teacherName: '', rawTitle: s }
  let rest = s
    .replace(className, '')
    .replace(/^[：:\s\-_／/]+/, '')
    .trim()
  // 常見寫法：國一1黃佩綾（無空白）
  if (!rest) {
    const idx = s.indexOf(className)
    if (idx >= 0) rest = s.slice(idx + className.length).trim()
  }
  rest = rest.replace(/^(導師|導師姓名|班級導師)[：:\s]*/, '').trim()
  // 導師通常是 2～4 字中文名，或「ＯＯ老師」
  const looksLikeTeacher =
    /^[\u4e00-\u9fff·．]{2,4}$/.test(rest) ||
    /^[\u4e00-\u9fff·．]{1,4}老師$/.test(rest) ||
    /^[A-Za-z][A-Za-z\s.'-]{1,30}$/.test(rest)
  if (
    !rest ||
    isSeatHeader(rest) ||
    isNameHeader(rest) ||
    isStudentNoHeader(rest) ||
    /^國[一二三四五六]?\d*$/.test(rest) ||
    !looksLikeTeacher
  ) {
    rest = ''
  }
  return { className, teacherName: rest, rawTitle: s }
}

function isSeatHeader(v) {
  return scoreHeader(v, SEAT_KEYS) >= 80
}
function isNameHeader(v) {
  return scoreHeader(v, NAME_KEYS) >= 80
}
function isStudentNoHeader(v) {
  return scoreHeader(v, STUDENT_NO_KEYS) >= 80
}

/**
 * 解析「多班並排」名冊：
 * 每個班級區塊為 3 欄（座號／姓名／學號），上方標題如「國一1 黃佩綾」
 */
function parseSideBySideSchoolBlocks(matrix) {
  const height = matrix.length
  const width = Math.max(...matrix.map((r) => r.length), 0)
  const rows = []
  const classTeachers = new Map() // className -> teacherName
  const usedHeaderCols = new Set() // `${r}:${c}` 避免重疊誤判

  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width - 2; c += 1) {
      if (usedHeaderCols.has(`${r}:${c}`)) continue

      const a = cellText(matrix[r]?.[c])
      const b = cellText(matrix[r]?.[c + 1])
      const c2 = cellText(matrix[r]?.[c + 2])
      if (!a || !b || !c2) continue

      // 實際名冊固定為：座號｜姓名｜學號
      if (!isSeatHeader(a) || !isNameHeader(b) || !isStudentNoHeader(c2)) continue

      usedHeaderCols.add(`${r}:${c}`)
      usedHeaderCols.add(`${r}:${c + 1}`)
      usedHeaderCols.add(`${r}:${c + 2}`)

      // 向上找班級標題（常見在表頭上一列）
      let className = ''
      let teacherName = ''
      for (let up = 1; up <= 3 && r - up >= 0; up += 1) {
        for (let dc = 0; dc <= 2; dc += 1) {
          const title = cellText(matrix[r - up]?.[c + dc])
          if (!title) continue
          if (isSeatHeader(title) || isNameHeader(title) || isStudentNoHeader(title)) continue
          const parsedTitle = extractClassAndTeacher(title)
          if (parsedTitle.className) {
            className = parsedTitle.className
            teacherName = parsedTitle.teacherName
            break
          }
        }
        if (className) break
      }
      if (!className) continue

      if (teacherName) {
        const prev = classTeachers.get(className)
        if (!prev) classTeachers.set(className, teacherName)
      }

      let emptyStreak = 0
      for (let rr = r + 1; rr < height; rr += 1) {
        const seatRaw = cellText(matrix[rr]?.[c])
        const name = cellText(matrix[rr]?.[c + 1])
        const studentNo = cellText(matrix[rr]?.[c + 2])

        if (isSeatHeader(seatRaw) || isNameHeader(name) || isStudentNoHeader(studentNo)) {
          break
        }
        if (!seatRaw && !name && !studentNo) {
          emptyStreak += 1
          if (emptyStreak >= 2) break
          continue
        }
        emptyStreak = 0

        if (!name || !studentNo) continue
        const noOk =
          looksLikeStudentNo(studentNo) ||
          (/^\d{4,}$/.test(studentNo) && !looksLikeSeat(studentNo))
        if (!noOk) continue

        rows.push({
          className,
          teacherName,
          seatNo: looksLikeSeat(seatRaw) ? seatRaw.padStart(2, '0') : '',
          name,
          studentNo,
        })
      }
    }
  }

  const normalized = normalizeRosterRows(rows, { requireClass: true }).map((r) => ({
    ...r,
    teacherName: r.teacherName || classTeachers.get(r.className) || '',
  }))
  if (!normalized.length) {
    return { ok: false, error: '無法辨識並排班級名冊區塊' }
  }

  // 補上各班導師（若列上沒帶）
  for (const r of normalized) {
    if (!r.teacherName && classTeachers.has(r.className)) {
      r.teacherName = classTeachers.get(r.className)
    }
  }

  const teachers = [...classTeachers.entries()].map(([className, teacherName]) => ({
    className,
    teacherName,
  }))

  return {
    ok: true,
    rows: normalized,
    teachers,
    schoolWide: true,
    layout: 'side-by-side',
    classNames: [...new Set(normalized.map((r) => r.className))],
    mapping: {
      className: '各班標題列（如：國一1 黃佩綾）',
      teacher: '標題列導師姓名',
      seat: '座號',
      name: '姓名',
      studentNo: '學號',
    },
  }
}

function normalizeHeader(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-：:]/g, '')
}

function scoreHeader(header, keys) {
  const h = normalizeHeader(header)
  if (!h) return 0
  for (const key of keys) {
    const k = normalizeHeader(key)
    if (h === k) return 100
    if (h.includes(k) || k.includes(h)) return 80
  }
  return 0
}

function pickColumn(headers, keys, used = new Set()) {
  let best = { index: -1, score: 0 }
  headers.forEach((header, index) => {
    if (used.has(index)) return
    const score = scoreHeader(header, keys)
    if (score > best.score) best = { index, score }
  })
  return best.score >= 80 ? best.index : -1
}

function looksLikeName(value) {
  const s = String(value ?? '').trim()
  if (!s) return false
  if (/^[\u4e00-\u9fff·．]{2,4}$/.test(s)) return true
  if (/^[A-Za-z][A-Za-z\s.'-]{1,30}$/.test(s)) return true
  return false
}

function looksLikeSeat(value) {
  const s = String(value ?? '').trim()
  if (!s) return false
  if (!/^\d{1,3}$/.test(s)) return false
  const n = Number(s)
  return n >= 1 && n <= 99
}

function looksLikeStudentNo(value) {
  const s = String(value ?? '').trim()
  if (!s) return false
  if (/^\d{5,20}$/.test(s)) return true
  if (/^[A-Za-z0-9][A-Za-z0-9\-_]{4,24}$/.test(s) && !looksLikeSeat(s)) return true
  return false
}

function cellText(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(value)
  }
  return String(value).trim()
}

function detectByContent(matrix, { schoolWide = false } = {}) {
  const width = Math.max(...matrix.map((r) => r.length), 0)
  const scores = Array.from({ length: width }, () => ({
    name: 0,
    seat: 0,
    studentNo: 0,
    className: 0,
  }))

  for (const row of matrix.slice(0, 40)) {
    for (let i = 0; i < width; i += 1) {
      const v = cellText(row[i])
      if (!v) continue
      if (looksLikeName(v)) scores[i].name += 1
      if (looksLikeSeat(v)) scores[i].seat += 1
      if (looksLikeStudentNo(v)) scores[i].studentNo += 1
      if (schoolWide && looksLikeClassName(v)) scores[i].className += 1
    }
  }

  const used = new Set()
  const pickBest = (field) => {
    let best = { index: -1, score: 0 }
    scores.forEach((s, index) => {
      if (used.has(index)) return
      if (s[field] > best.score) best = { index, score: s[field] }
    })
    if (best.score > 0) used.add(best.index)
    return best.index
  }

  return {
    className: schoolWide ? pickBest('className') : -1,
    name: pickBest('name'),
    seat: pickBest('seat'),
    studentNo: pickBest('studentNo'),
  }
}

function mapRows(matrix, mapping, hasHeader) {
  const start = hasHeader ? 1 : 0
  const rows = []
  for (let i = start; i < matrix.length; i += 1) {
    const row = matrix[i] || []
    const name = mapping.name >= 0 ? cellText(row[mapping.name]) : ''
    const seatRaw = mapping.seat >= 0 ? cellText(row[mapping.seat]) : ''
    const studentNo = mapping.studentNo >= 0 ? cellText(row[mapping.studentNo]) : ''
    const className = mapping.className >= 0 ? cellText(row[mapping.className]) : ''
    if (!name && !seatRaw && !studentNo) continue
    rows.push({
      className,
      name,
      seatNo: seatRaw ? seatRaw.padStart(2, '0') : '',
      studentNo,
    })
  }
  return rows
}

function normalizeRosterRows(rows, { requireClass = false } = {}) {
  const seatCounters = new Map()
  return rows
    .filter((r) => r.name && r.studentNo && (!requireClass || r.className))
    .map((r) => {
      const classKey = r.className || '_default'
      let seatNo = r.seatNo
      if (!seatNo || !looksLikeSeat(seatNo)) {
        const next = (seatCounters.get(classKey) || 0) + 1
        seatCounters.set(classKey, next)
        seatNo = String(next).padStart(2, '0')
      } else {
        seatCounters.set(classKey, Math.max(seatCounters.get(classKey) || 0, Number(seatNo)))
      }
      return {
        className: r.className || '',
        teacherName: r.teacherName || '',
        name: r.name,
        seatNo,
        studentNo: r.studentNo,
      }
    })
}

function parseMatrix(matrix, meta = {}, { schoolWide = false } = {}) {
  if (!matrix?.length) return { ok: false, error: '檔案沒有資料列' }

  const headerRow = (matrix[0] || []).map(cellText)
  const used = new Set()
  let mapping = {
    className: schoolWide ? pickColumn(headerRow, CLASS_KEYS, used) : -1,
    name: -1,
    seat: -1,
    studentNo: -1,
  }
  if (mapping.className >= 0) used.add(mapping.className)
  mapping.name = pickColumn(headerRow, NAME_KEYS, used)
  if (mapping.name >= 0) used.add(mapping.name)
  mapping.seat = pickColumn(headerRow, SEAT_KEYS, used)
  if (mapping.seat >= 0) used.add(mapping.seat)
  mapping.studentNo = pickColumn(headerRow, STUDENT_NO_KEYS, used)

  const headerHits = [mapping.name, mapping.seat, mapping.studentNo, mapping.className].filter(
    (i) => i >= 0,
  ).length
  const hasHeader = headerHits >= (schoolWide ? 3 : 2)

  if (!hasHeader) {
    const contentMap = detectByContent(matrix, { schoolWide })
    mapping = {
      className: contentMap.className,
      name: contentMap.name,
      seat: contentMap.seat,
      studentNo: contentMap.studentNo,
    }
  }

  if (mapping.name < 0 || mapping.studentNo < 0) {
    return { ok: false, error: '無法自動偵測姓名／學號欄位' }
  }
  if (schoolWide && mapping.className < 0) {
    return { ok: false, error: '全校名冊需包含「班級」欄位' }
  }

  const rows = normalizeRosterRows(mapRows(matrix, mapping, hasHeader), {
    requireClass: schoolWide,
  })
  if (!rows.length) {
    return {
      ok: false,
      error: schoolWide
        ? '找不到有效資料列（需同時有班級、姓名與學號）'
        : '找不到有效資料列（需同時有姓名與學號）',
    }
  }

  const classNames = [...new Set(rows.map((r) => r.className).filter(Boolean))]

  return {
    ok: true,
    rows,
    schoolWide,
    classNames,
    mapping: {
      className:
        mapping.className >= 0
          ? hasHeader
            ? headerRow[mapping.className]
            : `第 ${mapping.className + 1} 欄`
          : '—',
      name: hasHeader ? headerRow[mapping.name] : `第 ${mapping.name + 1} 欄`,
      seat:
        mapping.seat >= 0
          ? hasHeader
            ? headerRow[mapping.seat]
            : `第 ${mapping.seat + 1} 欄`
          : '（自動產生）',
      studentNo: hasHeader ? headerRow[mapping.studentNo] : `第 ${mapping.studentNo + 1} 欄`,
    },
    ...meta,
  }
}

function sheetToMatrix(sheet) {
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
    raw: false,
  })

  // 將合併儲存格的值填滿整塊（標題「國一1 黃佩綾」常跨 3 欄）
  const merges = sheet['!merges'] || []
  for (const range of merges) {
    const top = cellText(matrix[range.s.r]?.[range.s.c])
    if (!top) continue
    for (let r = range.s.r; r <= range.e.r; r += 1) {
      if (!matrix[r]) matrix[r] = []
      for (let c = range.s.c; c <= range.e.c; c += 1) {
        if (!cellText(matrix[r][c])) matrix[r][c] = top
      }
    }
  }
  return matrix
}

function readWorkbook(bufferOrText) {
  try {
    if (typeof bufferOrText === 'string') {
      return XLSX.read(bufferOrText, { type: 'string', raw: false, cellText: true })
    }
    // 同時支援 ArrayBuffer / Uint8Array
    const data =
      bufferOrText instanceof ArrayBuffer
        ? new Uint8Array(bufferOrText)
        : bufferOrText
    return XLSX.read(data, { type: 'array', raw: false, cellText: true })
  } catch (err) {
    return null
  }
}

function readSpreadsheetMatrix(bufferOrText) {
  const workbook = readWorkbook(bufferOrText)
  if (!workbook?.SheetNames?.length) {
    return { ok: false, error: '無法讀取 Excel／CSV，請確認檔案格式（支援 .xlsx / .xls / .csv）' }
  }
  const sheetName = workbook.SheetNames[0]
  const sheet = workbook.Sheets[sheetName]
  const matrix = sheetToMatrix(sheet)
  return { ok: true, matrix, sheetName, workbook }
}

/**
 * 解析 Excel / CSV（含 .xlsx / .xls）
 * @param {{ schoolWide?: boolean }} options
 */
export function parseRosterSpreadsheet(bufferOrText, filename = '', options = {}) {
  const lower = filename.toLowerCase()
  const schoolWide = Boolean(options.schoolWide)
  const loaded = readSpreadsheetMatrix(bufferOrText)
  if (!loaded.ok) return loaded

  const meta = {
    sheetName: loaded.sheetName,
    filename:
      filename ||
      (lower.endsWith('.csv')
        ? 'roster.csv'
        : lower.endsWith('.xls')
          ? 'roster.xls'
          : 'roster.xlsx'),
  }

  // 全校：優先解析「多班並排」版面；若第一頁失敗，再掃其他工作表
  if (schoolWide) {
    const sideBySide = parseSideBySideSchoolBlocks(loaded.matrix)
    if (sideBySide.ok) {
      return { ...sideBySide, ...meta }
    }

    if (loaded.workbook?.SheetNames?.length > 1) {
      const mergedRows = []
      const teacherMap = new Map()
      const classNames = new Set()
      const usedSheets = []

      for (const name of loaded.workbook.SheetNames) {
        const matrix = sheetToMatrix(loaded.workbook.Sheets[name])
        const parsed = parseSideBySideSchoolBlocks(matrix)
        if (!parsed.ok) continue
        usedSheets.push(name)
        mergedRows.push(...parsed.rows)
        for (const t of parsed.teachers || []) {
          if (t.className && t.teacherName) teacherMap.set(t.className, t.teacherName)
        }
        for (const c of parsed.classNames || []) classNames.add(c)
      }

      if (mergedRows.length) {
        return {
          ok: true,
          rows: mergedRows,
          teachers: [...teacherMap.entries()].map(([className, teacherName]) => ({
            className,
            teacherName,
          })),
          schoolWide: true,
          layout: 'side-by-side',
          classNames: [...classNames],
          mapping: {
            className: '各班標題列（如：國一1 黃佩綾）',
            teacher: '標題列導師姓名',
            seat: '座號',
            name: '姓名',
            studentNo: '學號',
          },
          sheetName: usedSheets.join('、'),
          filename: meta.filename,
        }
      }
    }
  }

  const parsed = parseMatrix(loaded.matrix, meta, { schoolWide })
  if (!parsed.ok) {
    return {
      ok: false,
      error: schoolWide
        ? `${parsed.error}。請上傳 .xlsx／.xls／.csv；並排名冊標題「國一1 導師」+ 座號／姓名／學號`
        : `${parsed.error}，請確認表頭包含「姓名」「學號」（支援 .xlsx／.xls／.csv）`,
    }
  }
  return parsed
}

/**
 * 從 PDF 文字項依座標組成列／欄矩陣
 */
function buildMatrixFromPdfItems(items) {
  if (!items.length) return []

  const sorted = [...items].sort((a, b) => {
    const dy = b.y - a.y
    if (Math.abs(dy) > 3) return dy
    return a.x - b.x
  })

  const rows = []
  let current = null
  for (const item of sorted) {
    if (!current || Math.abs(current.y - item.y) > 4) {
      current = { y: item.y, cells: [{ x: item.x, text: item.str }] }
      rows.push(current)
    } else {
      const last = current.cells[current.cells.length - 1]
      // 同列且 x 很近 → 合併成同一欄（避免中文被拆字）
      if (item.x - (last.x + (last.width || 0)) < 8) {
        last.text += item.str
        last.width = (last.width || 0) + (item.width || 0)
      } else {
        current.cells.push({ x: item.x, text: item.str, width: item.width || 0 })
      }
    }
  }

  return rows.map((r) => r.cells.sort((a, b) => a.x - b.x).map((c) => c.text.trim()).filter(Boolean))
}

async function extractPdfContent(buffer) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()
  const loadingTask = pdfjs.getDocument({ data: buffer })
  const pdf = await loadingTask.promise
  const allItems = []
  const lineTexts = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum)
    const content = await page.getTextContent()
    const pageItems = []
    for (const item of content.items) {
      const str = (item.str || '').trim()
      if (!str) continue
      const x = item.transform?.[4] ?? 0
      const y = item.transform?.[5] ?? 0
      const width = item.width || 0
      pageItems.push({ str, x, y, width })
      allItems.push({ str, x, y, width })
    }

    // 頁內也先組成行文字，供 fallback
    const pageMatrix = buildMatrixFromPdfItems(pageItems)
    for (const row of pageMatrix) {
      lineTexts.push(row.join(' '))
    }
  }

  return {
    matrix: buildMatrixFromPdfItems(allItems),
    text: lineTexts.join('\n'),
  }
}

/**
 * 解析 PDF 名冊（需為可選取文字的 PDF；純掃描影像不支援）
 */
export async function parseRosterPdf(buffer, filename = 'roster.pdf', options = {}) {
  const schoolWide = Boolean(options.schoolWide)
  try {
    const { matrix, text } = await extractPdfContent(buffer)

    if (matrix.length) {
      const fromMatrix = parseMatrix(matrix, { filename, sheetName: 'PDF' }, { schoolWide })
      if (fromMatrix.ok) return fromMatrix
    }

    if (!schoolWide) {
      const fromText = parseRosterText(text)
      if (fromText.ok) {
        return {
          ...fromText,
          mapping: {
            className: '—',
            name: 'PDF 文字',
            seat: 'PDF 文字',
            studentNo: 'PDF 文字',
          },
          filename,
          sheetName: 'PDF',
        }
      }
    } else {
      // 全校：逐行嘗試「班級 座號 學號 姓名」
      const rows = []
      for (const raw of String(text || '').split('\n')) {
        const parts = raw.trim().split(/[\s,\t|/]+/).filter(Boolean)
        if (parts.length < 3) continue
        const className = parts.find((p) => looksLikeClassName(p))
        const studentNo = parts.find((p) => looksLikeStudentNo(p))
        const seat = parts.find((p) => looksLikeSeat(p))
        const name = parts.find((p) => looksLikeName(p))
        if (className && studentNo && name) {
          rows.push({
            className,
            studentNo,
            seatNo: seat ? seat.padStart(2, '0') : '',
            name,
          })
        }
      }
      const normalized = normalizeRosterRows(rows, { requireClass: true })
      if (normalized.length) {
        return {
          ok: true,
          rows: normalized,
          schoolWide: true,
          classNames: [...new Set(normalized.map((r) => r.className))],
          mapping: {
            className: 'PDF 文字',
            name: 'PDF 文字',
            seat: 'PDF 文字',
            studentNo: 'PDF 文字',
          },
          filename,
          sheetName: 'PDF',
        }
      }
    }

    return {
      ok: false,
      error: schoolWide
        ? '無法從 PDF 辨識班級／姓名／學號。請改用 Excel，或確認 PDF 可選取文字。'
        : '無法從 PDF 辨識姓名／學號。請確認為可選取文字的 PDF（非掃描圖），或改用 Excel／CSV。',
    }
  } catch (err) {
    return {
      ok: false,
      error: `PDF 讀取失敗：${err?.message || '未知錯誤'}`,
    }
  }
}

function isPdfFile(filename = '', buffer) {
  const lower = String(filename || '').toLowerCase()
  if (lower.endsWith('.pdf')) return true
  // 無副檔名時用檔頭判斷
  try {
    const bytes =
      buffer instanceof ArrayBuffer
        ? new Uint8Array(buffer.slice(0, 5))
        : buffer?.slice?.(0, 5)
    if (!bytes || bytes.length < 4) return false
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    ) // %PDF
  } catch {
    return false
  }
}

function isImageFile(filename = '', mimeType = '') {
  const lower = String(filename || '').toLowerCase()
  if (/\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(lower)) return true
  if (String(mimeType || '').startsWith('image/')) return true
  return false
}

function parseSchoolWideFromPlainText(text, filename = 'screenshot') {
  const rows = []
  const teacherMap = new Map()
  let currentClass = ''
  let currentTeacher = ''

  for (const raw of String(text || '').split(/\n+/)) {
    const line = raw.trim()
    if (!line) continue

    // 標題列：國一1 黃佩綾
    const title = extractClassAndTeacher(line)
    if (title.className && (title.teacherName || /^國[一二三四五六]\s*\d+/.test(line))) {
      currentClass = title.className
      currentTeacher = title.teacherName || currentTeacher
      if (currentClass && currentTeacher) {
        teacherMap.set(currentClass, currentTeacher)
      }
      continue
    }

    const parts = line.split(/[\s,\t|/]+/).filter(Boolean)
    if (parts.length < 2) continue

    const className =
      parts.find((p) => looksLikeClassName(p) || /^國[一二三四五六]?\d+$/.test(p)) ||
      currentClass
    const studentNo = parts.find((p) => looksLikeStudentNo(p) || /^\d{5,}$/.test(p))
    const seat = parts.find((p) => looksLikeSeat(p))
    const name = parts.find((p) => looksLikeName(p))

    if (className && studentNo && name) {
      const teacherName = teacherMap.get(className) || currentTeacher || ''
      rows.push({
        className,
        teacherName,
        studentNo,
        seatNo: seat ? String(seat).padStart(2, '0') : '',
        name,
      })
      currentClass = className
    }
  }

  const normalized = normalizeRosterRows(rows, { requireClass: true }).map((r) => ({
    ...r,
    teacherName: r.teacherName || teacherMap.get(r.className) || '',
  }))
  if (!normalized.length) {
    return { ok: false, error: '截圖辨識後找不到有效名冊資料，請改用更清晰截圖或上傳 Excel' }
  }

  return {
    ok: true,
    rows: normalized,
    teachers: [...teacherMap.entries()].map(([className, teacherName]) => ({
      className,
      teacherName,
    })),
    schoolWide: true,
    layout: 'ocr-text',
    classNames: [...new Set(normalized.map((r) => r.className))],
    mapping: {
      className: '截圖 OCR',
      teacher: '截圖 OCR',
      seat: '截圖 OCR',
      name: '截圖 OCR',
      studentNo: '截圖 OCR',
    },
    filename,
    sheetName: '截圖OCR',
  }
}

/**
 * 截圖／圖片 OCR 辨識名冊（繁中＋英文）
 * @param {Blob|File|string} source
 */
export async function parseRosterImage(source, filename = 'screenshot.png', options = {}) {
  const schoolWide = Boolean(options.schoolWide)
  const onProgress = options.onProgress
  try {
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('chi_tra+eng', 1, {
      logger: (m) => {
        if (m?.status === 'recognizing text' && typeof m.progress === 'number') {
          onProgress?.({ stage: 'ocr', progress: m.progress })
        } else if (m?.status) {
          onProgress?.({ stage: m.status, progress: m.progress || 0 })
        }
      },
    })

    onProgress?.({ stage: 'recognizing text', progress: 0 })
    const { data } = await worker.recognize(source)
    await worker.terminate()

    const words = (data.words || []).filter((w) => String(w.text || '').trim())
    const items = words.map((w) => ({
      str: String(w.text).trim(),
      x: w.bbox?.x0 ?? 0,
      y: -(w.bbox?.y0 ?? 0),
      width: Math.max(1, (w.bbox?.x1 ?? 0) - (w.bbox?.x0 ?? 0)),
    }))

    if (schoolWide && items.length) {
      const matrix = buildMatrixFromPdfItems(items)
      const sideBySide = parseSideBySideSchoolBlocks(matrix)
      if (sideBySide.ok) {
        return { ...sideBySide, filename, sheetName: '截圖OCR', layout: 'ocr-side-by-side' }
      }
    }

    const fromText = schoolWide
      ? parseSchoolWideFromPlainText(data.text || '', filename)
      : parseRosterText(data.text || '')

    if (fromText.ok) {
      return {
        ...fromText,
        filename,
        sheetName: '截圖OCR',
        mapping: fromText.mapping || {
          className: '截圖 OCR',
          seat: '截圖 OCR',
          name: '截圖 OCR',
          studentNo: '截圖 OCR',
        },
      }
    }

    return {
      ok: false,
      error:
        fromText.error ||
        '無法從截圖辨識名冊，請用更清晰、完整的畫面，或改上傳 Excel（.xlsx）',
    }
  } catch (err) {
    return {
      ok: false,
      error: `截圖辨識失敗：${err?.message || '未知錯誤'}（需連網下載 OCR 語系檔）`,
    }
  }
}

/**
 * 依副檔名自動選擇 Excel／CSV／PDF／截圖圖片 解析
 * @param {{ schoolWide?: boolean, file?: Blob|File, mimeType?: string, onProgress?: Function }} options
 */
export async function parseRosterFile(bufferOrText, filename = '', options = {}) {
  const lower = String(filename || '').toLowerCase()
  const mimeType = options.mimeType || options.file?.type || ''

  if (
    isImageFile(filename, mimeType) ||
    (options.file instanceof Blob && String(options.file.type || '').startsWith('image/'))
  ) {
    return parseRosterImage(options.file || bufferOrText, filename || 'screenshot.png', options)
  }

  if (isPdfFile(filename, bufferOrText)) {
    return parseRosterPdf(bufferOrText, filename || 'roster.pdf', options)
  }
  // .xlsx / .XLSX / .xls / .csv 皆走試算表解析
  if (
    lower &&
    !/\.(xlsx|xls|csv)$/i.test(lower) &&
    !lower.includes('.')
  ) {
    // 無副檔名：先當 Excel 試，失敗再當 PDF
    const asExcel = parseRosterSpreadsheet(bufferOrText, `${filename || 'roster'}.xlsx`, options)
    if (asExcel.ok) return asExcel
  }
  return parseRosterSpreadsheet(bufferOrText, filename, options)
}

export function parseRosterText(text) {
  const parsed = []
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    // 過濾常見頁首頁尾
    if (/^(班級|名冊|學生名單|第\s*\d+\s*頁)/.test(line)) continue
    const parts = line.split(/[\s,\t|/]+/).filter(Boolean)
    if (parts.length < 2) continue

    if (parts.length === 2) {
      if (looksLikeStudentNo(parts[0]) && looksLikeName(parts[1])) {
        parsed.push({ studentNo: parts[0], seatNo: '', name: parts[1] })
      } else if (looksLikeName(parts[0]) && looksLikeStudentNo(parts[1])) {
        parsed.push({ name: parts[0], studentNo: parts[1], seatNo: '' })
      } else {
        parsed.push({
          seatNo: parts[0].padStart(2, '0'),
          studentNo: '',
          name: parts.slice(1).join(''),
        })
      }
      continue
    }

    // 嘗試從一行中抽出 座號／學號／姓名
    const seatToken = parts.find((p) => looksLikeSeat(p))
    const studentToken = parts.find((p) => looksLikeStudentNo(p))
    const nameToken = parts.find((p) => looksLikeName(p))

    if (studentToken && nameToken) {
      parsed.push({
        seatNo: seatToken ? seatToken.padStart(2, '0') : '',
        studentNo: studentToken,
        name: nameToken,
      })
      continue
    }

    if (looksLikeSeat(parts[0]) && looksLikeStudentNo(parts[1])) {
      parsed.push({
        seatNo: parts[0].padStart(2, '0'),
        studentNo: parts[1],
        name: parts.slice(2).join(''),
      })
    } else if (looksLikeStudentNo(parts[0]) && looksLikeSeat(parts[1])) {
      parsed.push({
        studentNo: parts[0],
        seatNo: parts[1].padStart(2, '0'),
        name: parts.slice(2).join(''),
      })
    } else if (looksLikeStudentNo(parts[0])) {
      parsed.push({
        studentNo: parts[0],
        seatNo: '',
        name: parts.slice(1).join(''),
      })
    } else {
      parsed.push({
        seatNo: parts[0].padStart(2, '0'),
        studentNo: '',
        name: parts.slice(1).join(''),
      })
    }
  }

  const rows = normalizeRosterRows(
    parsed.map((r) => ({
      ...r,
      studentNo: r.studentNo || '',
    })),
  )

  // 文字模式：若沒有學號，仍允許用座號衍生（維持相容）
  if (!rows.length) {
    let autoSeat = 1
    const fallback = parsed
      .filter((r) => r.name)
      .map((r) => {
        let seatNo = r.seatNo
        if (!seatNo) seatNo = String(autoSeat).padStart(2, '0')
        autoSeat = Math.max(autoSeat, Number(seatNo) + 1)
        return {
          name: r.name,
          seatNo,
          studentNo: r.studentNo || `s${seatNo}`,
        }
      })
    if (!fallback.length) return { ok: false, error: '無法解析名單，請確認格式' }
    return { ok: true, rows: fallback }
  }

  return { ok: true, rows }
}

export function buildSampleRosterWorkbook({ schoolWide = false } = {}) {
  // 全校範本採實際常見的「多班並排」版面
  const aoa = schoolWide
    ? [
        ['國一1 黃佩綾', '', '', '國一2 陳雅琪', '', '', '國二1 王老師', '', ''],
        ['座號', '姓名', '學號', '座號', '姓名', '學號', '座號', '姓名', '學號'],
        ['01', '王柏宸', '50001', '01', '方勻恩', '50046', '01', '江宥辰', '40055'],
        ['02', '朱恩妤', '50002', '02', '王聖傑', '50047', '02', '何亞玹', '40056'],
        ['03', '何品萱', '50003', '03', '吳亞諼', '50048', '03', '吳宇恩', '40057'],
      ]
    : [
        ['座號', '姓名', '學號'],
        ['01', '王小明', '1140101'],
        ['02', '陳雅婷', '1140102'],
        ['03', '李俊宏', '1140103'],
      ]
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  if (schoolWide) {
    // 模擬合併標題列視覺（解析不依賴合併）
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
      { s: { r: 0, c: 3 }, e: { r: 0, c: 5 } },
      { s: { r: 0, c: 6 }, e: { r: 0, c: 8 } },
    ]
  }
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, schoolWide ? '全校名冊' : '名冊')
  return wb
}
