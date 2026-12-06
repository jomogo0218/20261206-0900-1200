/** localStorage key：Google Apps Script 網頁應用程式網址 */
export const SHEETS_URL_KEY = 'grade_hw_sheets_webapp_url'

/** 預設雲端後端（可被本機設定覆寫） */
export const DEFAULT_SHEETS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbx6MEFXzKk-87Kx74pjx4pJIHC4ElTjlQvNpGLn4vBN_LPsjPirRiVjQurR6YVLp2w9/exec'

export function getSheetsWebAppUrl() {
  try {
    const saved = String(localStorage.getItem(SHEETS_URL_KEY) || '').trim()
    if (saved) return saved
  } catch {
    /* ignore */
  }
  return DEFAULT_SHEETS_WEBAPP_URL
}

export function setSheetsWebAppUrl(url) {
  const next = String(url || '').trim()
  try {
    if (next) localStorage.setItem(SHEETS_URL_KEY, next)
    else localStorage.removeItem(SHEETS_URL_KEY)
  } catch {
    /* ignore */
  }
  return next || DEFAULT_SHEETS_WEBAPP_URL
}

export function isSheetsConfigured() {
  const url = getSheetsWebAppUrl()
  return /^https:\/\/script\.google\.com\//.test(url)
}
