# 成績與作業回報管理系統

現代化 EdTech SaaS 風格的班級成績／作業回報 Web 應用（React + Vite + Tailwind CSS）。

## 快速開始

```bash
npm install
npm run dev
```

瀏覽器開啟終端機顯示的本機網址（預設 `http://localhost:5173`）。

## 預設測試帳號

| 帳號 | 密碼 | 角色 | 說明 |
|------|------|------|------|
| `admin` | `admin123` | 管理員 | 可管理所有班級與帳號 |
| `teacher` | `teacher123` | 教師 | 僅國二5 |
| `teacher2` | `teacher123` | 教師 | 僅國二2 |
| `chinese_ta` | `ta123` | 國文小老師 | 國二5・僅國文科 |
| `math_ta` | `ta123` | 數學小老師 | 國二5・僅數學科 |
| `08501` | `08501` | 學生 | 國二5・座號01 王小明（帳密＝學號） |
| `08502` | `08502` | 學生 | 國二5・座號02 陳雅婷（帳密＝學號） |

登入頁可點「顯示測試帳號」一鍵填入；亦可使用「清空測試資料」還原範例資料。

## 技術重點

- **資料層** `src/lib/dataService.js`：localStorage + BroadcastChannel 跨分頁即時同步
- **Firebase 預留** `src/lib/firebaseConfig.js`：填入設定後可接 Firestore
- **匯出** SheetJS（`xlsx`）支援 `.xlsx` / `.csv`
- **權限**：管理員／教師、各科小老師（科目隔離）、學生（僅個人成績）

## 主要檔案結構

```
src/
  components/     # UI 元件（Modal、同步狀態膠囊等）
  context/        # AppContext 登入狀態與導航
  lib/            # dataService、seedData、firebaseConfig
  views/          # 登入、選班、主選單、成績總表、學生回報等
```
