export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}/${m}/${day}`
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const date = formatDate(iso)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${date} ${hh}:${mm}`
}

export function greetingByHour(date = new Date()) {
  const h = date.getHours()
  if (h < 11) return '早安'
  if (h < 17) return '午安'
  return '晚安'
}

export function todayLabel(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}/${m}/${d}`
}

export function clampScore(value, maxScore) {
  const n = Number(value)
  if (Number.isNaN(n)) return null
  if (n < 0) return 0
  if (n > maxScore) return maxScore
  return Math.round(n * 10) / 10
}

export function calcAverage(scores) {
  const valid = scores.filter((s) => s !== null && s !== undefined && s !== '')
  if (!valid.length) return null
  const sum = valid.reduce((a, b) => a + Number(b), 0)
  return Math.round((sum / valid.length) * 10) / 10
}

export function pct(part, total) {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text)
  }
  const ta = document.createElement('textarea')
  ta.value = text
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
  return Promise.resolve()
}
