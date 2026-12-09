# Artemis: RealHit

射箭有效練習記錄。Delay Cam 回看動作，MediaPipe 偵測關節角度，並自動判斷及記錄每日有效箭數。

本機模式無帳號，不需要應用程式伺服器。所有紀錄保存在使用者瀏覽器的 IndexedDB，一部裝置可選擇多位本機使用者。更換裝置、瀏覽器或網域前，請先匯出 JSON 備份。

每次開啟鏡頭都進入全屏畫面，不再把 iPad 或電腦分成鏡頭與側欄兩部分。影像上的小型控制列可切換即時／延遲、開關角度、選擇完整／裁切填滿、返回原有折疊設定及關閉鏡頭。完整模式保留整個取景，不會拉伸影像。

## 開發

```bash
pnpm install
pnpm dev:static     # 純前端，http://localhost:3000
pnpm check          # TypeScript
pnpm test           # vitest
pnpm build:static   # 靜態檔案輸出到 dist/public
```

`pnpm dev`（Express + Vite）仍保留作開發用途；GitHub Pages 的本機版不需要它。

## 專案結構

```text
client/src/pages/                 Today／Settings／History／DayDetail
client/src/components/archery/    鏡頭、計數、折疊及本機使用者管理
client/src/lib/localStore.ts      IndexedDB、統計及 JSON 備份
client/src/lib/localClient.ts     本機資料 hooks，取代網絡請求
client/src/hooks/                 MediaPipe 偵測及 Delay Cam 緩衝
shared/                          角度目錄、判斷規則、日期及雙語文字
server/                          保留的舊版 Express／tRPC／MySQL
scripts/                         靜態 404 回退
```

## 發布

正式網站：[Artemis: RealHit](https://aicmlab-kslo.github.io/artemis-realhit/)。公開原始碼：[aicmlab-kslo/artemis-realhit](https://github.com/aicmlab-kslo/artemis-realhit)。2026 年 12 月 9 日 GitHub Actions 建置及部署成功，HTTPS 已強制啟用；實測首頁、CSS、JavaScript 及 MediaPipe 模組回傳 HTTP 200，HTTP 網址以 301 轉向 HTTPS。

本次使用免費 github.io，不需要購買網域或修改 DNS。設定／歷史等深層網址以 404.html 載入前端，HTTP 狀態仍為 404。電話與 iPad 的鏡頭、延遲播放及備份匯入／匯出仍需在實際裝置核對；目前未更換 MediaPipe Lite 模型，角度讀數的比例修正仍列為待處理問題。

GitHub repository 獨立用作 Pages 發佈來源，Manus 開發 repository 保持不變；現有公開 Manus 網址仍是舊版，不會自動轉址或搬移紀錄。發佈與檢查步驟見 [GitHub Pages 發布指南](docs/github-pages.md)。費用和備份責任見 [低成本本機版](docs/zero-cost-plan.md)。

## 資料

關節 range、每支箭和每日／每月統計儲存在 IndexedDB（`artemis-realthit`）。設定頁可匯出／匯入 JSON 備份。換機或清除網站資料前應先匯出，重要紀錄也應定期備份。
