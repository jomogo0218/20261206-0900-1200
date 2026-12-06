import { getSheetsWebAppUrl, isSheetsConfigured } from './sheetsConfig.js'

async function parseJsonResponse(res) {
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('雲端回應不是 JSON，請確認 Apps Script 已部署為「任何人」可存取')
  }
}

/** 測試連線 */
export async function sheetsPing(url = getSheetsWebAppUrl()) {
  if (!url) return { ok: false, error: '尚未設定網址' }
  const res = await fetch(`${url}?action=ping`, {
    method: 'GET',
    redirect: 'follow',
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  return parseJsonResponse(res)
}

/** 讀取雲端完整資料 */
export async function sheetsLoad(url = getSheetsWebAppUrl()) {
  if (!url) return { ok: false, error: '尚未設定網址' }
  const res = await fetch(`${url}?action=load`, {
    method: 'GET',
    redirect: 'follow',
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const json = await parseJsonResponse(res)
  if (!json.ok) return json
  return { ok: true, data: json.data, updatedAt: json.updatedAt || json.data?.updatedAt }
}

/** 只讀 updatedAt */
export async function sheetsMeta(url = getSheetsWebAppUrl()) {
  if (!url) return { ok: false, error: '尚未設定網址' }
  const res = await fetch(`${url}?action=meta`, {
    method: 'GET',
    redirect: 'follow',
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  return parseJsonResponse(res)
}

/**
 * 寫入雲端（Content-Type: text/plain 避免 CORS preflight）
 */
export async function sheetsSave(data, url = getSheetsWebAppUrl()) {
  if (!url) return { ok: false, error: '尚未設定網址' }
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'save', data }),
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  return parseJsonResponse(res)
}

export function sheetsReady() {
  return isSheetsConfigured()
}
