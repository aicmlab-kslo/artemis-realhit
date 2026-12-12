# 在內地示範與部署

## 為何要處理

GitHub Pages（`*.github.io`）在內地經常無法解析或連線；Google Fonts、jsDelivr、storage.googleapis.com 亦多數連不到。舊版網站依賴後三者載入字體與 MediaPipe，一旦連不上，偵測與版面都會失效。

2026 年 12 月 12 日起，網站已把 MediaPipe WASM（約 19MB）、姿勢模型（5.6MB）及 Barlow Condensed 字體全部放入自己的檔案內。**只要網站本身能開啟，功能就完整，不會再向 Google 或 jsDelivr 發請求。** 這解決了「內容被牆」的問題，但沒有解決「GitHub Pages 本身連不上」的問題。

## 方案一：電腦本機離線示範（建議作主要方案）

把 `artemis-realthit-offline.zip` 解壓到示範用的電腦，雙擊 `start.command`（macOS）或 `start.bat`（Windows，需 Python 3），瀏覽器會開 `http://localhost:8080/`。鏡頭在 `localhost` 屬安全來源，不需 HTTPS，也不需網絡。

- 優點：零成本、零網絡風險、載入最快；簡報場地斷網也照用。
- 限制：只適用於電腦。手機或平板連電腦的 `http://192.168.x.x` 不能開鏡頭，因為瀏覽器只准 `https://` 或 `localhost` 使用鏡頭。
- 示範前先在同一部電腦完整跑一次；紀錄存在瀏覽器 IndexedDB，必要時先在「設定 › 備份」滙出。

## 方案二：內地可連的 HTTPS 鏡像（手機／平板用）

要讓 iPad 或手機在內地開鏡頭，網址必須是它們連得到的 HTTPS。免費選項各有明顯限制：

| 方案 | 費用 | 內地連線 | 主要限制 |
| --- | --- | --- | --- |
| 騰訊雲 CloudBase 靜態網站託管 | 有免費額度 | 好 | 默認域名限速 10KB/s，只供調試；對外要用已備案的自訂域名 |
| Gitee Pages | — | — | 服務已停止 |
| 阿里雲 OSS 靜態託管 | 按量 | 好 | 默認域名開 HTML 會強制下載；對外要用已備案自訂域名 |
| Cloudflare Pages | 免費 | 不保證 | 內地連線時快時慢，個別網絡完全連不上 |
| Vercel／Netlify／Firebase | 免費額度 | 差 | 內地多數連不上 |

若學校或學會已有**已備案域名**及內地雲主機（騰訊雲、阿里雲等），把 `dist/public` 上傳到該主機的靜態目錄即可，這是最穩定的手機方案；ICP 備案需時數週，不適合臨時示範。

## 方案三：即場內網穿透（臨時給 iPad 用）

在示範電腦跑本機伺服器，再用內地可用的穿透服務（例如 cpolar 免費版）把它變成一個 `https://` 網址，iPad 連同一個網絡便可開啟。免費版有頻寬與連線數限制，第一次載入要下載約 25MB 資產，需提前在香港試一次；不建議作為唯一方案。

## 不建議

- 用 `ghproxy` 一類 GitHub 代理轉發 Pages：不穩定、隨時失效，且把整站交予第三方代理。
- 把 `file://` 的 `index.html` 直接雙擊：鏡頭與 WASM 都會被瀏覽器擋。

## 示範前檢查清單

1. 電腦已解壓離線包，`start.command` 可執行（macOS 第一次需在「私隱與安全性」按「仍要開啟」）。
2. 開鏡頭、設定關節 range、射幾箭、看歷史，全部正常。
3. 需要 iPad 的話，已預先測試所選的 HTTPS 網址在內地網絡可開，且鏡頭獲准。
4. 準備一段後備錄影，以防場地鏡頭或電源出問題。

## 重新打包離線版

```bash
VITE_BASE=/ pnpm build
mkdir -p /tmp/offline && cp -r dist/public/. /tmp/offline/
cp docs/offline-demo/start.command docs/offline-demo/start.bat /tmp/offline/
# 可另加一份說明檔，然後壓縮 /tmp/offline
```

`docs/offline-demo/` 內的兩個啟動器與離線包所用的一致；`start.command` 會由 8080 起找可用端口，並只綁定 `127.0.0.1`。
