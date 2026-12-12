// Brass: Birmingham — Daiyu Edition Firebase 設定範例
// 複製為 firebase-config.js 並填入您的 Firebase 專案憑證，即可啟用 Google 登入與跨裝置同步。
// 若未設定，遊戲仍可 100% 離線使用本地 IndexedDB 自動存檔與瀏覽器本地 WASM AI。
window.__BRASS_FIREBASE_CONFIG__ = {
	apiKey: 'YOUR_FIREBASE_API_KEY',
	authDomain: 'YOUR_PROJECT.firebaseapp.com',
	projectId: 'YOUR_PROJECT_ID',
	storageBucket: 'YOUR_PROJECT.firebasestorage.app',
	messagingSenderId: 'YOUR_SENDER_ID',
	appId: 'YOUR_APP_ID'
};
