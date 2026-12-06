# 免費玩家資料 API

此 Worker 是網站玩家資料查詢與帳號同步的 API 閘道，使用 Cloudflare Workers Free 一般執行環境。

## Runtime

- Cloudflare Workers Free。
- 不使用 Cloudflare Containers。
- 不使用 Durable Objects。
- 玩家資料由第三方公開 API 提供，不在 Worker 內執行自架遊戲 API。
- 帳號資料使用 Cloudflare D1 Free 額度。

## Public routes

- `GET /health`
- `GET /api/{region}/user/{uid}/profile`
- `GET /api/{region}/user/{uid}/music-results`
- `GET /api/auto/user/{uid}/profile`
- `GET /api/account/data`（需要 Google OAuth Bearer Token；支援 GET 與 PUT）

支援區服：`jp`、`tw`、`en`、`kr`、`cn`。

## Player data sources

- 五個區服（jp、tw、en、kr、cn）共用同一個 Haruki 公開 Suite API：`https://suite-api.haruki.seiunx.com/public/{region}/suite/{uid}?key=...`。
- 區服差異只由路徑中的 region 決定；不再為台服切換 HiSekai，也不因區服改用不同資料卡 API。
- 玩家歌曲成績也透過同一個 Haruki Suite API 主機查詢，只請求 `userMusicResults`、舊版 `userMusics` 與 `upload_time` 欄位。
- 可選的 Haruki 或 Exmeaning Token 僅能放在 Worker Secrets，作為公開 Suite API 失敗時的備援。

第三方 API 不受本專案控制，可能變更、限流或暫時中斷。Worker 不得偽造玩家資料。

## Free-tier requirements

不得將此 Worker 升級到 Workers Paid，不得新增 Containers 或 Durable Objects，不得要求付費主機或付費資料庫。D1 必須維持 Workers Free 額度。

Workers Free 與 D1 Free 都有使用額度。超額時功能可能暫時停止，額度重置後恢復；不得自動產生費用。帳號同步失敗時，前端應保留本機資料並清楚顯示同步失敗。

## Deployment

GitHub Actions workflow：`.github/workflows/deploy-player-api.yml`

需要在 GitHub Repository Secrets 設定：

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

這兩項只用於部署授權，不代表需要付費方案。不得把密鑰提交至 GitHub、寫入前端或貼到對話中。

部署會先執行 Worker 語法檢查與測試，再套用 D1 migration、部署 Worker，最後檢查健康狀態與上游端點。健康檢查成功不代表五服都能查到有效玩家資料，必須分別驗證真實公開資料。
