# 小丸的日語之旅｜GitHub + Render

1. 在 https://github.com/new 建立 Private 儲存庫，解壓縮後把內容上傳至根目錄。請確認 render.yaml、Dockerfile、game 資料夾在同一層。請勿上傳 .env 或任何密鑰。
2. 前往 https://dashboard.render.com/ 建立 Blueprint，連接剛才的 GitHub 儲存庫。確認只有一項 Free Web Service 再套用。如服務名稱衝突，可更改 render.yaml 中的 name。無須設定 APP_ORIGIN，程式會讀取 RENDER_EXTERNAL_URL。
3. 部署成功後，在 https://console.cloud.google.com/auth/clients 選擇原來的網頁用戶端，將 Render 指派的完整 HTTPS 網址加入已授權的 JavaScript 來源，不含路徑及結尾斜線。確認目標對象為外部，正式開放前檢查發布狀態。
4. 開啟該網址，以 Gmail 登入。登出後重新整理應回到登入頁。未登入時直接開啟 /game.js 應回傳 HTTP 401。請勿啟用 GitHub Pages 公開題庫。

Google 用戶端 ID 已預設，無須填寫 Client Secret。僅允許通過驗證的 @gmail.com 使用者。進度按帳號保存在裝置瀏覽器；伺服器休眠或重啟會清除登入狀態，需再次登入。免費服務有使用額度及休眠限制。

本機測試使用 Node 24，執行 npm ci 及 npm test。測試模擬 Google 身分驗證，正式登入仍須線上驗證。
