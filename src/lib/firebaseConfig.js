/**
 * 填入 Firebase 專案設定後即可啟用 Firestore 雲端同步。
 * 目前預設留空，系統會自動改用 localStorage + BroadcastChannel。
 *
 * 啟用步驟：
 * 1. 至 Firebase Console 建立專案並啟用 Firestore
 * 2. 將下方欄位替換為您的專案設定
 * 3. 安裝 firebase：npm install firebase
 * 4. 於 dataService.js 中啟用雲端分支
 */
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
}

export function isFirebaseConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
}
