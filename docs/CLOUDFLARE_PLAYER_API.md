# 免費玩家資料 API 架構

## 目前架構

正式網站使用既有的 Cloudflare Worker：

- Worker：一般 HTTP Worker，使用 Workers Free，不使用 Containers 或 Durable Objects。
- 玩家資料來源：台服優先使用 HiSekai 公開個人資料 API；其他區服使用 Haruki 公開 Suite API，台服也保留 Haruki 作為備援。
- 帳號同步：使用現有 D1 資料庫，D1 有 Workers Free 免費額度。
- 前端：GitHub Pages。

公開路由維持：

- `GET /health`
- `GET /api/{region}/user/{uid}/profile`
- `GET /api/auto/user/{uid}/profile`

支援區服代碼：`jp`、`tw`、`en`、`kr`、`cn`。

## 零付費規則

本專案不得要求使用者升級 Cloudflare Workers Paid，也不得依賴：

- Cloudflare Containers
- Durable Objects
- 付費 VPS 或常駐主機
- 付費資料庫、付費代理 API 或付費網域

部署工作流程使用 Cloudflare API Token 與 Account ID 作為 GitHub Actions Secrets。這些是部署權限，不代表需要付費方案。不得把 Token 寫入程式碼或提交至 GitHub。

D1 僅使用 Workers Free 額度。若免費額度用盡，帳號同步應暫時回報服務額度不足，不可自動升級或產生費用。

## 免費方案限制

免費不等於無限量。Cloudflare Workers Free 目前有每日請求量與單次 CPU 時間限制；D1 Free 亦有每日讀寫列數及總儲存量限制。超出免費額度時，相關服務可能暫時失敗，額度重置後才恢復。不可將付費升級當作自動解決方案。

玩家資料 API 另受第三方公開資料來源的可用性、更新頻率、速率限制與服務政策影響。五服路由存在，不代表五服上游在每個時間點都保證可用。不可用假資料或 HTTP 成功狀態冒充玩家資料查詢成功。

## 驗證標準

- Worker 健康檢查必須回報 `Cloudflare Workers Free`。
- 五服路由必須通過格式與路由測試。
- 每個區服的真實玩家資料測試必須獨立記錄結果；沒有有效公開 UID 或上游拒絕請求時，標記為無法驗證，不得標成成功。
- GitHub Pages 建置成功不代表玩家 API 或 D1 同步已成功。
