/* 翻頁紀念冊 — 用 StPageFlip (HTML 模式) + 圖片惰性載入 */
(function () {
  'use strict';

  var M = window.MANIFEST;
  var boot = document.getElementById('boot');
  if (!M || !M.files || !M.files.length) {
    boot.textContent = '找不到頁面資料（assets/manifest.js）。請先執行 build/extract.sh。';
    return;
  }

  var bookEl = document.getElementById('book');
  var stageEl = document.getElementById('stage');
  var wrapEl = document.getElementById('book-wrap');
  var lastIndex = M.files.length - 1;
  var imgs = [];   // 與頁面同序的 <img> 陣列

  var SINGLE_RATIO = (M.pageW || 2087) / (M.pageH || 2963);   // 單頁寬高比 ≈ 0.704
  var PORTRAIT_MAX_W = 800;     // 可用寬度 < 此值 → 單頁；需與下方 minWidth*2 一致
  var pfMinWidth = PORTRAIT_MAX_W / 2;   // = 400，StPageFlip 在 blockWidth < minWidth*2 時轉單頁

  // 依視窗大小，把 #book-wrap 設成「剛好放得下、且保持正確比例」的尺寸；回傳是否為單頁(portrait)
  function fitBook() {
    var availW = Math.max(120, stageEl.clientWidth - 36);    // 扣掉 #stage 的 padding(18*2)
    var availH = Math.max(120, stageEl.clientHeight - 36);
    var portrait = availW < PORTRAIT_MAX_W;
    var boxRatio = portrait ? SINGLE_RATIO : SINGLE_RATIO * 2;   // 跨頁是兩頁併排
    var w = availW, h = w / boxRatio;
    if (h > availH) { h = availH; w = h * boxRatio; }
    wrapEl.style.width = Math.round(w) + 'px';
    wrapEl.style.height = Math.round(h) + 'px';
    return portrait;
  }

  // ---- 建立每一頁的 DOM（圖片先不給 src，翻到附近才載入）----
  M.files.forEach(function (src, i) {
    var page = document.createElement('div');
    page.className = 'page';
    // 注意：不把封面/封底設成 data-density="hard"。
    // showCover:true 已讓它們各自獨立一頁顯示；硬頁的剛性翻轉動畫會「跳一下」，
    // 維持 soft 翻頁（紙張彎曲）比較順、也比較像翻紀念冊。
    var img = document.createElement('img');
    img.className = 'page-img';
    img.alt = (i === 0 ? '封面' : i === lastIndex ? '封底' : '第 ' + i + ' 頁');
    img.dataset.src = src;
    img.decoding = 'async';
    img.addEventListener('load', function () { page.classList.add('is-loaded'); });
    page.appendChild(img);
    bookEl.appendChild(page);
    imgs.push(img);
  });

  function loadAround(idx, radius) {
    radius = radius == null ? 3 : radius;
    var lo = Math.max(0, idx - radius), hi = Math.min(lastIndex, idx + radius);
    var want = [0, lastIndex];                   // 封面、封底永遠載入
    for (var i = lo; i <= hi; i++) want.push(i);
    want.forEach(function (i) {
      var im = imgs[i];
      if (im && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute('data-src'); }
    });
  }

  // ---- 初始化 StPageFlip ----
  fitBook();   // 先把容器尺寸算好，StPageFlip 第一次量測就拿到正確值
  var pageFlip = new St.PageFlip(bookEl, {
    width: M.pageW || 1240,
    height: M.pageH || 1750,
    size: 'stretch',
    autoSize: false,             // 尺寸我們自己用 #book-wrap 控制
    minWidth: pfMinWidth, maxWidth: 6000,
    minHeight: 1, maxHeight: 8000,
    drawShadow: true,
    maxShadowOpacity: 0.5,
    flippingTime: 800,
    usePortrait: true,           // 視窗窄時自動單頁
    showCover: true,
    mobileScrollSupport: false,
    swipeDistance: 28,
    clickEventForward: true,
    useMouseEvents: true
  });

  pageFlip.loadFromHTML(bookEl.querySelectorAll('.page'));
  loadAround(0, 4);

  // ---- 工具列 / 狀態 ----
  var indicator = document.getElementById('indicator');
  var gotoInput = document.getElementById('goto');
  var btnPrev = document.getElementById('prev');
  var btnNext = document.getElementById('next');
  var btnFirst = document.getElementById('first');
  var btnLast = document.getElementById('last');

  function refresh() {
    var idx = pageFlip.getCurrentPageIndex();
    var total = pageFlip.getPageCount();
    var portrait = pageFlip.getOrientation && pageFlip.getOrientation() === 'portrait';
    var label;
    if (portrait || idx === 0 || idx === total - 1) label = (idx + 1) + ' / ' + total;
    else label = (idx + 1) + '–' + Math.min(idx + 2, total) + ' / ' + total;
    indicator.textContent = label;
    gotoInput.max = total;
    btnPrev.disabled = btnFirst.disabled = (idx <= 0);
    btnNext.disabled = btnLast.disabled = (idx >= total - 1);
  }

  pageFlip.on('flip', function (e) { loadAround(e.data, 3); refresh(); });
  pageFlip.on('changeOrientation', refresh);
  pageFlip.on('init', function () { refresh(); boot.classList.add('hide'); });
  // 保險：1.2 秒後一定把載入畫面收掉
  setTimeout(function () { boot.classList.add('hide'); refresh(); }, 1200);

  btnPrev.addEventListener('click', function () { pageFlip.flipPrev(); });
  btnNext.addEventListener('click', function () { pageFlip.flipNext(); });
  btnFirst.addEventListener('click', function () { loadAround(0, 4); pageFlip.flip(0); });
  btnLast.addEventListener('click', function () { loadAround(lastIndex, 4); pageFlip.flip(lastIndex); });

  document.getElementById('goto-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var n = parseInt(gotoInput.value, 10);
    if (!isNaN(n) && n >= 1 && n <= M.files.length) {
      loadAround(n - 1, 4);
      pageFlip.flip(n - 1);
    }
    gotoInput.blur();
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { pageFlip.flipPrev(); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { pageFlip.flipNext(); e.preventDefault(); }
    else if (e.key === 'Home') { loadAround(0, 4); pageFlip.flip(0); }
    else if (e.key === 'End') { loadAround(lastIndex, 4); pageFlip.flip(lastIndex); }
    else if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); }
  });

  function toggleFullscreen() {
    var el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
    }
  }
  document.getElementById('fullscreen').addEventListener('click', toggleFullscreen);

  var resizeTimer = null;
  function onResize() {
    fitBook();
    try { pageFlip.update(); } catch (e) {}
    refresh();
  }
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(onResize, 120);
  });
  window.addEventListener('orientationchange', function () { setTimeout(onResize, 200); });
  // 進出全螢幕後也重算
  document.addEventListener('fullscreenchange', function () { setTimeout(onResize, 60); });
  document.addEventListener('webkitfullscreenchange', function () { setTimeout(onResize, 60); });
  // 初次保險：版面穩定後再 fit 一次
  requestAnimationFrame(function () { fitBook(); try { pageFlip.update(); } catch (e) {} refresh(); });

  // 方便除錯
  window.__pageFlip = pageFlip;
})();
