# 玩家資料來源與免費架構稽核

## 目前實作

- 網站前端部署於 GitHub Pages。
- 玩家資料請求經由 `https://pjsekai-player-api.a0983439343.workers.dev`。
- 歌曲成績同步使用 Worker 的 `/api/{region}/user/{uid}/music-results` 路由，讀取 Haruki Suite 公開欄位 `userMusicResults`。
- Worker 使用 Cloudflare Workers Free 一般執行環境，不需要 Containers 或 Durable Objects。
- 台服優先使用 HiSekai 公開玩家資料端點，並以 Haruki 公開 Suite API 作為備援。
- 日服、國際服、韓服、簡中服使用 Haruki 公開 Suite API。
- 自動判斷伺服器會檢查五服；若多服同時找到相同 UID 或任一區服無法判斷，會回報不確定，不會猜測。
- 玩家資料查詢不要求訪客提供遊戲密碼。
- 歌曲成績同步只讀取使用者已上傳到 Haruki 並允許 Suite 公開 API 存取的資料；使用者必須先在 Haruki 上傳遊戲資料並開啟公開 API。
- `userMusicResults` 表示每首歌曲各難度的最佳成績，不代表每一次 Live 的逐次歷史紀錄。網站只合併 Clear、FC、AP 與最高分，不會偽造逐場紀錄。
- 歌曲頁可手動新增單次遊玩紀錄，保存伺服器、歌曲、難度、譜面等級、結果與時間；遊戲工具中的「遊玩紀錄」可新增、查看、編輯、刪除及篩選紀錄。資料沿用 `pjskSongPlayHistoryV1`，登入 Google 後可透過既有帳號同步。這不是遊戲自動回傳資料，因公開上游沒有逐場 Live 歷史欄位。

## 帳號同步

- 帳號同步 API 使用 Cloudflare D1。
- D1 可在 Workers Free 方案使用，但受每日讀寫額度與儲存額度限制。
- Google OAuth 用戶端 ID 是公開識別設定；任何私密憑證仍不得寫入前端或提交到 GitHub。
- 免費額度用盡時，同步功能可能暫時不可用；不得自動切換到付費服務。

## 社群資料

- 公開動態、留言、按讚與檢舉儲存在 D1 Free。
- 發文、留言與檢舉需要 Google OAuth；瀏覽與搜尋不需要登入。
- 社群只儲存使用者自行設定的顯示暱稱與貼文內容，不儲存或公開 Google 電子郵件。
- 發文、留言與檢舉有頻率限制；五個不同帳號檢舉後內容會自動隱藏。

## 零付費架構限制

正式環境不得依賴 Workers Paid、Containers、Durable Objects、付費主機、付費 API 或付費資料庫。GitHub Actions 的部署 Secrets 僅用於授權部署，不是付費服務。

## 尚需真實環境確認的項目

- 五服上游的實際可用性會隨第三方服務變動，必須分區服監測。
- 測試 UID 回傳 403、404 或 429 時，不代表程式一定故障；應依狀態區分非公開資料、查無玩家與速率限制。
- 只有取得有效公開玩家資料並驗證回應欄位後，才可將該區服標記為真實查詢通過。
- D1 雲端同步必須以實際 Google 登入與資料讀寫測試驗證；單元測試不能代替正式環境驗證。
