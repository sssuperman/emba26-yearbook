#!/usr/bin/env bash
# 把跨頁 PDF 轉成單頁 JPEG，並重排成翻書順序（封面 → 內頁 → 封底）。
# 用法: build/extract.sh [PDF路徑] [DPI] [JPEG品質]
set -euo pipefail

PDF="${1:-$HOME/Downloads/清大畢業紀念冊-0512合併.pdf}"
DPI="${2:-250}"
QUALITY="${3:-85}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/pages"
TMP="$ROOT/tmp/extract"

[ -f "$PDF" ] || { echo "找不到 PDF: $PDF" >&2; exit 1; }
command -v pdftoppm >/dev/null || { echo "需要 poppler (pdftoppm)" >&2; exit 1; }
command -v magick   >/dev/null || { echo "需要 ImageMagick (magick)" >&2; exit 1; }

rm -rf "$OUT" "$TMP"
mkdir -p "$OUT" "$TMP"

NPAGES=$(pdfinfo "$PDF" | awk '/^Pages:/{print $2}')
echo "PDF 共 ${NPAGES} 頁（跨頁）, DPI=${DPI}, JPEG品質=${QUALITY}"

JPEG_OPTS=(-quality "$QUALITY" -interlace Plane -sampling-factor 4:2:0 -strip)
PW=0; PH=0

for k in $(seq 1 "$NPAGES"); do
  printf '[%d/%d] 轉檔中…\n' "$k" "$NPAGES"
  pdftoppm -png -r "$DPI" -f "$k" -l "$k" "$PDF" "$TMP/spread"
  SRC=$(ls "$TMP"/spread-*.png | head -1)
  W=$(magick identify -format '%w' "$SRC")
  H=$(magick identify -format '%h' "$SRC")
  HALF=$(( W / 2 ))
  magick "$SRC" -crop "${HALF}x${H}+0+0"        +repage "${JPEG_OPTS[@]}" "$TMP/L.jpg"
  magick "$SRC" -crop "${HALF}x${H}+${HALF}+0"  +repage "${JPEG_OPTS[@]}" "$TMP/R.jpg"
  rm -f "$SRC"
  PW=$HALF; PH=$H

  if [ "$k" -eq 1 ]; then
    # 第 1 頁 = [封底 | 封面] → 右半當第一頁（封面），左半留到最後（封底）
    cp "$TMP/R.jpg" "$OUT/$(printf '%03d' 1).jpg"
    cp "$TMP/L.jpg" "$TMP/backcover.jpg"
  else
    Lpos=$(( 2*k - 2 ))
    Rpos=$(( 2*k - 1 ))
    cp "$TMP/L.jpg" "$OUT/$(printf '%03d' "$Lpos").jpg"
    cp "$TMP/R.jpg" "$OUT/$(printf '%03d' "$Rpos").jpg"
  fi
done

LAST=$(( 2*NPAGES ))            # 封底放最後一張
cp "$TMP/backcover.jpg" "$OUT/$(printf '%03d' "$LAST").jpg"
rm -rf "$TMP"

# 產生給前端用的 manifest（JS 形式，免 fetch、file:// 也能用）
TOTAL=$(ls "$OUT"/*.jpg | wc -l | tr -d ' ')
{
  echo "// 自動產生 by build/extract.sh — 請勿手動編輯"
  echo "window.MANIFEST = {"
  echo "  title: '國立清華大學 EMBA 26 · 畢業紀念冊',"
  echo "  count: $TOTAL,"
  echo "  pageW: $PW,"
  echo "  pageH: $PH,"
  echo "  files: ["
  for f in "$OUT"/*.jpg; do echo "    'pages/$(basename "$f")',"; done
  echo "  ]"
  echo "};"
} > "$ROOT/assets/manifest.js"

echo "完成：$TOTAL 頁 → $OUT/  （單頁 ${PW}x${PH}px）"
du -sh "$OUT"
