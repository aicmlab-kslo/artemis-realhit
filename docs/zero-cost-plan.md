# Artemis: RealHit — 低成本本機版

已落實無帳號、一部裝置多位本機使用者，以及 IndexedDB 紀錄。GitHub Pages 的靜態建置與工作流程已準備，實際發佈尚待指定 repository 和 GitHub 授權；自訂網域與 HTTPS 也尚未設定。

## 不需要應用程式伺服器

MediaPipe 偵測、Delay Cam、關節範圍判定和每日／每月統計都在使用者瀏覽器執行。個人資料不會上傳到學會後台。舊 Express／tRPC／MySQL 程式碼仍保留於專案，但 `pnpm build:static` 的發布版本不需要啟動它們。

一部裝置可新增、改名和切換本機使用者。每人有各自的關節設定和射箭紀錄。設定頁提供 JSON 匯出／匯入，供備份及移轉資料。

## 免費託管與網域費用

GitHub Free 的公開 repository 可使用 GitHub Pages，免費的 `github.io` 網址不需要購買網域。私人 repository 的 Pages 要視帳號方案是否支援。詳見 [GitHub 官方方案](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)。公開程式碼前須確認 repository 沒有金鑰或不應公開的內容。

GitHub Pages 自動處理 HTTPS 憑證，不需要另購 SSL。若使用自訂網域，註冊和續期費由網域供應商收取；已有學校或學會網域可考慮借用子網域。DNS 或其他服務費用仍以供應商方案為準。

這個方案減少伺服器月費與後台管理，不保證永遠零成本或零維護。仍應有一位交接人保管 GitHub、網域和 DNS 管理權，負責續期、平台政策變動，以及必要的瀏覽器／MediaPipe／CDN 相容性修正。

## 紀錄只存在原裝置和原網址

不同裝置、瀏覽器和網站來源各有自己的資料，不會自動同步。更換網址（例如 Manus → GitHub → 自訂網域）時，先在舊網址匯出，再在新網址匯入。HTTP 轉成 HTTPS，或根網域換成 `www`，也會改變來源；轉址不會搬移 IndexedDB。

清除網站資料、使用私密瀏覽或瀏覽器自動回收儲存空間，可能令紀錄消失。重要練習後應匯出備份到其他位置。學會沒有遠端紀錄副本，無法代為還原未備份的紀錄。

## 尚未承諾離線使用

此版本沒有已驗證的離線 PWA。網站檔案、MediaPipe 模型與 WASM 依賴網絡或瀏覽器快取；首次開啟需要下載。加入主畫面也不等於全部功能可離線使用。

實際部署、自訂網域、HTTPS 和發布檢查清單見 [GitHub Pages 發布指南](github-pages.md)。
