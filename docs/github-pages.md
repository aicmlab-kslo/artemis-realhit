# 部署至 GitHub Pages

本專案可部署為靜態網站。使用 GitHub Free 的公開儲存庫時，GitHub Pages 託管不需要月費；自訂網域的註冊與續約費另計。[1] 射箭紀錄儲存在使用者瀏覽器的 IndexedDB，不需要部署應用程式伺服器或遠端資料庫。

2026 年 12 月 9 日 08:18，使用者確認改在 `aicmlab-kslo` 帳號發佈。公開儲存庫 [aicmlab-kslo/artemis-realhit](https://github.com/aicmlab-kslo/artemis-realhit) 已成功建立，正在準備首次部署。目標網址為 `https://aicmlab-kslo.github.io/artemis-realhit/`，尚未上線。本次選擇免費 github.io，不購買或綁定自訂網域，所以自訂 DNS、TXT 驗證及網域續約不適用。

此 GitHub 儲存庫獨立用於 Pages 發佈；Manus 開發儲存庫仍保留，不切換 canonical origin。以下 `<owner>` 與 `<repository>` 分別為 `aicmlab-kslo` 及 `artemis-realhit`；`<domain>` 和 `example.com` 只供日後自訂網域時參考。先前 Cherry 帳號的空儲存庫保留原狀，不刪除或转移。

官方指引核對日期：2026 年 12 月 9 日。

## 先前的帳號與授權問題（已由更改發佈帳號處理）

08:18 的最新決定取代以下重新連接 Cherry 帳號的方案。目前使用已連接的 `aicmlab-kslo`，在該帳號建立並發佈新的同名 repository。

2026 年 12 月 9 日 08:16，使用者表示已加入 repository 的 App 授權。重新核對後，目前 GitHub 連接帳號為 `aicmlab-kslo`，而目標 repository 屬於 `cherry63538004-tech`。目前 push/admin 均為 false；repository 仍為空，未再次嘗試寫入，Pages 未啟用。

保留此 repository 時，需在 Manus 重新連接 GitHub，確認授權頁選擇 `cherry63538004-tech`。目前連接設定沒有可切換的多帳號資料，舊 Cherry 認證已無效。若只能使用 `aicmlab-kslo`，須先由使用者明確確認新的發佈帳號與 repository，再更改目標；不能自行建立另一個網站。

### 先前的 App 存取問題

GitHub metadata 顯示帳號對此儲存庫有 push/admin 角色，但實際連接的 Git 寫入回覆 Permission denied。GitHub App 只能執行使用者與 App 都獲准執行的操作；帳號角色不會自動擴大 App 的權限。[15]

在 [GitHub 已安裝 App 設定](https://github.com/settings/installations) 找到與 Manus 連接相關的 App，按 **Configure**。在 **Repository access** 選擇 **Only select repositories**，把 `artemis-realhit` 加入清單，再按 **Save**。[16] 只需授權這個儲存庫，不需要新增其他 repository 的存取權。

同時查看 **Permissions** 是否涵蓋程式碼寫入、工作流程及 Pages 管理。使用者可調整 App 能存取哪些儲存庫，但 App 的權限集合由該 App 申請。若清單中沒有相關 App，或只提供讀取權限，請回 Manus 的連接器設定重新連接 GitHub；若仍無法獲得寫入權限，改為由使用者自行上傳。不要把 GitHub token 或密碼貼到對話中。

授權完成後，先重新核對 repository 狀態與存取權，再續傳已備妥的原始碼；不重建儲存庫、不重複建立提交，也不嘗試其他憑證繞過拒絕。待上傳成功後才啟用 Pages、核對實際 Actions 結果及 HTTPS。

## 1. 費用與維護責任

GitHub Free 支援公開儲存庫的 GitHub Pages。若要從私人儲存庫發布，須使用支援此功能的付費方案，例如個人帳號的 GitHub Pro，或組織的 GitHub Team。私人儲存庫本身不會讓網站自動成為私人網站。[1]

現有工作流程使用 `ubuntu-latest` 標準 GitHub 託管執行器。公開儲存庫的標準執行器運算免費；大型執行器與超出適用額度的儲存空間另有計費規則。不要把「免費託管」理解為所有 GitHub 服務都無限制免費。[2]

GitHub Pages 使用 Let's Encrypt 自動申請 HTTPS 憑證，憑證本身免費，不需要另購 SSL 憑證。[3] [4] 自訂網域須向網域註冊商註冊並按期續約。首年優惠價可能低於續約價，實際費用須以所選網域及註冊商的續約報價為準。[5] 已有網域時，通常可在其下新增子網域，不必另購一個網域；DNS 服務或轉址服務是否收費，則依供應商方案而定。

持續維護仍包括網域續約、DNS 設定、依賴更新及本機資料備份。GitHub 處理憑證申請與部署至其 HTTPS 服務的流程；網域或 DNS 變更後，仍須重新檢查網站與憑證狀態。[3]

## 2. 先備份，再建立部署

更換網域前，請先在舊網址開啟設定頁，使用「匯出備份」下載 JSON。確認檔案已保存，再設定自訂網域或停用舊網站。設定自訂網域可能使原本的 GitHub Pages 網址開始轉址，應在這一步之前完成備份。

IndexedDB 按來源隔離資料。來源由通訊協定、主機名稱及連接埠共同決定。[6] 從 `manus.space` 換到 `github.io` 或自訂網域時，新網站無法直接讀取舊來源的資料。從根網域換到 `www` 子網域，也會切換來源。HTTP 轉成 HTTPS 同樣會切換來源；只改同一來源下的路徑則不會。

轉址只改變瀏覽位置，不會搬移 IndexedDB。上線後須在新網址使用「匯入備份」，並核對使用者資料與射箭紀錄。更換裝置或瀏覽器前也應先備份。不要以「清除網站資料」處理快取問題，因為這可能一併刪除 IndexedDB。[6]

使用者確認 GitHub 目標後，將此專案推送至該儲存庫的 `main` 分支。若要維持免費方案，採用公開儲存庫，並先檢查內容中沒有秘密金鑰或不應公開的資料。

在儲存庫的 **Settings → Pages → Build and deployment**，將 **Source** 設為 **GitHub Actions**。現有 `.github/workflows/pages.yml` 已包含建置及部署工作。推送至 `main` 會觸發部署，也可在 **Actions → Deploy to GitHub Pages → Run workflow** 手動執行。[7]

現有流程使用 Node.js 22 與 `package.json` 鎖定的 pnpm 10.18.0，執行 `pnpm install --frozen-lockfile`、`pnpm check`、`pnpm test` 及 `pnpm build:static`，再上傳 `dist/public`。其中 `scripts/make-404.mjs` 會將 `index.html` 複製成 `404.html`。程式檢查失敗便不會發布。只修改 README、TODO 或 docs 目錄時不自動重新部署；需要時仍可手動執行工作流程。

## 3. 設定正確的 VITE_BASE

`VITE_BASE` 是建置時的網站基底路徑。現有 `vite.config.ts` 會讀取此環境變數，前端路由也會使用 Vite 的 `BASE_URL`。因此必須在建置前確定網址形式。

目前工作流程會優先使用儲存庫的 Actions 變數 `vars.VITE_BASE`。沒有設定時，先執行 `actions/configure-pages@v5`，再使用其 `base_path` 輸出：空路徑使用 `/`，其他路徑補上尾端 `/`。這會跟隨實際 Pages 網域與路徑設定，不再只按 repository 名稱猜測。GitHub 真正的使用者或組織網站，儲存庫名稱必須是 `<owner>.github.io`。[8]

請依實際發布位置選擇：

- 一般專案網站 `https://<owner>.github.io/<repository>/`，使用 `/<repository>/`。沒有額外網域設定時，可保留現有預設值。
- 使用者或組織網站 `https://<owner>.github.io/`，使用 `/`。
- 在本儲存庫直接設定自訂網域、網站位於 `https://<domain>/` 時，使用 `/`。

若帳號的使用者或組織網站已有自訂網域，而本專案只是繼承該網域，專案通常仍位於 `https://<domain>/<repository>/`。這種情況須保留 `/<repository>/`；只有在本專案儲存庫直接綁定自己的網域時，才使用根路徑。[9]

前往 **Settings → Secrets and variables → Actions → Variables → New repository variable**，設定名稱 `VITE_BASE`，值填入所需路徑。直接綁定自訂網域時填 `/`。此值不是秘密，不需放入 Secrets。

設定或變更變數後，重新執行工作流程。變更 DNS 或 Pages 的 Custom domain 不會改寫已建置檔案中的資源路徑。若日後取消自訂網域並回到一般專案網址，也要把變數改回 `/<repository>/`，或刪除變數以使用預設值，再重新建置。

## 4. 先驗證網域，再設定網站與 DNS

GitHub 建議先完成網域驗證，再把網域加入儲存庫；加入儲存庫後，才將網站的 DNS 指向 GitHub Pages。先指向 GitHub、卻未綁定及驗證網域，會增加網域被其他人接管的風險。[10] [11]

1. 在擁有儲存庫的個人帳號 **Settings → Pages**，或該組織的 **Settings → Pages**，選擇 **Add a domain**。這不是儲存庫的 Settings。
2. 輸入要驗證的網域，依 GitHub 顯示的名稱與驗證值新增 DNS TXT 紀錄。名稱通常包含 `_github-pages-challenge-<owner>`；完整名稱與驗證碼均以頁面提供的內容為準，不可自行猜測。
3. 等待 TXT 紀錄生效，返回 GitHub 按 **Verify**。驗證成功後保留 TXT 紀錄，以維持驗證狀態。
4. 到本專案儲存庫的 **Settings → Pages → Custom domain**，輸入完整主機名稱並按 **Save**。只填網域，不填 `https://` 或路徑。
5. 完成下一節所需的網站 DNS 紀錄，再確認 Pages 的 DNS 檢查結果。

驗證根網域可保護它與其直屬子網域，保護範圍不會自動延伸至所有層級。不要使用指向 GitHub Pages 的萬用字元 DNS，例如 `*.example.com`；即使已驗證，較深層子網域仍可能被接管。[10]

刪除儲存庫、關閉 Pages 或取消綁定時，應同步移除或改正不再使用的 GitHub Pages DNS 紀錄。尤其不可讓未驗證的網域持續指向已停用的網站。[9] [10]

### GitHub Actions 不需要 CNAME 檔案

本專案使用自訂 GitHub Actions 工作流程發布。依 GitHub 官方說明，此模式不會自動建立 `CNAME` 檔案；任何既有 `CNAME` 檔案都會被忽略，也不需要這個檔案。[11] [12]

因此不用把 `client/public/CNAME.example` 改名，也不能靠輸出目錄中的 `CNAME` 固定網域。自訂網域以儲存庫的 **Settings → Pages → Custom domain** 為準。只有改用「從分支發布」時，才適用發布來源根目錄的 `CNAME` 檔案規則。[12]

DNS 的 `CNAME` 紀錄與儲存庫中的 `CNAME` 檔案是不同設定；下一節的 DNS 紀錄仍然需要。

## 5. 子網域與根網域的 DNS

### 只使用子網域

若選擇 `app.example.com` 或 `www.example.com`，在 DNS 供應商新增該主機名稱的 `CNAME` 紀錄，目標填 `<owner>.github.io`。有些供應商的名稱欄只需填 `app` 或 `www`，有些需填完整主機名稱，依其介面說明操作。[11]

目標不可包含 `https://`、儲存庫名稱或任何路徑。即使是專案網站，也指向 `<owner>.github.io`，而不是 `<owner>.github.io/<repository>`。不要把子網域指向根網域，這可能造成 HTTPS 或網站存取問題。[11]

只發布 `app.example.com` 時，不需要為 `example.com` 新增 GitHub Pages 的 A 紀錄。根網域可以保留原有用途。也不要把任意子網域與根網域當成一組會自動互轉的別名；GitHub 官方支援的根網域互轉配對是根網域與對應的 `www`。[11] [12]

### 使用根網域

若選擇 `example.com`，可在 DNS 供應商為根網域建立 A 紀錄。名稱通常是 `@`，也可能需留空或填完整網域。採用 A 紀錄方案時，加入 GitHub 官方列出的四個 IPv4 位址：[11]

```text
185.199.108.153
185.199.109.153
185.199.110.153
185.199.111.153
```

如要支援 IPv6，另加入以下四個 AAAA 位址。GitHub 建議仍保留 A 紀錄，不要只依賴 IPv6：[11]

```text
2606:50c0:8000::153
2606:50c0:8001::153
2606:50c0:8002::153
2606:50c0:8003::153
```

若供應商支援根網域的 `ALIAS` 或 `ANAME`，也可改用這類紀錄指向 `<owner>.github.io`，作為 A 紀錄方案的替代。不要在根網域直接套用一般子網域的 CNAME 做法。[11]

移除同一網站主機名稱上指向舊服務或停放頁的衝突紀錄。舊 AAAA 紀錄也要處理，否則 IPv6 使用者可能連到錯誤網站，並妨礙憑證申請。其他用途的 MX 或驗證 TXT 紀錄不應一併刪除。[3] [11]

### 同時支援根網域與 www

GitHub 建議根網域網站也設定 `www`。根網域使用上述 A 與選用的 AAAA，或 ALIAS／ANAME；`www` 則新增 CNAME，直接指向 `<owner>.github.io`。[11]

在 **Custom domain** 選定主要網址後，正確設定的另一個網址會自動轉址。選 `example.com`，`www.example.com` 便轉向根網域；選 `www.example.com`，根網域便轉向 `www`。兩邊 DNS 都須正確設定。[11]

DNS 變更可能需要最多 24 小時傳播。可使用 DNS 查詢工具核對 A、AAAA、CNAME 及驗證 TXT 的值，再查看 GitHub Pages 的 DNS 檢查。[11]

## 6. HTTPS 憑證與 Enforce HTTPS

儲存庫儲存自訂網域後，GitHub 會啟動 DNS 檢查。檢查通過後，GitHub 排程向 Let's Encrypt 申請 TLS 憑證，再將有效憑證部署到 Pages 的 HTTPS 服務。[3]

憑證申請與 DNS 傳播各自需要時間。官方故障排除文件指出，自訂網域設定後，HTTPS 可能需要最多一小時才可使用；管理文件則指出 **Enforce HTTPS** 選項可能要等最多 24 小時才可用。這些是等待指引，不應承諾在固定幾分鐘內完成。[11] [12]

當選項可用時，在 **Settings → Pages** 勾選 **Enforce HTTPS**，讓 HTTP 請求自動轉向 HTTPS。確認實際網址沒有憑證錯誤，CSS、JavaScript 與圖片也沒有透過 HTTP 載入的混合內容。[3]

如果憑證一直無法建立，先核對網站主機名稱的 DNS，清除衝突或指向非 GitHub 的紀錄。若網域設有 CAA，也須允許 `letsencrypt.org` 簽發憑證。修正後仍卡住時，可依官方指引移除並重新加入 Custom domain，以重啟申請流程；操作期間保留驗證 TXT，並注意網站可能暫時無法使用。[3] [12]

公開網站的鏡頭功能必須在 HTTPS 等安全環境中執行，且仍須取得使用者授權。`localhost` 是開發時的例外，不能用來判定公開 HTTP 網站也能開鏡頭。換網域後，瀏覽器可能需要重新取得鏡頭權限。[13]

## 7. GitHub 網址與舊 manus.space 網址的轉址

完成本儲存庫的 Custom domain 綁定後，原本的 GitHub Pages `github.io` 網址會導向所設定的自訂網域。這是 GitHub Pages 的網域設定行為；發布前仍要實測原網址與深層連結的最終位置。[9] [11] 若使用根網域與 `www`，它們的互轉條件見前述 DNS 設定。

舊 `manus.space` 網址屬於另一個託管來源。把新網站部署到 GitHub Pages，不會自動讓舊 Manus 網址轉址；新增 DNS CNAME 也不是 HTTP 轉址設定。舊網址若要導向新網站，必須能管理舊網站或其託管服務，並在該處另行設定轉址。若無法設定，便須更新對外連結與 QR code，並在可管理的舊頁面提供遷移通知。

目前舊網址為 `https://archery-jbrvyv8v.manus.space`。2026 年 12 月 9 日檢查顯示該公開版仍未包含本次本機儲存與全屏鏡頭改動。本次 GitHub 目標改為 `https://aicmlab-kslo.github.io/artemis-realhit/`，正在首次部署準備中。舊址保持原狀，未設定轉址，也未重新發布 Manus。

舊版帳號的伺服器紀錄與新版 IndexedDB 不同；若舊網站沒有 JSON 匯出入口，須先提供一次性匯出方式，不能假設可直接使用新版備份按鈕。已有本機資料的來源則可使用「匯出備份」。轉址前完成對應匯出，再核對新址的使用者和歷史紀錄，並測試路徑與查詢參數。網站已轉址不表示資料已遷移。

## 8. 深層連結與 HTTP 404 限制

GitHub Pages 會在請求不存在的頁面時顯示自訂 `404.html`。[14] 本專案將首頁複製成該檔案，讓直接開啟 `/settings`、`/history` 等前端路由時，瀏覽器仍能載入應用程式，再由 JavaScript 顯示對應畫面。

這是 404 回退，不是伺服器端的成功路徑重寫。直接請求未對應實體檔案的深層路由時，HTTP 狀態仍是 **404**，即使瀏覽器最後能顯示設定頁。它可能影響搜尋引擎、連結預覽與只檢查狀態碼的監測工具。需要深層網址回傳 HTTP 200 時，須另行採用預先產生頁面、雜湊路由，或支援路徑重寫的託管服務；這些不在目前工作流程內。

專案子路徑的設定頁網址是 `https://<owner>.github.io/<repository>/settings`，不是 `https://<owner>.github.io/settings`。本儲存庫直接綁定自訂網域後才使用 `https://<domain>/settings`。

## 9. 發布檢查清單

以下清單用於正式發布及每次更換網域。已勾選的項目為本次已核對內容，其餘待實際發佈完成；自訂 DNS、TXT 驗證、根網域與 www 互轉本次不適用。

- [x] 使用者已確認改用 `aicmlab-kslo`，公開儲存庫 `aicmlab-kslo/artemis-realhit` 已建立，目標為該帳號的 github.io 網址。
- [x] TypeScript、61 個單元測試和 `/artemis-realhit/` 靜態建置通過；index.html 的資源路徑正確，404.html 與首頁一致，未載入開發日誌 script。
- [ ] 原始碼已成功上傳，Pages 已啟用。新 repository 的 metadata 已確認 push/admin=true，待實際執行核對。
- [ ] 已確認 DNS 管理權限；使用自訂網域時，已確認續約價格與到期日。
- [ ] 已從舊來源匯出 JSON 備份，確認檔案可讀，並保留至新來源還原完成。
- [x] 公開快照只含目前 190 個 tracked files，排除舊 Git 歷史、環境檔、runtime 日誌與本機資料；常見 credential prefix 檢查未發現問題，公開儲存庫可使用免費 Pages。
- [ ] **Settings → Pages → Source** 已選 **GitHub Actions**，且 `github-pages` 環境允許 `main` 部署。
- [ ] `VITE_BASE` 與實際網址路徑一致；變更變數後已重新建置，而不是只修改 DNS。
- [ ] 使用自訂網域時，已在正確的帳號或組織完成 TXT 驗證，並保留驗證紀錄。
- [ ] 已先在儲存庫儲存 Custom domain，再把網站 DNS 指向 GitHub；沒有指向 Pages 的萬用字元紀錄。
- [ ] 子網域 CNAME 或根網域的 A／AAAA、ALIAS／ANAME 已正確設定，舊服務的衝突紀錄已移除。
- [ ] 如需根網域與 `www` 互轉，兩邊 DNS 都已設定；已測試它們導向所選的主要網址。
- [ ] Actions 的 build 與 deploy 都成功；發布產物含 `dist/public/index.html` 與 `dist/public/404.html`。
- [ ] 首頁成功載入，CSS 與 JavaScript 沒有路徑錯誤或混合內容；HTTPS 憑證有效，已勾選 **Enforce HTTPS**，HTTP 能轉向 HTTPS。
- [ ] 直接開啟及重新整理設定頁、歷史頁均能顯示；已接受並記錄深層路由仍回傳 HTTP 404 的限制。
- [ ] 已在實際使用的電話、iPad 直向／橫向及電腦測試鏡頭授權；每次開鏡頭預設全屏，沒有半屏側欄，數字與小型控制列不重疊，返回原有折疊設定及停止鏡頭正常。
- [ ] 已測試完整畫面與裁切填滿、即時骨架及角度顯示、延遲影像，以及射箭紀錄和重新載入後的資料保存；不同裝置取景比例的黑邊是保留完整影像所需，不應用拉伸消除。
- [ ] 在新網址可匯出備份；更換來源時，已匯入舊 JSON 並核對使用者資料與射箭紀錄。
- [ ] 已測試原 `github.io` 網址的轉址；舊 `manus.space` 轉址已另行設定並測試，或已明確記錄無法設定及替代通知方式。
- [ ] 對外連結與 QR code 已更新為主要 HTTPS 網址；已確認沒有仍宣稱已遷移、卻指向舊站的入口。

## 10. 常見問題

### 首頁空白或 CSS、JavaScript 載入失敗

先查看瀏覽器網路面板中的資源網址。若本儲存庫已直接綁定自訂網域，卻仍請求 `/<repository>/assets/...`，把 Actions 的 `VITE_BASE` 設為 `/` 並重新建置。一般專案子路徑則使用 `/<repository>/`。

### 設定頁看起來正常，但狀態碼是 404

這是目前回退方案的預期行為。若畫面也無法載入，再確認發布產物包含 `404.html`，並檢查資源基底路徑。不能把畫面能顯示記作 HTTP 200。

### DNS 檢查成功，但 Enforce HTTPS 尚不可用

DNS 檢查與憑證建立是不同階段。先按官方等待指引觀察，再檢查 AAAA 或 CAA 等紀錄；必要時依官方方式重新加入 Custom domain。[3] [12]

### 換網域、換瀏覽器或換裝置後沒有紀錄

新來源或新瀏覽器無法直接存取舊 IndexedDB。請在仍可存取舊資料的瀏覽器匯出備份，再到新網址匯入。若原瀏覽器資料已被刪除且沒有備份，GitHub Pages 不會保存可供還原的射箭資料副本。[6]

### 如何更新網站

完成並提交專案更新後，推送至已確認的 GitHub 儲存庫 `main`，或手動執行既有 Pages 工作流程。等部署成功後，在實際公開網址檢查更新；部署時間以當次 Actions 執行情況為準。

## References

[1]: https://docs.github.com/en/get-started/learning-about-github/githubs-plans "GitHub 官方：GitHub 的方案與 Pages 支援"
[2]: https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions "GitHub 官方：GitHub Actions 計費"
[3]: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https "GitHub 官方：HTTPS、憑證申請與 DNS 檢查"
[4]: https://letsencrypt.org/about/ "Let's Encrypt 官方：免費與自動化憑證服務"
[5]: https://www.icann.org/resources/pages/domain-name-renewal-expiration-faqs-2018-12-07-en "ICANN 官方：網域續約、到期與續約費用"
[6]: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology "MDN：IndexedDB 的來源隔離與資料保存限制"
[7]: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages "GitHub 官方：使用自訂 Actions 工作流程發布 Pages"
[8]: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages "GitHub 官方：Pages 網站類型、儲存庫名稱與預設網址"
[9]: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages "GitHub 官方：自訂網域、跨儲存庫繼承與安全性"
[10]: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages "GitHub 官方：TXT 網域驗證與防止網域接管"
[11]: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site "GitHub 官方：子網域、根網域 DNS、CNAME 與自動轉址"
[12]: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages "GitHub 官方：CNAME、HTTPS 與 CAA 故障排除"
[13]: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia "MDN：鏡頭 API 的安全環境與授權要求"
[14]: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site "GitHub 官方：自訂 404 頁面"
[15]: https://docs.github.com/en/apps/using-github-apps/authorizing-github-apps "GitHub 官方：使用者角色與 GitHub App 授權的交集"
[16]: https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps "GitHub 官方：檢查 App 權限及調整 repository access"
