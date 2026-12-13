# Poker Intel PWA v1.0

私人離線玩家資料庫，適用 iPhone Safari。

## 功能
- 玩家新增、編輯、刪除、搜尋
- 頭貼（本機縮圖）
- 高／中／低技術等級
- TAG、LAG、Nit 等打法分類
- VPIP、PFR、3-Bet、Fold to 3-Bet、C-Bet、Fold to C-Bet、AF、觀察手數
- Preflop / Flop / Turn / River 剝削策略
- 玩家觀察時間軸
- JSON 備份與還原
- Service Worker 離線快取

## 部署
PWA 必須透過 HTTPS 網站或 localhost 才能啟用 Service Worker。
將本資料夾內容部署到 GitHub Pages、Cloudflare Pages、Netlify 等靜態 HTTPS 主機即可。
本版不包含伺服器或帳號；玩家資料存在使用者裝置的瀏覽器 localStorage。

## iPhone 安裝
1. 用 iPhone Safari 開啟部署後的 HTTPS 網址。
2. 點分享按鈕。
3. 選擇「加入主畫面」。
4. 從主畫面開啟 Poker Intel。
5. 首次載入時請保持網路連線，之後可離線開啟。

## 重要限制
- 本機資料不會自動跨裝置同步。
- 清除 Safari 網站資料可能刪除資料，請定期匯出 JSON。
- 頭貼會壓縮成 JPEG data URL，匯出備份會包含頭貼。
- 這是 MVP，尚未進行真實 iPhone / Safari 裝置測試。
