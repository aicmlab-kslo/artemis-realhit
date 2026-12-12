/**
 * 介面語言：繁體中文（書面語）／簡體中文／English。
 *
 * `tr("繁體中文原文")` 以中文原文作為 key：英文查對照表，
 * 簡體中文按繁體原文轉換。缺少英文翻譯時回落中文原文，避免出現空白或代號。
 */

import { toSimplified } from "./simplified";

export type Lang = "zh" | "zh-Hans" | "en";

export const LANGS: Lang[] = ["zh", "zh-Hans", "en"];

/** 語言選單名稱以各自語言顯示，不翻譯。 */
export const LANG_LABELS: Record<Lang, string> = {
  zh: "繁體中文",
  "zh-Hans": "简体中文",
  en: "English",
};

/** 英文對照表（key ＝繁體中文原文）。由 scripts 產生，見 dictionary 測試。 */
const EN: Record<string, string> = {
  "偵測到放箭，但「設定」裡仍未有關節，所以沒有記錄。": "A release was detected, but no joints are set up yet, so nothing was recorded.",
  "偵測到放箭，但鏡頭這一刻量不到任何關節讀數，所以沒有記錄。": "A release was detected, but the camera could not measure any joint at that moment, so nothing was recorded.",
  "偵測診斷：相位 {phase} · 拉弦手水平位置 {forward} 肩寬（負數＝頸後）· 頸後門檻 {threshold} · 後移門檻 {backward}": "Detection readout: phase {phase} · draw hand {forward} shoulder-widths horizontally (negative = behind the neck) · neck threshold {threshold} · backward threshold {backward}",
  "有效練習箭的角度": "Effective arrow angles",
  "有效 {count} 支 · 平均 {avg}°": "{count} effective · average {avg}°",
  "最近一支 {latest}°｜設定範圍 {min}–{max}°": "Latest {latest}° | range {min}–{max}°",
  "今日暫時未有有效練習的箭，所以未有點樣達標的角度可以參考。": "No effective arrows today yet, so there are no on-target angles to compare with.",
  "記錄瞬間": "Captured moment",
  "角度取自放箭前最後一個滿弓畫面（{time}）。": "Last full-draw frame before release ({time}).",
  "角度取自放箭前最後一個滿弓畫面": "last full-draw frame before release",
  "只顯示有效練習": "Effective only",
  "顯示全部": "Show all",
  "點按箭孔即可查看該支箭的角度。": "Tap an arrow to view angles.",
  "超出範圍": "out of range",
  "這支算有效練習 ✓": "This one counts ✓",
  "這支不計入有效練習 ✗": "This one does not count ✗",
  "一年": "1 year",
  "今日": "Today",
  "修改": "Edit",
  "再試": "Try again",
  "刪除": "Delete",
  "取消": "Cancel",
  "右手": "Right",
  "右肘": "Right elbow",
  "右肩": "Right shoulder",
  "右膝": "Right knee",
  "右髖": "Right hip",
  "密碼": "Password",
  "左手": "Left",
  "左肘": "Left elbow",
  "左肩": "Left shoulder",
  "左膝": "Left knee",
  "左髖": "Left hip",
  "明日": "Tomorrow",
  "歷史": "History",
  "登入": "Sign in",
  "登出": "Sign out",
  "確定": "Confirm",
  "自動": "Auto",
  "設定": "Settings",
  "註冊": "Register",
  "7 日": "7 days",
  "右手腕": "Right wrist",
  "右腳踝": "Right ankle",
  "左手腕": "Left wrist",
  "左腳踝": "Left ankle",
  "成功率": "Success rate",
  "拉弦手": "Draw hand",
  "用戶名": "Username",
  "肩關節": "Shoulder",
  "錄影中": "Recording",
  "靈敏度": "Sensitivity",
  "30 日": "30 days",
  "90 日": "90 days",
  "介面語言": "Interface language",
  "你的帳號": "Your account",
  "偵測信心": "Detection confidence",
  "儲存設定": "Save settings",
  "其他位置": "Elsewhere",
  "即時畫面": "Live",
  "右肘關節": "Right elbow",
  "右膝關節": "Right knee",
  "啟動中…": "Starting…",
  "左肘關節": "Left elbow",
  "左膝關節": "Left knee",
  "延遲回顧": "Delay",
  "延遲秒數": "Delay (seconds)",
  "建立帳號": "Create account",
  "手動輸入": "Manual entry",
  "有效練習": "Effective",
  "未知錯誤": "unknown error",
  "歷史紀錄": "History",
  "準備中…": "Preparing…",
  "看不到手": "Hand not visible",
  "載入中…": "Loading…",
  "返回今日": "Back to today",
  "逐日箭數": "Arrows per day",
  "重新載入": "Reload",
  "開啟鏡頭": "Start camera",
  "關節角度": "Joint angle",
  "關閉鏡頭": "Stop camera",
  "上限（°）": "Max (°)",
  "下限（°）": "Min (°)",
  "今日每支箭": "Today's arrows",
  "右手腕關節": "Right wrist",
  "右腳踝關節": "Right ankle",
  "尚未有紀錄": "No records yet",
  "左手腕關節": "Left wrist",
  "左腳踝關節": "Left ankle",
  "撤銷上一支": "Undo last arrow",
  "支有效練習": "effective arrows",
  "歡迎回來。": "Welcome back.",
  "每日練習量": "Daily volume",
  "等待開弓…": "Waiting for draw…",
  "請選擇角度": "Choose an angle",
  "跳去某一日": "Jump to a date",
  "再次輸入密碼": "Re-enter password",
  "刪除這支箭？": "Delete this arrow?",
  "右肩（軀幹）": "Right shoulder (trunk)",
  "右髖（軀幹）": "Right hip (trunk)",
  "尚未選擇角度": "No angle selected",
  "左肩（軀幹）": "Left shoulder (trunk)",
  "左髖（軀幹）": "Left hip (trunk)",
  "有效練習記錄": "Effective practice log",
  "有效練習紀錄": "Eff. practice log",
  "查看歷史紀錄": "View history",
  "自動數箭已關": "Auto counting off",
  "自動數箭：開": "Auto counting: on",
  "自動數箭：關": "Auto counting: off",
  "角度顯示：開": "Angles: on",
  "角度顯示：關": "Angles: off",
  "量度哪一隻手": "Which hand to measure",
  "鏡頭自動偵測": "Camera detection",
  "鏡頭自動量度": "Measured by camera",
  "例如：ming": "e.g. ming",
  "在下巴（滿弓）": "At chin (anchored)",
  "已刪除該支箭。": "Arrow deleted.",
  "已記錄一支 ✓": "Arrow recorded ✓",
  "手（肘／手腕）": "Arm (elbow / wrist)",
  "找不到這個頁面": "Page not found",
  "撤銷上一支箭？": "Undo the last arrow?",
  "自動數箭靈敏度": "Auto counting sensitivity",
  "這天沒有紀錄。": "No records for this day.",
  "刪除這個關節角度": "Remove this joint angle",
  "新增一個關節角度": "Add a joint angle",
  "最少 6 個字元": "At least 6 characters",
  "每支箭的關節角度": "Joint angles per arrow",
  "設定 range": "Set range",
  "關節 range": "Joint ranges",
  "{count} 支": "{count} arrows",
  "{name} 上限": "{name} maximum",
  "{name} 下限": "{name} minimum",
  "在頸後（放箭完成）": "Behind neck (released)",
  "尚未設定任何關節。": "No joints set up yet.",
  "正在載入今日紀錄…": "Loading today's log…",
  "此瀏覽器不支援鏡頭": "This browser does not support the camera",
  "無法載入歷史紀錄。": "Could not load the history.",
  "鏡頭畫面尚未準備好": "The camera image is not ready yet",
  "鏡頭計數，自動記錄": "Counting, hands free",
  "{rate} 成功率": "{rate} success",
  "下肢（髖／膝／腳踝）": "Lower body (hip / knee / ankle)",
  "已幫你接好鏡頭偵測。": "Camera angles have been assigned.",
  "拍攝中 · 不會上傳": "Camera on · Nothing is uploaded",
  "無法載入這天的紀錄。": "Could not load this day.",
  "請填寫用戶名與密碼。": "Please fill in your username and password.",
  "這段時間尚未有紀錄。": "No records in this period.",
  "{seconds} 秒": "{seconds} s",
  "今日 · {date}": "Today · {date}",
  "兩次輸入的密碼不一致。": "The two passwords do not match.",
  "共 {total} 支": "{total} total",
  "右肩關節（肩線–上臂）": "Right shoulder (shoulder line – upper arm)",
  "右肩關節（軀幹–上臂）": "Right shoulder (trunk – upper arm)",
  "右髖關節（軀幹–大腿）": "Right hip (trunk – thigh)",
  "左肩關節（肩線–上臂）": "Left shoulder (shoulder line – upper arm)",
  "左肩關節（軀幹–上臂）": "Left shoulder (trunk – upper arm)",
  "左髖關節（軀幹–大腿）": "Left hip (trunk – thigh)",
  "帳號已建立，開始練習。": "Account created — start practising.",
  "最少要有一個關節角度。": "At least one joint angle is required.",
  "程式發生未預期的錯誤。": "The page hit an unexpected error.",
  "鏡頭會自動量度這個角度": "The camera measures this angle automatically",
  "一鍵接駁（肩／肘／手腕）": "Auto-assign (shoulder / elbow / wrist)",
  "偵測到開弓，請保持穩定…": "Draw detected — hold steady…",
  "出了點問題，請再試一次。": "Something went wrong. Retry.",
  "右髖關節（骨盆線–大腿）": "Right hip (pelvis line – thigh)",
  "左髖關節（骨盆線–大腿）": "Left hip (pelvis line – thigh)",
  "滿弓穩定中 — 可以放箭": "Anchored — release when ready",
  "第 {index} 支箭": "Arrow {index}",
  "未設定，暫用 0–180°": "Not set — using 0–180°",
  "每個關節都要選擇一個角度。": "Please choose an angle for every joint.",
  "近 {days} 日總箭數": "Total arrows (last {days} days)",
  "今日每支箭（{count}）": "Today's arrows ({count})",
  "刪除第 {index} 支箭": "Delete arrow {index}",
  "延遲 {seconds} 秒": "Delayed {seconds}s",
  "由 {date} 開始有紀錄": "Records since {date}",
  "登入狀態已過期，請重新登入。": "Your session has expired — please sign in again.",
  "關節角度與可接受 range": "Joint angles and acceptable range",
  "最常 out of range": "Most frequent out of range",
  "無法載入紀錄，可能是網絡問題。": "Could not load the log — possibly a network problem.",
  "，也就是鏡頭剛剛自動記錄的那支": ", the one the camera just recorded",
  "延遲回顧 {seconds} 秒": "Delayed review · {seconds}s",
  "網址可能有誤，或該頁面已被移除。": "Check the URL or return to Today.",
  "練習鏡頭 · Delay Cam": "Practice camera · Delay Cam",
  "「{name}」的角度必須是數字。": "“{name}” needs a numeric angle.",
  "「{name}」的下限必須小於上限。": "“{name}” minimum must be smaller than its maximum.",
  "第 {index} 支 · fail": "Arrow {index} · fail",
  "第 {index} 支 · 有效練習": "Arrow {index} · effective",
  "開始錄影失敗，請關閉鏡頭後重新開啟。": "Could not start recording — turn the camera off and on again.",
  "（點按或指向箭孔即可查看該支箭的角度）": "(Tap or hover an arrow hole to see that arrow's angles)",
  "錄影期間發生錯誤，請關閉鏡頭後重新開啟。": "A recording error occurred — turn the camera off and on again.",
  "正在載入偵測模型…（首次約需下載 6MB）": "Loading the detection model… (about 6 MB on first run)",
  "開啟鏡頭即可自動判斷每一支箭是否有效練習。": "Turn the camera on and every arrow is judged automatically.",
  "今日尚未記錄任何箭。開啟鏡頭後便會自動計數。": "No arrows today. Start the camera to count.",
  "已儲存，之後紀錄的箭會使用新的 range。": "Saved. Arrows recorded from now on use the new range.",
  "「{angle}」重複了，同一個角度只能選一次。": "Select “{angle}” only once.",
  "近 {days} 日沒有關節角度出界，繼續保持。": "No joint angles out of range in the last {days} days. Keep it up.",
  "開啟鏡頭後，每射完一支箭會即時重播，並自動記錄。": "Once the camera is on, every arrow is replayed instantly and recorded automatically.",
  "關節數目多於可接駁的角度，請在「設定」自行選擇。": "More joints than available angles — please choose them in Settings.",
  "隱藏畫面上的骨架與角度數字（偵測與計數仍會運作）": "Hide the skeleton and angle numbers on screen (detection and counting keep working)",
  "今日 {total} 支 · 成功率 {rate}": "Today {total} · {rate} success",
  "已計一支：有效練習 ✓（今日 {count} 支）": "Recorded: effective ✓ (today: {count})",
  "這個數字可以幫你看出哪個關節最需要調整或再加練習。": "This shows which joint needs the most adjustment or extra practice.",
  "刪除後，當天的總數與有效練習數會立即更新，無法復原。": "The day's totals update immediately and this cannot be undone.",
  "未取得鏡頭權限。請在瀏覽器允許使用鏡頭，然後重新開啟。": "Camera permission was not granted. Allow camera access in your browser, then turn the camera on again.",
  "即時畫面模式：可看到自己的骨架與角度；延遲錄影仍會繼續。": "Live view: see your own skeleton and angles; delayed recording continues in the background.",
  "所有紀錄都保存在伺服器，可直接選擇日期查看當天每一支箭。": "All records are kept on the server — pick a date to review that day arrow by arrow.",
  "未能清楚看到你 — 請稍微後退，讓要量度的關節全部入鏡。": "Cannot see you clearly — step back a little so every measured joint is in frame.",
  "無法讀取鏡頭（可能被其他程式使用）。請關閉該程式後再試。": "Cannot read the camera (another app may be using it). Close that app and try again.",
  "金色 = 有效練習，紅色 = fail（同一天疊加計算）": "Gold = effective, red = fail (stacked per day)",
  "鏡頭看不到的關節（例如半身取景看不到髖關節）不會計入判斷。": "Joints the camera cannot see (for example hips in a waist-up shot) are not part of the judgement.",
  "此瀏覽器無法錄影，延遲回顧不可用（鏡頭偵測與計數仍會運作）。": "This browser cannot record video, so delayed review is unavailable (detection and counting still work).",
  "找不到可用的鏡頭。請檢查鏡頭是否已連接，或是否被其他程式佔用。": "No available camera found. Check that it is connected and not in use by another app.",
  "已計一支：fail（{joints} out of range）": "Recorded: fail ({joints} out of range)",
  "有效練習 {success} 支 · fail {fail} 支": "{success} effective · {fail} fail",
  "這支不計入有效練習。延遲鏡頭已保留剛才那支箭的片段，可以慢慢查看。": "This arrow does not count as effective practice. The delayed camera kept that arrow's clip so you can review it.",
  "頸角度 {angle}° · 下巴距離 {distance} 肩寬": "Neck angle {angle}° · Chin distance {distance} shoulder widths",
  "無法載入你的關節設定。為免清除原有設定，暫時不能修改，請先重試一次。": "Could not load your joint settings. Editing is disabled so your existing settings are not overwritten — please try again.",
  "尚未選擇要量度的關節角度 — 請到「設定」選擇（例如左肩關節、左肘關節）。": "No joint angles selected yet — choose them in Settings (for example left shoulder, left elbow).",
  "本月 {month}：{success} 支有效 · 共 {total} 支": "This month ({month}): {success} effective · {total} total",
  "自動數箭需要每個關節都選定一個鏡頭角度（未選定的關節，鏡頭沒有數值可判斷）。": "Auto counting needs one camera angle per joint (joints without one have no value to judge).",
  "鏡頭放在側面並與你成一直線，能拍到整個上半身與拉弓的手臂，擺好後便無需再調整。": "Place the camera to your side, in line with you, framing the upper body and drawing arm — then leave it alone.",
  "共 {total} 支 · 有效 {success} · fail {fail}": "{total} total · {success} effective · {fail} fail",
  "判斷準則：拉弦手停在下巴＝滿弓（需穩定 0.8 秒）；掠過頸線移至頸後＝完成一支箭。": "Rule: the draw hand at the chin means anchored (hold for 0.8 s); crossing the neck line to behind the neck completes an arrow.",
  "角度以度數（°）為單位。一支箭的全部關節角度都落在你設定的 range 內，才當作有效練習。": "Angles are in degrees (°). An arrow counts as effective practice only when all of its joint angles sit inside your range.",
  "偵測到放箭，但角度不清楚（可能有關節被遮住），因此沒有記錄這支。請稍微後退，讓要量度的關節全部入鏡。": "A release was detected but the angles were unclear (a joint may be hidden), so this arrow was not recorded. Step back a little so every measured joint is in frame.",
  "會刪除今日第 {index} 支箭（{result}）{auto}，數字會立即更新，刪除後無法復原。": "This deletes arrow {index} of today ({result}){auto}. Counts update immediately and it cannot be undone.",
  "你的關節設定與每一支箭的紀錄只存在於你的帳號，其他人登入自己的帳號看不到。明天或換一部電腦登入，同樣查看得到。": "Your joint settings and every arrow live in your account only; others cannot see them. They are still here tomorrow or on another computer.",
  "部分關節仍使用預設 0–180°。請填寫標準值（例如肩 170–180、肘 90–110、腕 165–180），判斷才準確。": "Some joints still use the default 0–180°. Fill in standard values (for example shoulder 170–180, elbow 90–110, wrist 165–180) for accurate judgement.",
  "用戶名 2–20 個字元（中英文、數字、底線），密碼最少 6 個字元。紀錄只屬於你自己的帳號，明天或換一部裝置登入都查看得到。": "Username 2–20 characters (letters, numbers, underscore); password at least 6 characters. Records belong to your account only and are still here tomorrow or on another device.",
  "最多 12 個關節角度。改動只影響之後記錄的箭；先前的紀錄會保留當時使用的 range。鏡頭看不到的關節不會計入判斷，所以不怕鏡頭一時被遮住。": "Up to 12 joint angles. Changes only affect arrows recorded afterwards; earlier records keep the range used at the time. Joints the camera cannot see are not judged, so a temporarily hidden joint is fine.",
  "尚未設定關節角度 range。目前使用預設 0–180°，幾乎所有角度都會當作成功 — 請到設定頁填寫你自己（或教練）訂定的上下限，自動判斷才有意義。": "No joint angle range set yet. The default 0–180° treats almost every angle as a success — set your own (or your coach's) limits in Settings so the judgement is meaningful.",
  "填寫你認為的重點關節點：一支箭的全部關節角度都落在 range 內，才當作有效練習；有任何一個 out of range 就當作 fail，不計入有效練習。": "Choose the joints that matter to you. An arrow only counts as effective practice when all of its joint angles fall inside the range; any angle out of range means fail and it does not count.",
  "無法啟動鏡頭偵測：{message}。模型與 WASM 已隨網站一併載入，若載入失敗請重新整理頁面；離線或內地網絡也可使用。": "Could not start camera detection: {message}. The model and WASM are bundled with the site; if loading failed, reload the page. It also works offline and on mainland networks.",
  "影像只在你裝置上計算與錄影，不會上傳。判斷規則：滿弓姿勢需穩定 0.8 秒以上才當作一支箭；量得到的關節角度全部落在你設定的 range 內＝有效練習。如誤計，可在右側「撤銷上一支」。": "Video is processed and recorded only on your device and is never uploaded. Rule: a full-draw pose must hold for at least 0.8 s to count as an arrow; all measured joint angles inside your range means effective practice. Use Undo on the right if something was counted by mistake.",
  "控制與設定": "Controls",
  "偵測詳情": "Detection",
  "修改關節與 range": "Edit joints & ranges",
  "{count} 個關節": "{count} joints",
  "延遲 {seconds} 秒 · {mode}": "{seconds} s delay · {mode}",
  "支有效練習 · 今日共 {total} 支": "effective · {total} today",
  "影像只在你裝置上處理，不會上傳。滿弓穩定 0.8 秒才當一支箭；量到的關節角度全部在 range 內＝有效練習。":
    "Video is processed on your device and never uploaded. A full draw must hold for 0.8 s to count as an arrow; all measured joint angles inside your range = effective practice.",
  "尚未設定關節角度 range，現用預設 0–180°。填好標準值，判斷才有意義。":
    "No joint range set yet — using the default 0–180°. Enter your own standards so the count means something.",
  "尚未設定關節 range（現用 0–180°），判斷未準確。":
    "No joint range set (using 0–180°) — the count is not accurate yet.",
  "鏡頭放在側面並與你成一直線，能拍到整個上半身與拉弓的手臂。":
    "Place the camera to your side, in line with you, so it sees your upper body and drawing arm.",

  "低（要穩定 1.2 秒，最穩陣）": "Low (hold 1.2 s — strictest)",
  "中（標準：穩定 0.8 秒）": "Normal (hold 0.8 s)",
  "高（只要 0.45 秒，反應快但可能誤計）": "High (0.45 s — quick but may miscount)",
  "本機使用者": "Local users",
  "使用者": "Users",
  "使用中": "Active",
  "切換": "Switch",
  "改名": "Rename",
  "儲存": "Save",
  "新增": "Add",
  "新使用者名字": "New user name",
  "刪除使用者": "Delete user",
  "刪除「{name}」？": "Delete “{name}”?",
  "呢位使用者嘅所有關節設定同箭數紀錄會一併刪除，無法復原。":
    "This user's joint settings and arrow records will be deleted too. This cannot be undone.",
  "紀錄只存喺呢部裝置，唔會上傳，亦冇帳號。換機或清除瀏覽器資料之前，請先匯出備份。":
    "Records stay on this device only — no upload, no account. Export a backup before changing devices or clearing browser data.",
  "匯出備份": "Export backup",
  "匯入備份": "Import backup",
  "已匯出備份。": "Backup exported.",
  "已匯入 {count} 位使用者嘅紀錄。": "Imported records for {count} user(s).",
  "已新增使用者。": "User added.",
  "已改名。": "Renamed.",
  "已切換使用者。": "Switched user.",
  "已刪除使用者。": "User deleted.",

  "放大": "Bigger",
  "退出": "Exit",
  "填滿": "Fill",
  "完整": "Fit",
  "放大畫面": "Fill the screen",
  "退出放大": "Exit full screen",
  "填滿畫面": "Crop to fill",
  "顯示完整畫面": "Show the whole frame",
  "旋轉畫面": "Rotate view",
  "直向": "Portrait",
  "橫向": "Landscape",
  "切換直向／橫向": "Switch portrait / landscape",
  "正在切換鏡頭方向…": "Switching camera orientation…",
  "填滿（裁切）": "Fill (crop)",
  "返回控制與設定": "Back to controls",
  "切換至即時畫面": "Switch to live view",
  "切換至延遲回顧": "Switch to delayed view",

  "已匯入 {count} 位使用者的紀錄。": "Imported {count} user(s).",
  "紀錄僅儲存於本機，不會上傳。換機或清除瀏覽器資料前，請先匯出備份。":
    "Local only; no upload. Export before changing devices or clearing browser data.",
  "此使用者的所有關節設定及箭數紀錄將一併刪除，無法復原。":
    "All settings and arrows will be deleted. This cannot be undone.",
  "今日尚無有效練習箭的角度紀錄。": "No effective arrows today.",
  "未設定": "Not set",
  "未達標": "Fail",
  "無法載入紀錄，請重試。": "Cannot load records. Retry.",
  "已計一支：{joints} 超出範圍。": "Recorded: {joints} out of range.",
  "請先在「設定」選擇關節角度，未記錄此箭。":
    "Choose angles in Settings. Arrow not recorded.",
  "已設定鏡頭量度角度。": "Angles set.",
  "尚未設定關節範圍，暫用 0–180°。": "Set your ranges. Defaults are 0–180°.",
  "刪除今日第 {index} 支箭（{result}）後無法復原。":
    "Arrow {index} ({result}) will be deleted permanently.",
  "關節範圍": "Joint ranges",
  "請設定各關節的角度上下限。": "Set each joint's angle range.",
  "修改關節與範圍": "Edit joints & ranges",
  "已儲存，之後記錄的箭將使用新範圍。": "Saved. New arrows use these ranges.",
  "每個關節均須選擇一個角度。": "Select one angle per joint.",
  "無法載入關節設定，暫停修改以保留原有設定。請重試。":
    "Cannot load settings. Editing disabled to protect saved ranges. Retry.",
  "關節角度與可接受範圍": "Joints & ranges",
  "全部已設定的關節角度均在範圍內，才計入有效練習；任何一個超出範圍即為未達標。":
    "All selected angles in range: effective. Any out of range: fail.",
  "最多 12 個關節角度。變更只影響新紀錄，既有紀錄保留原有範圍。":
    "Up to 12 joints. New ranges apply to future arrows.",
  "共 {total} 支 · 有效 {success} · 未達標 {fail}": "{total} total · {success} effective · {fail} fail",
  "選擇日期": "Select date",
  "金色：有效練習；紅色：未達標。": "Gold: effective; red: fail.",
  "最常超出範圍": "Out-of-range joints",
  "近 {days} 日沒有關節角度超出範圍。": "No out-of-range joints ({days} days).",

  "開始錄影": "Start recording",
  "停止錄影": "Stop recording",
  "錄影中 {time}": "Recording {time}",
  "正在完成錄影…": "Finishing recording…",
  "下載影片": "Download video",
  "清除影片": "Clear video",
  "錄影": "Recording",
  "影片": "Video",
  "{size} MB": "{size} MB",
  "錄製即時鏡頭，不含聲音或骨架。每段最多 5 分鐘；離開前請下載。":
    "Live video only. No audio or overlays. Max 5 min. Download before closing.",
  "此瀏覽器不支援錄影。": "Recording not supported.",
  "鏡頭未準備好，請先開啟鏡頭。": "Start the camera first.",
  "錄影失敗，請重試。": "Recording failed. Retry.",
  "已達錄影上限，請下載影片。": "Limit reached. Download video.",
  "請先下載或清除上一段影片。": "Download or clear the previous video.",
  "影片下載失敗，請重試。": "Download failed. Retry.",
  "鏡頭偵測中": "Camera detection on",
  "練習鏡頭": "Practice camera",
  "請將上半身及拉弦手完整入鏡。": "Keep upper body and draw hand in frame.",
  "關節未入鏡，請調整鏡頭。": "Keep selected joints in frame.",
  "角度不清楚，未記錄此箭。": "Angles unclear. Arrow not recorded.",
  "請先選擇關節角度。": "Select joint angles first.",
  "下巴滿弓，頸後放箭。": "Anchor at the chin; release behind the neck.",
  "量度手側": "Measured side",
  "有效角度範圍": "Effective angle range",
  "錄影（本機）": "Recording (local)",

  "即時": "Live",
  "延遲": "Delay",
  "正在載入偵測模型…": "Loading pose detector…",
  "所有設定關節均符合範圍，才計為有效箭。":
    "Effective: all selected angles in range.",
  "影像不會上傳。": "Video stays on this device.",
  "較穩定": "More stable",
  "已記錄一支": "Arrow recorded",
  "保持滿弓穩定…": "Hold steady at full draw…",
  "滿弓穩定，可放箭": "Ready to release",
  "設定肩／肘／腕": "Set shoulder / elbow / wrist",
  "水平位置 {distance} 肩寬": "Horizontal: {distance} shoulder widths",
  "第 {index} 支 · 未達標": "Arrow {index} · fail",
  "請允許瀏覽器使用鏡頭，再試一次。": "Allow camera access, then retry.",
  "找不到鏡頭，請檢查連接。": "No camera found. Check connection.",
  "鏡頭可能被其他程式使用，請關閉後重試。":
    "Camera in use. Close other apps and retry.",
  "無法啟動鏡頭：{message}。請檢查網絡後重試。":
    "Camera error: {message}. Check connection and retry.",
  "低（穩定 1.2 秒）": "Low (hold 1.2s)",
  "中（穩定 0.8 秒）": "Medium (hold 0.8s)",
  "高（0.45 秒，可能誤計）": "High (0.45s; may overcount)",
  "此檔案不是 Artemis 備份。": "This file is not an Artemis backup.",
  "備份中沒有使用者紀錄。": "The backup contains no user records.",

  "關節位置圖（{count} 種角度）": "Joint location guide ({count} angles)",
  "關節位置圖：{angle}": "Joint location: {angle}",
  "角度位置選項": "Angle location choices",
  "選擇下方角度，查看位置及參考線。肩部及髖部各有兩種角度。":
    "Choose an angle below to see its lines. Shoulders and hips each have two reference angles.",
  "面向你：圖右為身體左側。金色線段標示所選角度。":
    "Front view: body left is on the picture’s right. Gold lines show the selected angle.",
  "示意圖不代表建議姿勢或角度範圍。": "Illustration only; no suggested posture or range.",
  "身體右側": "Body right",
  "身體左側": "Body left",
  "左食指": "Left index finger",
  "右食指": "Right index finger",
  "左腳掌前端": "Left forefoot",
  "右腳掌前端": "Right forefoot",
  "查看位置": "View location",
  "查看 {angle} 的位置": "View location: {angle}",

  "關於": "About",
  "關於 Artemis: RealHit": "About Artemis: RealHit",
  "頁面章節": "Page sections",
  "產品": "Product",
  "開發者": "Developer",
  "學會": "Society",
  "令每一支箭，都算數。令每一位運動員的努力，都不白費。":
    "So that every athlete's effort is not wasted.",
  "開始練習": "Start practising",
  "查看功能": "See the features",
  "射完一支箭，三個答案。": "One arrow, three answers.",
  "由開鏡頭到記錄，全程免手動；影像只在你的裝置上處理。":
    "From camera to record without touching a button; video is processed on your device only.",
  "即時鏡頭回看": "Instant replay",
  "射完即看，延遲秒數可調，不必走過去按錄影。":
    "Watch each shot seconds later. Set the delay and never walk over to record.",
  "關節角度判定": "Joint-angle check",
  "16 個可選關節角度，自訂可接受範圍；全部在範圍內才算有效。":
    "16 selectable joint angles with ranges you set; all in range means effective.",
  "有效箭數記錄": "Effective-arrow log",
  "每日與每月自動累計，歷史可逐支查看角度。":
    "Daily and monthly totals, with every arrow's angles kept in history.",
  "開始前": "Before you start",
  "手機或平板": "Phone or tablet",
  "用瀏覽器開啟，毋須安裝或註冊。": "Open it in a browser — no install, no sign-up.",
  "腳架": "Tripod",
  "放在側面並與你成一直線，拍到上半身與拉弦手。":
    "Place it to your side, in line with you, framing your upper body and draw hand.",
  "避免背面干擾": "Clear background",
  "背景保持簡單，讓關節位置容易辨認。":
    "Keep the background simple so joint positions are easy to read.",
  "校內展示：以即時回看講解每一支箭的動作。":
    "At a school showcase, explaining each shot with instant replay.",
  "靶場實景：平板架在腳架上，即時回看每一箭。": "On the range: a tablet on a tripod, replaying every shot.",
  "AI 編程創科學會成員合照。": "AI Coding Makers Lab members.",
  "由射箭隊走到編程。": "From the shooting line to the code.",
  "王芊茹 Cherry Wang": "Cherry Wang",
  "AI Coding Makers LAB 主席": "Chair, AI Coding Makers LAB",
  "學校射箭隊隊長": "School archery team captain",
  "香港青少年射箭集訓隊成員": "Hong Kong youth archery squad member",
  "射箭的實際動作與體感並不一致。以為練習多就夠，後來發現箭數多，不等於練對了動作。":
    "What a shot feels like and what my body actually does are two different things. I thought more arrows meant progress, until I saw that volume does not mean practising the right movement.",
  "由構思、設計到實作由我完成。即時回看沿用前屆幹事留下的雛形，再按實際練習需要重做與擴充。":
    "I took it from idea and design to a working build. Instant replay began as a prototype left by the previous committee; I rebuilt and extended it around real practice needs.",
  "AI 編程創科學會": "AI Coding Makers Lab",
  "HKMA K S Lo College 香港管理專業協會羅桂祥中學": "HKMA K S Lo College",
  "以生成式 AI 為協同工具，降低編程的技術門檻，引導學生由科技的用家變成創造者。":
    "Generative AI as a co-working tool, lowering the barrier to coding and turning students from users of technology into makers.",
  "成立": "Founded",
  "項目": "Project",
  "聯絡": "Contact",
  "在室內靶場練習的一箭。": "A shot at the indoor range.",
  "準備好，就射第一箭。": "Ready when you are.",
  "開鏡頭、選角度、填範圍，其餘交給畫面。":
    "Start the camera, pick your angles, set the ranges — the screen does the rest.",

};

let current: Lang = "zh";
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

export function isLang(value: unknown): value is Lang {
  return value === "zh" || value === "zh-Hans" || value === "en";
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  listeners.forEach(listener => listener());
}

export function subscribeLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 翻譯一段文案：中文直接回原文，英文查表。
 * `{name}` 形式的佔位符以 vars 代入。
 */
export function tr(text: string, vars?: Record<string, string | number>): string {
  const template =
    current === "en" ? EN[text] ?? text : current === "zh-Hans" ? toSimplified(text) : text;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

/** 瀏覽器文件語言代碼（供 <html lang> 與螢幕閱讀器）。 */
export function htmlLang(lang: Lang = current): string {
  return lang === "en" ? "en" : lang === "zh-Hans" ? "zh-Hans" : "zh-Hant";
}

/** 分頁標題：跟隨目前介面語言。 */
export function appTitle(lang: Lang = current): string {
  if (lang === "en") return "Artemis: RealHit · Effective practice log";
  const text = "Artemis: RealHit · 有效練習記錄";
  return lang === "zh-Hans" ? toSimplified(text) : text;
}

/** 對照表內容（測試用：確認每個 tr() 都有英文）。 */
export function dictionary(): Record<string, string> {
  return EN;
}
