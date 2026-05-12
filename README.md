# 清華 EMBA 26 · 線上翻頁畢業紀念冊

把 PDF 版畢業紀念冊變成可以線上翻書的網頁，使用 [StPageFlip](https://nodlik.github.io/StPageFlip/)。

## 結構

```
flipbook-emba/
├── index.html            # 翻頁瀏覽頁（純靜態，可直接開、可丟任何靜態主機）
├── assets/
│   ├── page-flip.browser.js   # StPageFlip 函式庫（vendored, v2.0.7）
│   ├── page-flip.css
│   ├── style.css
│   ├── app.js                 # 翻頁邏輯 + 圖片惰性載入
│   └── manifest.js            # 由 build/extract.sh 自動產生（頁數、單頁尺寸、檔名清單）
├── pages/                # 切好、重排好的單頁 JPEG：001.jpg … 102.jpg
├── build/extract.sh      # 從 PDF 產生 pages/ 與 manifest.js
└── tmp/                  # 暫存（gitignored）
```

## 重新產生頁面

來源 PDF 每一頁其實是「跨頁」（左頁 + 右頁），第 1 頁是「封底 ｜ 封面」。
`build/extract.sh` 會：把每張跨頁切成左/右兩半 → 重排成「封面 → 內頁 1..100 → 封底」共 102 頁 → 輸出 `pages/NNN.jpg`，並寫出 `assets/manifest.js`。

```bash
# 預設讀 ~/Downloads/清大畢業紀念冊-0512合併.pdf，DPI 250、JPEG 品質 85
bash build/extract.sh

# 自訂：build/extract.sh <PDF路徑> <DPI> <JPEG品質>
bash build/extract.sh ~/Downloads/foo.pdf 300 88
```

需求工具：`poppler`（`pdftoppm`、`pdfinfo`）、`imagemagick`（`magick`）。

## 本地預覽

```bash
cd flipbook-emba
python3 -m http.server 8080
# 開 http://localhost:8080
```

操作：點頁面邊角 / 拖曳翻頁、`←` `→` 翻頁、上方工具列可跳頁、`F` 或 ⛶ 全螢幕。

## 之後：GitHub Pages + 自訂 domain

1. `git init && git add . && git commit -m "init flipbook"`（`pages/` 要一起 commit，約 100–150MB）
2. 推到 GitHub，Settings → Pages → 來源選該 branch 根目錄。
3. 拿到 `https://<user>.github.io/<repo>/` 後，到 DNS 加 CNAME 指向，並在 repo 根目錄放 `CNAME` 檔（內容為自訂網域）。

> 注意：高畫質下整本約 100–150MB，網頁會「翻到附近才載入」對應頁面，但翻完整本流量仍不小。若要更省流量，重跑 `extract.sh` 時把 DPI 降到 150–180 即可。
