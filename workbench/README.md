# 台股盤中選股工作台

這裡是 [台股盤中選股工作台](https://timsam8888-lab.github.io/taiwan-stock-analysis/) 的網站原始碼。功能包含上市與上櫃掃描、歷史回推，以及日 K 線、成交量、5 日與 20 日均線。圖表十字線對齊所選 K 線的收盤價。

## 在電腦上預覽

安裝 Node.js 22 或更新版本。進入這個資料夾後，依序執行：

```sh
npm run build
npm run dev
```

在瀏覽器開啟 `http://localhost:5173`。掃描和圖表需要網路連到行情來源。

## 修改原始碼

- `page.html` 和 `history.html` 是掃描與歷史回推頁面。
- `chart.js` 控制技術分析圖和十字線。
- `backend.mjs`、`rules.mjs`、`historical.mjs` 負責行情和策略。
- `dist/server/index.js` 由建置指令產生。請修改對應的原始檔，再重新建置。

## 發布與協作

將前端修改合併到 GitHub 的 `main` 分支後，GitHub Actions 會重新建置並發布 GitHub Pages。要檢查靜態輸出，可在本資料夾執行 `node build-pages.mjs`，產物在 `dist/pages/`。

GitHub Pages 的行情服務網址設在 [pages.config.json](pages.config.json)。目前使用 Sites 提供行情。完成以下一次性連線後，頁面及選股後端都能透過同一個 GitHub 儲存庫發布。

### 將行情後端接入 GitHub 自動發布

在 Cloudflare 的 **Workers & Pages** 建立 Worker，選擇從 GitHub 匯入 `timsam8888-lab/taiwan-stock-analysis`。授權時可以只選這個儲存庫。使用以下設定：

| 設定 | 值 |
| --- | --- |
| Worker 名稱 | `taiwan-stock-workbench` |
| 正式分支 | `main` |
| 根目錄 | 儲存庫根目錄 |
| Build command | `npm --prefix workbench run build` |
| Deploy command | `npx wrangler deploy` |

部署成功後，把 [pages.config.json](pages.config.json) 的 `apiOrigin` 改成 Cloudflare 提供的 `https://…workers.dev` 網址（只填網域，不加路徑或結尾斜線）。合併到 `main` 後，GitHub Actions 會重新發布 Pages。之後，同一個 `main` 分支也會觸發 Cloudflare 部署 Worker。網站入口仍是 GitHub Pages。

公開儲存庫可以讓協作者或 AI 工具讀取。可從副本提交 Pull Request，或由擁有者授予特定帳戶寫入權限。

[Cloudflare 的 GitHub 連線說明](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
