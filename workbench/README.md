# 台股盤中選股工作台

這裡是 [台股盤中選股工作台](https://tw-scan-desk-1126.auburnmug4.chatgpt.site) 的網站原始碼。功能包含上市與上櫃掃描、歷史回推，以及日 K 線、成交量、5 日與 20 日均線。圖表十字線對齊所選 K 線的收盤價。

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

這份 GitHub 程式碼可以用來共同編輯和審查修改。要把 GitHub 的修改更新到正式網站，需先將變更同步到原本的 Sites 專案，再從 Sites 發布。
