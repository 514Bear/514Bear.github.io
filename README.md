# 台股量化選股台

這個分支是獨立的網站，跟 main 的首頁無關，由 main 的 `.github/workflows/stock-update.yml` 每個交易日傍晚更新（融資券當晚再補）。

- `index.html`、`app.js`：網頁
- `data/`：算好的資料
- `pipeline/update.py`：抓新資料；`pipeline/build.py`：計算指標與回測
- `state/`：壓縮過的歷史原始檔，更新時只補新的交易日

每次更新都會覆蓋成單一提交，所以儲存庫不會一直變大。要改網頁或程式，直接在這個分支改檔案即可。
手動更新：GitHub → Actions →「更新台股選股台」→ Run workflow。
