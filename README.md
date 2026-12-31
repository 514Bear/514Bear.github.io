# 514Bear.github.io
腎思熟濾：https://bearwu.pages.dev/

- 在根目錄加了新網頁，或改了 `questions.txt`、`links.txt`、`tools.txt`：執行 `python3 sitemap.py`，會更新 `sitemap.xml` 和首頁給 Google 看的文章清單。
- `green/`（腎臟與永續）由 `green/update.py` 更新，`green/sitemap.xml` 會一起產生。
- `green/stories/` 是「一週一籠」的故事文字，一篇一個檔；改好後執行 `python3 green/stories.py green/index.html 日期` 重做網頁。分享縮圖放在 `og/`。每週五由排程用 `green/release.py` 放一篇，還沒上線的稿子不放在這個 repo。
- `index.html` 裡的 `google-site-verification` 是 Google Search Console 的驗證碼，不要刪。
- `backup/` 是舊版備份，`_headers` 設定了不讓 Google 收錄。
