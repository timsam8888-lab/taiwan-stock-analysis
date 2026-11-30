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

GitHub Pages 透過 [Sites](https://tw-scan-desk-1126.auburnmug4.chatgpt.site) 的行情 API 掃描股票、查行情和繪製圖表。若修改 `backend.mjs`、`rules.mjs` 或 `historical.mjs`，請將修改同步到 Sites 並發布，讓 Pages 用到新版 API。

公開儲存庫可以讓協作者或 AI 工具讀取。可從副本提交 Pull Request，或由擁有者授予特定帳戶寫入權限。
