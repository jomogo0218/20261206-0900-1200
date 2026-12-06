/**
 * 成績與作業回報系統 — Google 試算表雲端後端
 *
 * 設定步驟：
 * 1. 新建一個 Google 試算表
 * 2. 擴充功能 → Apps Script，貼上本檔全部內容並儲存
 * 3. 部署 → 新增部署 → 類型選「網頁應用程式」
 *    - 執行身分：我
 *    - 具有存取權的使用者：任何人
 * 4. 部署後複製網址，貼到系統「雲端設定」
 */

var STORE_SHEET = '_store'

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping'
  try {
    if (action === 'ping') {
      return json_({ ok: true, service: 'grade-hw-sheets', updatedAt: getUpdatedAt_() })
    }
    if (action === 'load') {
      var data = loadStore_()
      return json_({ ok: true, data: data, updatedAt: data && data.updatedAt })
    }
    if (action === 'meta') {
      return json_({ ok: true, updatedAt: getUpdatedAt_() })
    }
    return json_({ ok: false, error: '未知 action' })
  } catch (err) {
    return json_({ ok: false, error: String(err) })
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}'
    var body = JSON.parse(raw)
    if (body.action === 'save') {
      if (!body.data || typeof body.data !== 'object') {
        return json_({ ok: false, error: '缺少 data' })
      }
      saveStore_(body.data)
      return json_({ ok: true, updatedAt: body.data.updatedAt || new Date().toISOString() })
    }
    return json_({ ok: false, error: '未知 action' })
  } catch (err) {
    return json_({ ok: false, error: String(err) })
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  )
}

function getStoreSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet()
  var sh = ss.getSheetByName(STORE_SHEET)
  if (!sh) {
    sh = ss.insertSheet(STORE_SHEET)
    sh.getRange('A1').setValue('{}')
    sh.getRange('B1').setValue('updatedAt')
  }
  return sh
}

function loadStore_() {
  var sh = getStoreSheet_()
  var text = String(sh.getRange('A1').getValue() || '{}')
  try {
    return JSON.parse(text)
  } catch (err) {
    return null
  }
}

function getUpdatedAt_() {
  var data = loadStore_()
  return (data && data.updatedAt) || ''
}

function saveStore_(data) {
  var sh = getStoreSheet_()
  if (!data.updatedAt) data.updatedAt = new Date().toISOString()
  sh.getRange('A1').setValue(JSON.stringify(data))
  sh.getRange('B1').setValue(data.updatedAt)
  try {
    refreshReadableSheets_(data)
  } catch (err) {
    // 可讀分頁失敗不阻擋主同步
  }
}

/** 同步寫入人類可讀分頁，方便在試算表直接查看 */
function refreshReadableSheets_(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet()
  writeTable_(ss, '班級', [['id', '名稱']].concat(
    (data.classes || []).map(function (c) {
      return [c.id, c.name]
    }),
  ))
  writeTable_(ss, '學生', [['id', '班級id', '座號', '姓名', '學號']].concat(
    (data.students || []).map(function (s) {
      return [s.id, s.classId, s.seatNo, s.name, s.studentNo || '']
    }),
  ))
  writeTable_(ss, '帳號', [['id', '帳號', '密碼', '顯示名稱', '角色', '班級ids', '科目', '學生id']].concat(
    (data.users || []).map(function (u) {
      return [
        u.id,
        u.username,
        u.password || '',
        u.displayName,
        u.role,
        (u.classIds || []).join(','),
        (u.subjects || []).join(','),
        u.studentId || '',
      ]
    }),
  ))
  writeTable_(ss, '考試', [['id', '班級id', '科目', '名稱', '日期', '滿分', '及格', '可自報', '鎖定']].concat(
    (data.assessments || []).map(function (a) {
      return [
        a.id,
        a.classId,
        a.subject,
        a.name,
        a.date,
        a.maxScore,
        a.passScore,
        a.allowSelfReport ? 'Y' : 'N',
        a.locked ? 'Y' : 'N',
      ]
    }),
  ))
  writeTable_(ss, '成績', [['id', '考試id', '學生id', '分數', '回報者', '回報者名稱', '更新時間']].concat(
    (data.grades || []).map(function (g) {
      return [
        g.id,
        g.assessmentId,
        g.studentId,
        g.score === null || g.score === undefined ? '' : g.score,
        g.reportedBy || '',
        g.reportedByName || '',
        g.updatedAt || g.reportedAt || '',
      ]
    }),
  ))
}

function writeTable_(ss, name, rows) {
  var sh = ss.getSheetByName(name)
  if (!sh) sh = ss.insertSheet(name)
  sh.clearContents()
  if (!rows.length) return
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows)
}
