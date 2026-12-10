# Artemis: RealHit

射箭有效練習記錄。Delay Cam 回看動作，MediaPipe 偵測關節角度，並自動判斷及記錄每日有效箭數。

本機模式無帳號，不需要應用程式伺服器。所有紀錄保存在使用者瀏覽器的 IndexedDB，一部裝置可選擇多位本機使用者。更換裝置、瀏覽器或網域前，請先匯出 JSON 備份。

「關於」頁整理產品功能、開發者與學會資料，可從頁首或手機底部導覽進入。

每次開啟鏡頭均使用即時全屏畫面。電話、iPad 和電腦的控制及設定選單預設收起；介面提供精簡繁體書面語、簡體中文和英文，頁首可即時切換。影像上的小型控制列可切換延遲回顧、開關角度、選擇完整／裁切填滿、錄影、返回設定及關閉鏡頭。完整模式保留整個取景，不會拉伸影像。

## 本機錄影

開啟鏡頭後，按紅色圓形開始錄影，按方形停止，再按下載圖示保存影片。「錄影（本機）」選單亦提供下載及清除操作。影片錄製原始即時鏡頭，不含聲音、骨架或角度浮層，不會上傳；與 Delay Cam 緩衝和箭數紀錄分開運作。

瀏覽器支援時優先使用 MP4，否則使用 WebM。每段最多 5 分鐘或 64MiB；會提前停止並預留最後封裝的容量。錄影未下載時不會被新錄影覆蓋；下載後可以開始下一段。切換設定或歷史頁會停止鏡頭，但保留影片，並在頁面右下角提供下載入口。

影片暫存於記憶體，不會加入 JSON 備份；關閉或重新載入網頁前請先下載。行動瀏覽器切至背景可能暫停錄影、延後停止或下載；若資料超過容量或封裝失敗，不會提供缺段影片。iPad Safari 的實際錄影與存檔仍需實機核對。不支援錄影的瀏覽器仍可使用鏡頭、延遲回顧及計數。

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
client/src/pages/                 Today／Settings／History／DayDetail／About
client/src/components/archery/    鏡頭、計數、折疊及本機使用者管理
client/src/lib/localStore.ts      IndexedDB、統計及 JSON 備份
client/src/lib/localClient.ts     本機資料 hooks，取代網絡請求
client/src/lib/cameraRecorder.ts  本機錄影、格式、下載及資源清理
client/src/hooks/                 MediaPipe、Delay Cam 緩衝及錄影
shared/                          角度目錄、判斷規則、日期及雙語文字
server/                          保留的舊版 Express／tRPC／MySQL
scripts/                         靜態 404 回退
```

## 發布

正式網站：[Artemis: RealHit](https://aicmlab-kslo.github.io/artemis-realhit/)。公開原始碼：[aicmlab-kslo/artemis-realhit](https://github.com/aicmlab-kslo/artemis-realhit)。2026 年 12 月 9 日 GitHub Actions 建置及部署成功，HTTPS 已強制啟用；實測首頁、CSS、JavaScript 及 MediaPipe 模組回傳 HTTP 200，HTTP 網址以 301 轉向 HTTPS。

本次使用免費 github.io，不需要購買網域或修改 DNS。設定／歷史等深層網址以 404.html 載入前端，HTTP 狀態仍為 404。電話與 iPad 的鏡頭、延遲播放及備份匯入／匯出仍需在實際裝置核對；目前未更換 MediaPipe Lite 模型，角度讀數的比例修正仍列為待處理問題。

GitHub repository 獨立用作 Pages 發佈來源，Manus 開發 repository 保持不變；現有公開 Manus 網址仍是舊版，不會自動轉址或搬移紀錄。發佈與檢查步驟見 [GitHub Pages 發布指南](docs/github-pages.md)。費用和備份責任見 [低成本本機版](docs/zero-cost-plan.md)。

## 資料

關節範圍、每支箭和每日／每月統計儲存在 IndexedDB（`artemis-realthit`）。設定頁可匯出／匯入 JSON 備份。換機或清除網站資料前應先匯出，重要紀錄也應定期備份。影片不會自動保存到 IndexedDB 或 JSON，須另行下載。
鏡頭以 1080p 擷取；延遲回顧的畫面緩衝以 720p JPEG 儲存，兼顧清晰度與記憶體，延遲畫面不再被放大成模糊影像。手機直向時若裝置仍回傳橫向串流，畫面會自動轉正；控制列的旋轉按鈕可手動調整方向。
瀏覽器支援時優先使用 MP4，否則使用 WebM。每段最多 5 分鐘或 192MiB；會提前停止並預留最後封裝的容量。位元率按鏡頭解像度自動調整：1080p 用 8 Mbps，720p 用 5 Mbps，令下載的影片保持清晰。錄影未下載時不會被新錄影覆蓋；下載後可以開始下一段。切換設定或歷史頁會停止鏡頭，但保留影片，並在頁面右下角提供下載入口。
