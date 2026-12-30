/**
 * docs/manual/build_pdf.js
 * Generator Buku Panduan Pengguna Radar POA v1.0 (2026) — Two-Pass Chromium PDF.
 *
 * Arah desain: "Hydrographic Editorial Monograph"
 *  - Cover: Split vertikal (78mm Deep Admiralty #092234 | 3pt garis vertikal Maritime Brass #B4761F
 *    penuh y=0..297mm | 132mm Hydrographic Ice #F4F7F9 dengan foto personel PSDKP pre-baked flat RGB JPEG
 *    + 2 cuplikan UI Radar POA 2x Retina bertumpuk).
 *  - Interior: Tipografi Public Sans, asymmetric left-rail editorial grid, open-sided broadsheet
 *    booktabs tables, meridian left-hairline notes, right-edge chapter thumb-tab, footer vertical bar.
 *  - Pipeline 2-Pass: Pass 1 mengukur halaman eksak seluruh bab, subbab, tabel, dan gambar melalui
 *    marker anchor + pdftotext; Pass 2 merender Cover, Front Matter (Romawi kecil), Body (Arab) + Back Cover,
 *    lalu menggabungkan dengan pdfunite.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function resolvePlaywright() {
  const candidates = [
    '/usr/lib/node_modules/omniroute/node_modules/playwright',
    '/home/pinefeast/node_modules/playwright',
    '/tmp/patra-pw/node_modules/playwright',
    'playwright'
  ];
  for (const p of candidates) {
    try { return require(p); } catch (_) { }
  }
  throw new Error('Playwright tidak ditemukan. Pastikan playwright terpasang.');
}

const { chromium } = resolvePlaywright();

const ROOT_DIR = path.resolve(__dirname, '../..');
const MANUAL_DIR = __dirname;
const SHOTS_DIR = path.join(MANUAL_DIR, 'screenshots');
const OUT_PDF = path.join(MANUAL_DIR, 'Panduan_Pengguna_Radar_POA_v1.0_2026.pdf');

const { meta, roleRouting, sections } = require('./content/sections');

function resolveChromiumPath() {
  try {
    const def = chromium.executablePath();
    if (def && fs.existsSync(def)) return def;
  } catch (_) { }
  const cacheDir = path.join(process.env.HOME || '/home/pinefeast', '.cache', 'ms-playwright');
  if (fs.existsSync(cacheDir)) {
    const dirs = fs.readdirSync(cacheDir).filter((d) => /^chromium-\d+/.test(d)).sort().reverse();
    for (const d of dirs) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const cand = path.join(cacheDir, d, sub);
        if (fs.existsSync(cand)) return cand;
      }
    }
  }
  return undefined;
}

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toRoman(num) {
  if (!num || num < 1) return '??';
  const map = [
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let n = num;
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) { out += sym; n -= val; }
  }
  return out;
}

function extractPsdkpCrestDataUri() {
  const idx = fs.readFileSync(path.join(ROOT_DIR, 'html/Index.html'), 'utf8');
  const m = idx.match(/src="(data:image\/png;base64,[^"]+)"\s+alt="Logo Ditjen PSDKP"/);
  if (!m) throw new Error('Logo Ditjen PSDKP tidak ditemukan di html/Index.html');
  return m[1];
}

function extractAuthPhotoDataUri() {
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'html/AuthPhoto.html'), 'utf8');
  const m = raw.match(/src="(data:image\/jpeg;base64,[^"]+)"/);
  if (!m) throw new Error('Foto personel PSDKP tidak ditemukan di html/AuthPhoto.html');
  return m[1];
}

function imgDataUri(filename) {
  const fp = path.join(SHOTS_DIR, filename);
  if (!fs.existsSync(fp)) {
    throw new Error('Screenshot tidak ditemukan: ' + fp);
  }
  const b64 = fs.readFileSync(fp).toString('base64');
  return 'data:image/png;base64,' + b64;
}

/**
 * Pre-bake foto personel PSDKP ke canvas RGB solid #F4F7F9 dengan fade editorial
 * di sisi bawah dan kiri agar PDF benar-benar flat RGB JPEG (bebas soft-mask banding).
 */
async function prebakeCoverPhoto(browser, rawPhotoDataUri) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1120 } });
  try {
    const baked = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

      const W = 1200;
      const H = 1120;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Base Hydrographic Ice #F4F7F9
      ctx.fillStyle = '#F4F7F9';
      ctx.fillRect(0, 0, W, H);

      // Center-top cover crop preserving subject framing
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (W - dw) * 0.52;
      const dy = (H - dh) * 0.16;

      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.filter = 'saturate(0.76) contrast(1.03)';
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();

      // Cool hydrographic wash so typography & UI previews stay razor-sharp
      const wash = ctx.createLinearGradient(0, 0, 0, H);
      wash.addColorStop(0.0, 'rgba(244, 247, 249, 0.22)');
      wash.addColorStop(0.52, 'rgba(244, 247, 249, 0.58)');
      wash.addColorStop(0.84, 'rgba(244, 247, 249, 0.94)');
      wash.addColorStop(1.0, 'rgba(244, 247, 249, 1.0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, W, H);

      // Gentle left-edge fade next to the 3pt vertical brass meridian line
      const leftFade = ctx.createLinearGradient(0, 0, 160, 0);
      leftFade.addColorStop(0.0, 'rgba(244, 247, 249, 0.72)');
      leftFade.addColorStop(1.0, 'rgba(244, 247, 249, 0.0)');
      ctx.fillStyle = leftFade;
      ctx.fillRect(0, 0, 160, H);

      return canvas.toDataURL('image/jpeg', 0.92);
    }, rawPhotoDataUri);
    return baked;
  } finally {
    await page.close();
  }
}

/**
 * Ganti semua src="screenshots/..." dengan data URI PNG agar Chromium rendering 100% deterministik,
 * serta suntikkan anchor mikro untuk ekstraksi nomor halaman eksak via pdftotext (Pass 1).
 */
function prepareSections(rawSections) {
  const tocChapters = [];
  const tablesList = [];
  const figuresList = [];
  const missingImages = [];

  const processed = rawSections.map((sec) => {
    const chAnchor = `@@CH_${sec.num}@@`;
    const chEntry = {
      num: sec.num,
      id: sec.id,
      title: sec.tocTitle || sec.heading,
      anchor: chAnchor,
      subs: []
    };

    // Inline screenshots as data URIs
    let html = sec.body.replace(/src="screenshots\/([^"]+)"/g, (_, fname) => {
      const fp = path.join(SHOTS_DIR, fname);
      if (!fs.existsSync(fp)) {
        missingImages.push(fname);
        return `src=""`;
      }
      return `src="${imgDataUri(fname)}"`;
    });

    // Transform <h3 id="..." data-toc-code="X.Y" data-toc-title="...">Title</h3>
    // into asymmetric left-rail subsection heading + micro anchor
    let subIdx = 0;
    html = html.replace(
      /<h3\s+id="([^"]+)"\s+data-toc-code="([^"]+)"\s+data-toc-title="([^"]+)">([\s\S]*?)<\/h3>/g,
      (_, id, code, tocTitle, inner) => {
        subIdx += 1;
        const anc = `@@SUB_${sec.num}_${subIdx}@@`;
        chEntry.subs.push({ code, title: tocTitle, id, anchor: anc });
        return `<h3 id="${id}" class="sub-h3"><span class="sub-code">${esc(code)}</span><span class="sub-title">${inner}<span class="pdf-anchor">${anc}</span></span></h3>`;
      }
    );

    // Inject anchors into table-block
    let tblCount = 0;
    html = html.replace(
      /<div class="table-block" data-table-title="([^"]+)">([\s\S]*?)(<div class="tbl-cap"><span class="tbl-code">([^<]+)<\/span>)/g,
      (full, tTitle, mid, capPrefix, tblCode) => {
        tblCount += 1;
        const anc = `@@TBL_${sec.num}_${tblCount}@@`;
        tablesList.push({ code: tblCode.trim(), title: tTitle, anchor: anc });
        return `<div class="table-block" data-table-title="${esc(tTitle)}">${mid}${capPrefix}<span class="pdf-anchor">${anc}</span>`;
      }
    );

    // Inject anchors into figure-block
    let figCount = 0;
    html = html.replace(
      /<div class="figure-block" data-figure-title="([^"]+)">([\s\S]*?)(<div class="fig-cap"><span class="fig-code">([^<]+)<\/span>)/g,
      (full, fTitle, mid, capPrefix, figCode) => {
        figCount += 1;
        const anc = `@@FIG_${sec.num}_${figCount}@@`;
        figuresList.push({ code: figCode.trim(), title: fTitle, anchor: anc });
        return `<div class="figure-block" data-figure-title="${esc(fTitle)}">${mid}${capPrefix}<span class="pdf-anchor">${anc}</span>`;
      }
    );

    tocChapters.push(chEntry);
    return Object.assign({}, sec, { anchor: chAnchor, processedBody: html });
  });

  if (missingImages.length > 0) {
    throw new Error('Screenshot yang dirujuk tidak ditemukan: ' + missingImages.join(', '));
  }

  return { processed, tocChapters, tablesList, figuresList };
}

/**
 * Ekstrak nomor halaman 1-indexed untuk setiap token @@...@@ menggunakan pdftotext.
 */
function extractAnchorPages(pdfPath) {
  const txt = execFileSync('pdftotext', [pdfPath, '-'], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
  });
  const pages = txt.split('\f');
  const map = {};
  pages.forEach((pageText, idx) => {
    const pageNum = idx + 1;
    const matches = pageText.match(/@@[A-Z0-9_]+@@/g);
    if (matches) {
      for (const m of matches) {
        if (!map[m]) map[m] = pageNum;
      }
    }
  });
  return { map, totalPages: pages.length > 1 && pages[pages.length - 1].trim() === '' ? pages.length - 1 : pages.length };
}

function buildFontsHead() {
  return `
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Public+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap" rel="stylesheet">
  `;
}

const SHARED_RESET_CSS = `
  :root {
    --admiralty: #092234;
    --sea: #0B4F6C;
    --brass: #B4761F;
    --brass-soft: #E3B96E;
    --ice: #F4F7F9;
    --ice-hdr: #EDF3F7;
    --ink: #14191F;
    --slate: #3E4752;
    --muted: #535D68;
    --rule: #CBD7E1;
    --rule-soft: #DCE5EC;
    --warn-bg: #FCF8F0;
    --font-sans: 'Public Sans', 'Noto Sans', 'Liberation Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    --font-mono: 'JetBrains Mono', 'Adwaita Mono', 'Liberation Mono', monospace;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    color: var(--ink);
    font-family: var(--font-sans);
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
`;

// =============================================================================
// 1. COVER HTML (Vertical Split Family — 78mm | 3pt Brass Vertical | 132mm)
// =============================================================================
function buildCoverHtml(crestUri, bakedPhotoUri, primaryUiUri, secondaryUiUri) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
${buildFontsHead()}
<style>
  ${SHARED_RESET_CSS}
  @page { size: A4 portrait; margin: 0; }
  html, body { width: 210mm; height: 297mm; overflow: hidden; background: #F4F7F9; }

  .cover-sheet {
    position: relative;
    width: 210mm;
    height: 297mm;
    display: flex;
    flex-direction: row;
    overflow: hidden;
  }

  /* LEFT COLUMN: 78mm Deep Admiralty #092234 */
  .cover-left {
    position: relative;
    width: 78mm;
    height: 297mm;
    background: #092234;
    color: #FFFFFF;
    padding: 18mm 9.5mm 16mm 11mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    flex-shrink: 0;
  }

  .cover-radar-bg {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .cover-left-top,
  .cover-left-mid,
  .cover-left-bot {
    position: relative;
    z-index: 2;
  }

  .inst-crest-wrap {
    display: flex;
    align-items: center;
    gap: 3.5mm;
    margin-bottom: 5mm;
  }
  .inst-crest {
    width: 13.5mm;
    height: 15.2mm;
    object-fit: contain;
    display: block;
    flex-shrink: 0;
  }
  .inst-ministry {
    font-size: 6.4pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1.42;
    color: #DCE7EF;
    text-transform: uppercase;
  }
  .inst-eselon {
    font-size: 6.7pt;
    font-weight: 600;
    letter-spacing: 0.04em;
    line-height: 1.38;
    color: #9BB4C7;
    border-top: 0.6pt solid rgba(227, 185, 110, 0.35);
    padding-top: 3mm;
  }
  .inst-eselon strong {
    display: block;
    color: #FFFFFF;
    font-weight: 700;
    margin-top: 1.2mm;
    font-size: 7.2pt;
    letter-spacing: 0.02em;
  }

  .cover-kicker {
    font-size: 7.4pt;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #E3B96E;
    margin-bottom: 3.8mm;
  }
  .cover-title {
    margin: 0;
    font-size: 31pt;
    font-weight: 800;
    line-height: 0.96;
    letter-spacing: -0.03em;
    color: #FFFFFF;
  }
  .cover-title span {
    display: block;
  }
  .cover-brass-bar {
    width: 24mm;
    height: 1.8pt;
    background: #B4761F;
    margin: 5.5mm 0 4.5mm 0;
  }
  .cover-subtitle {
    margin: 0 0 3.5mm 0;
    font-size: 10.6pt;
    font-weight: 600;
    line-height: 1.32;
    color: #E8F0F6;
  }
  .cover-desc {
    margin: 0;
    font-size: 7.9pt;
    line-height: 1.56;
    color: #A8C0D2;
  }

  .cover-meta-grid {
    border-top: 0.6pt solid rgba(255, 255, 255, 0.18);
    padding-top: 4mm;
  }
  .cover-ver-row {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    margin-bottom: 2.2mm;
  }
  .cover-ver-badge {
    font-size: 7.2pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #E3B96E;
  }
  .cover-ver-sep {
    color: rgba(255, 255, 255, 0.35);
    font-size: 7.2pt;
  }
  .cover-ver-date {
    font-size: 7.2pt;
    font-weight: 500;
    color: #DCE7EF;
  }
  .cover-audience {
    font-size: 7.1pt;
    line-height: 1.48;
    color: #9BB4C7;
  }

  /* CONTINUOUS FULL-HEIGHT VERTICAL BRASS LINE: 3pt (1.06mm) x 297mm */
  .cover-meridian-line {
    width: 3pt;
    height: 297mm;
    background: #B4761F;
    flex-shrink: 0;
    z-index: 5;
  }

  /* RIGHT COLUMN: 130.94mm Hydrographic Ice #F4F7F9 */
  .cover-right {
    position: relative;
    flex: 1;
    height: 297mm;
    background: #F4F7F9;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .cover-photo-wrap {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 136mm;
    overflow: hidden;
    z-index: 1;
  }
  .cover-photo-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  /* Subtle hydrographic coordinate ticks along top-right */
  .cover-right-top {
    position: relative;
    z-index: 3;
    padding: 15mm 13mm 0 11mm;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .coord-tag {
    font-family: var(--font-mono);
    font-size: 6.5pt;
    font-weight: 500;
    letter-spacing: 0.08em;
    color: #092234;
    background: rgba(244, 247, 249, 0.88);
    border: 0.6pt solid #C5D4E0;
    padding: 1.5mm 2.8mm;
  }
  .edition-tag {
    font-size: 6.8pt;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #0B4F6C;
    background: rgba(244, 247, 249, 0.88);
    border-bottom: 1.2pt solid #B4761F;
    padding: 1.3mm 2.5mm;
  }

  /* Stacked 2x Retina UI Previews (clean architectural elevation, zero skew) */
  .cover-stage {
    position: relative;
    z-index: 4;
    padding: 0 11mm 0 11mm;
    margin-top: 40mm;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .ui-card {
    background: #FFFFFF;
    border: 0.75pt solid #C2D2DF;
    border-radius: 2.5px;
    box-shadow: 0 8px 24px rgba(9, 34, 52, 0.13), 0 1.5px 4px rgba(9, 34, 52, 0.08);
    overflow: hidden;
  }
  .ui-card-chrome {
    height: 4.8mm;
    background: #092234;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 3mm;
  }
  .ui-card-chrome-left {
    display: flex;
    align-items: center;
    gap: 1.3mm;
  }
  .ui-dot {
    width: 1.4mm;
    height: 1.4mm;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.35);
  }
  .ui-dot.is-brass { background: #E3B96E; }
  .ui-card-label {
    font-size: 5.8pt;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #DCE7EF;
  }
  .ui-card img {
    display: block;
    width: 100%;
    height: auto;
  }

  .ui-card-primary {
    width: 97mm;
    margin-left: 0;
  }
  .ui-card-secondary {
    width: 96mm;
    margin-left: auto;
    margin-top: -10mm;
    position: relative;
    z-index: 5;
  }

  .cover-right-bot {
    position: relative;
    z-index: 3;
    padding: 0 13mm 15mm 11mm;
  }
  .cover-right-rule {
    height: 0.6pt;
    background: #C5D4E0;
    margin-bottom: 3.2mm;
  }
  .cover-right-foot {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 6mm;
  }
  .cover-foot-left {
    font-size: 6.9pt;
    line-height: 1.45;
    color: #535D68;
  }
  .cover-foot-left strong {
    display: block;
    color: #092234;
    font-weight: 700;
    font-size: 7.3pt;
    margin-bottom: 0.6mm;
  }
  .cover-foot-right {
    font-family: var(--font-mono);
    font-size: 6.6pt;
    font-weight: 600;
    color: #0B4F6C;
    text-align: right;
    white-space: nowrap;
  }
</style>
</head>
<body>
  <div class="cover-sheet">
    <aside class="cover-left">
      <svg class="cover-radar-bg" viewBox="0 0 295 1122" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <g fill="none" stroke="#FFFFFF" stroke-opacity="0.065">
          <circle cx="295" cy="390" r="110" stroke-width="0.9"/>
          <circle cx="295" cy="390" r="185" stroke-width="0.9"/>
          <circle cx="295" cy="390" r="260" stroke-width="0.9" stroke-dasharray="4,5"/>
          <circle cx="295" cy="390" r="340" stroke-width="0.8"/>
          <line x1="0" y1="390" x2="295" y2="390" stroke-width="0.7"/>
          <line x1="45" y1="0" x2="45" y2="1122" stroke-width="0.6" stroke-dasharray="2,6"/>
          <line x1="165" y1="0" x2="165" y2="1122" stroke-width="0.6" stroke-dasharray="2,6"/>
          <line x1="0" y1="210" x2="295" y2="210" stroke-width="0.6" stroke-dasharray="2,6"/>
          <line x1="0" y1="740" x2="295" y2="740" stroke-width="0.6" stroke-dasharray="2,6"/>
        </g>
        <!-- Precision meridian scale ticks along right edge next to brass line -->
        <g stroke="#E3B96E" stroke-opacity="0.28" stroke-width="0.8">
          <line x1="286" y1="140" x2="295" y2="140"/>
          <line x1="289" y1="220" x2="295" y2="220"/>
          <line x1="286" y1="300" x2="295" y2="300"/>
          <line x1="289" y1="380" x2="295" y2="380"/>
          <line x1="286" y1="460" x2="295" y2="460"/>
          <line x1="289" y1="540" x2="295" y2="540"/>
          <line x1="286" y1="620" x2="295" y2="620"/>
          <line x1="289" y1="700" x2="295" y2="700"/>
          <line x1="286" y1="780" x2="295" y2="780"/>
          <line x1="289" y1="860" x2="295" y2="860"/>
          <line x1="286" y1="940" x2="295" y2="940"/>
        </g>
      </svg>

      <div class="cover-left-top">
        <div class="inst-crest-wrap">
          <img class="inst-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
          <div class="inst-ministry">Kementerian Kelautan<br>dan Perikanan RI</div>
        </div>
        <div class="inst-eselon">
          Direktorat Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan
          <strong>Direktorat Pengendalian Operasi Armada</strong>
        </div>
      </div>

      <div class="cover-left-mid">
        <div class="cover-kicker">${esc(meta.docTitle)}</div>
        <h1 class="cover-title"><span>RADAR</span><span>POA</span></h1>
        <div class="cover-brass-bar"></div>
        <p class="cover-subtitle">${esc(meta.appSubtitle)}</p>
        <p class="cover-desc">Panduan operasional portal konsolidasi eksekutif lintas unit kerja: Ikhtisar Nasional, IKU Multi-Tahun, Peta 34 Kapal Pengawas, Rincian 8 Domain, Kapal Terbaik, Kegiatan Direktorat, dan Naskah Dinas Resmi.</p>
      </div>

      <div class="cover-left-bot">
        <div class="cover-meta-grid">
          <div class="cover-ver-row">
            <span class="cover-ver-badge">${esc(meta.version)}</span>
            <span class="cover-ver-sep">|</span>
            <span class="cover-ver-date">${esc(meta.edition)}</span>
          </div>
          <div class="cover-audience">Diperuntukkan bagi Direktur POA, Kepala Divisi / Ketua Timja, Staf Unit Kerja, dan Super Administrator.</div>
        </div>
      </div>
    </aside>

    <div class="cover-meridian-line" aria-hidden="true"></div>

    <main class="cover-right">
      <div class="cover-photo-wrap">
        <img src="${bakedPhotoUri}" alt="Personel Pengawasan PSDKP">
      </div>

      <div class="cover-right-top">
        <div class="coord-tag">DJPSDKP.3 &middot; 34 KP &middot; 20 PANGKALAN</div>
        <div class="edition-tag">DOKUMEN RESMI ${esc(meta.year)}</div>
      </div>

      <div class="cover-stage">
        <div class="ui-card ui-card-primary">
          <div class="ui-card-chrome">
            <div class="ui-card-chrome-left">
              <span class="ui-dot is-brass"></span>
              <span class="ui-dot"></span>
              <span class="ui-dot"></span>
            </div>
            <div class="ui-card-label">Peta Gelar Armada Nasional &middot; 34 Kapal Pengawas</div>
          </div>
          <img src="${primaryUiUri}" alt="Peta Gelar Armada Radar POA">
        </div>

        <div class="ui-card ui-card-secondary">
          <div class="ui-card-chrome">
            <div class="ui-card-chrome-left">
              <span class="ui-dot is-brass"></span>
              <span class="ui-dot"></span>
              <span class="ui-dot"></span>
            </div>
            <div class="ui-card-label">Ikhtisar Nasional &amp; Indikator Kinerja Utama</div>
          </div>
          <img src="${secondaryUiUri}" alt="Dasbor Ikhtisar Radar POA">
        </div>
      </div>

      <div class="cover-right-bot">
        <div class="cover-right-rule"></div>
        <div class="cover-right-foot">
          <div class="cover-foot-left">
            <strong>Direktorat Pengendalian Operasi Armada</strong>
            Gedung Mina Bahari IV Lantai 11, Jl. Medan Merdeka Timur No. 16, Jakarta Pusat 10110
          </div>
          <div class="cover-foot-right">PERMEN KP 13/2025<br>EDISI 2026</div>
        </div>
      </div>
    </main>
  </div>
</body>
</html>`;
}

// =============================================================================
// 2. FRONT MATTER CSS & HTML (Lower-Roman Pages i, ii, iii, ...)
// =============================================================================
const FRONT_CSS = `
  ${SHARED_RESET_CSS}
  @page {
    size: A4 portrait;
    margin: 18mm 16mm 18mm 18mm;
    @top-left {
      content: "RADAR POA  \u00B7  BUKU PANDUAN PENGGUNA";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 6.8pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #535D68;
      border-bottom: 0.5pt solid #CBD7E1;
      padding-bottom: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: bottom;
    }
    @top-right {
      content: "HALAMAN PENDAHULUAN";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 6.8pt;
      font-weight: 600;
      letter-spacing: 0.06em;
      color: #0B4F6C;
      border-bottom: 0.5pt solid #CBD7E1;
      padding-bottom: 2.5mm;
      margin-bottom: 4mm;
      vertical-align: bottom;
    }
    @bottom-left {
      content: "Direktorat Pengendalian Operasi Armada  \u00B7  Ditjen PSDKP  \u00B7  KKP RI";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 6.8pt;
      color: #535D68;
      border-top: 0.5pt solid #CBD7E1;
      padding-top: 2.5mm;
      vertical-align: top;
    }
    @bottom-right {
      content: "|  " counter(page, lower-roman);
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      font-weight: 700;
      color: #092234;
      border-top: 0.5pt solid #CBD7E1;
      padding-top: 2.5mm;
      vertical-align: top;
    }
  }

  body {
    font-size: 8.8pt;
    line-height: 1.56;
    color: var(--ink);
  }

  .fm-page-break { page-break-before: always; break-before: page; }

  .fm-kicker {
    font-size: 7.2pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--brass);
    margin-bottom: 2mm;
  }
  .fm-h1 {
    margin: 0 0 2mm 0;
    font-size: 17pt;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--admiralty);
    line-height: 1.15;
  }
  .fm-rule {
    height: 1.8pt;
    background: linear-gradient(90deg, var(--brass) 0%, var(--brass) 24mm, var(--admiralty) 24mm, var(--admiralty) 100%);
    margin-bottom: 5.5mm;
  }
  .fm-lead {
    margin: 0 0 5mm 0;
    font-size: 8.9pt;
    color: var(--slate);
    line-height: 1.58;
  }

  .doc-id-head {
    display: flex;
    align-items: center;
    gap: 4.5mm;
    padding: 3.5mm 4.5mm;
    background: var(--ice);
    border-left: 2.6pt solid var(--admiralty);
    border-top: 0.5pt solid var(--rule);
    border-right: 0.5pt solid var(--rule);
    border-bottom: 0.5pt solid var(--rule);
    margin-bottom: 5.5mm;
  }
  .doc-id-crest {
    width: 11mm;
    height: 12.5mm;
    object-fit: contain;
    flex-shrink: 0;
  }
  .doc-id-title {
    font-size: 11.5pt;
    font-weight: 800;
    color: var(--admiralty);
    line-height: 1.2;
  }
  .doc-id-sub {
    font-size: 8pt;
    color: var(--slate);
    margin-top: 1mm;
  }

  .meta-table, .role-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 4.5mm;
    font-size: 8.1pt;
    border-top: 1.6pt solid var(--admiralty);
    border-bottom: 1.1pt solid var(--admiralty);
  }
  .meta-table td {
    padding: 1.45mm 2.3mm;
    border-bottom: 0.45pt solid var(--rule-soft);
    vertical-align: top;
    line-height: 1.4;
  }
  .meta-table tr:last-child td { border-bottom: none; }
  .meta-k {
    width: 30%;
    font-weight: 700;
    color: var(--admiralty);
    background: #F8FAFC;
  }
  .meta-v { color: var(--ink); }

  .fm-sec-title {
    font-size: 10pt;
    font-weight: 800;
    color: var(--admiralty);
    margin: 4mm 0 2mm 0;
    display: flex;
    align-items: center;
    gap: 2.5mm;
  }
  .fm-sec-bar {
    display: inline-block;
    width: 2.2pt;
    height: 10pt;
    background: var(--brass);
  }

  .role-table thead th {
    background: var(--ice-hdr);
    color: var(--admiralty);
    font-weight: 700;
    font-size: 7.8pt;
    text-align: left;
    padding: 1.7mm 2.3mm;
    border-bottom: 0.9pt solid var(--admiralty);
  }
  .role-table tbody td {
    padding: 1.7mm 2.3mm;
    border-bottom: 0.45pt solid var(--rule-soft);
    vertical-align: top;
    line-height: 1.4;
  }
  .role-table tbody tr:nth-child(even) td { background: #FAFBFD; }
  .role-table tbody tr:last-child td { border-bottom: none; }
  .role-pill {
    display: inline-block;
    font-weight: 700;
    color: var(--admiralty);
    font-size: 8.1pt;
  }
  .role-ch {
    font-family: var(--font-mono);
    font-size: 7.4pt;
    font-weight: 600;
    color: var(--sea);
    white-space: nowrap;
  }

  /* TOC / LOT / LOF — compact & balanced so Daftar Isi fits 1 page (ii) & Daftar Tabel+Gambar fit 1 page (iii) */
  .toc-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .toc-ch {
    display: flex;
    align-items: baseline;
    gap: 2.2mm;
    margin-top: 1.5mm;
    padding-top: 0.9mm;
    border-top: 0.35pt solid #E6EEF4;
    break-inside: avoid;
  }
  .toc-ch:first-child { border-top: none; margin-top: 0; padding-top: 0; }
  .toc-ch-num {
    width: 7.5mm;
    font-weight: 800;
    font-size: 8.4pt;
    color: var(--brass);
    font-variant-numeric: tabular-nums;
    border-right: 1pt solid var(--brass);
    padding-right: 1.8mm;
    text-align: right;
    flex-shrink: 0;
  }
  .toc-ch-title {
    font-weight: 700;
    font-size: 8.3pt;
    color: var(--admiralty);
    line-height: 1.3;
  }
  .toc-dots {
    flex: 1;
    border-bottom: 0.7pt dotted #B7C7D4;
    margin: 0 1.8mm;
    transform: translateY(-2px);
    min-width: 6mm;
  }
  .toc-pg {
    font-weight: 700;
    font-size: 8pt;
    color: var(--admiralty);
    font-variant-numeric: tabular-nums;
    min-width: 6.5mm;
    text-align: right;
    flex-shrink: 0;
  }

  .toc-sub {
    display: flex;
    align-items: baseline;
    gap: 2mm;
    padding-left: 9.7mm;
    margin-top: 0.45mm;
    line-height: 1.3;
    break-inside: avoid;
  }
  .toc-sub-code {
    width: 8.2mm;
    font-size: 7.3pt;
    font-weight: 700;
    color: var(--sea);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .toc-sub-title {
    font-size: 7.55pt;
    color: var(--slate);
  }
  .toc-sub .toc-pg {
    font-weight: 600;
    font-size: 7.45pt;
    color: var(--slate);
  }

  .idx-row {
    display: flex;
    align-items: baseline;
    gap: 2mm;
    padding: 0.44mm 0;
    border-bottom: 0.3pt solid #EEF3F7;
    line-height: 1.24;
    break-inside: avoid;
  }
  .idx-code {
    width: 17mm;
    font-size: 7.1pt;
    font-weight: 700;
    color: var(--sea);
    font-variant-numeric: tabular-nums;
    border-right: 0.8pt solid #D4DFE8;
    padding-right: 1.6mm;
    flex-shrink: 0;
  }
  .idx-title {
    font-size: 7.25pt;
    color: var(--ink);
  }

  .fm-preface-box {
    background: var(--ice);
    border-left: 2.4pt solid var(--sea);
    padding: 3.2mm 4.2mm;
    font-size: 8.35pt;
    color: var(--slate);
    line-height: 1.56;
    margin-top: 4mm;
  }
`;

function buildFrontMatterHtml(crestUri, tocChapters, tablesList, figuresList, pageMap) {
  const pg = (anchor) => (pageMap && pageMap[anchor] ? String(pageMap[anchor]) : '00');

  const roleRowsHtml = roleRouting.map((r) => `
    <tr>
      <td><span class="role-pill">${esc(r.role)}</span></td>
      <td>${esc(r.focus)}</td>
      <td class="role-ch">${esc(r.chapters)}</td>
    </tr>
  `).join('');

  const tocHtml = tocChapters.map((ch) => {
    const subsHtml = ch.subs.map((s) => `
      <li class="toc-sub">
        <span class="toc-sub-code">${esc(s.code)}</span>
        <span class="toc-sub-title">${esc(s.title)}</span>
        <span class="toc-dots"></span>
        <span class="toc-pg">${pg(s.anchor)}</span>
      </li>
    `).join('');
    return `
      <li class="toc-ch">
        <span class="toc-ch-num">${esc(ch.num)}</span>
        <span class="toc-ch-title">${esc(ch.title)}</span>
        <span class="toc-dots"></span>
        <span class="toc-pg">${pg(ch.anchor)}</span>
      </li>
      ${subsHtml}
    `;
  }).join('');

  const lotHtml = tablesList.map((t) => `
    <li class="idx-row">
      <span class="idx-code">${esc(t.code)}</span>
      <span class="idx-title">${esc(t.title)}</span>
      <span class="toc-dots"></span>
      <span class="toc-pg">${pg(t.anchor)}</span>
    </li>
  `).join('');

  const lofHtml = figuresList.map((f) => `
    <li class="idx-row">
      <span class="idx-code">${esc(f.code)}</span>
      <span class="idx-title">${esc(f.title)}</span>
      <span class="toc-dots"></span>
      <span class="toc-pg">${pg(f.anchor)}</span>
    </li>
  `).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
${buildFontsHead()}
<style>${FRONT_CSS}</style>
</head>
<body>
  <!-- Halaman i: Identitas Dokumen & Matriks Peran -->
  <section>
    <div class="fm-kicker">Identitas Dokumen &amp; Panduan Cepat</div>
    <h1 class="fm-h1">Informasi Dokumen &amp; Pemetaan Peran</h1>
    <div class="fm-rule"></div>

    <div class="doc-id-head">
      <img class="doc-id-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
      <div>
        <div class="doc-id-title">Buku Panduan Pengguna Radar POA (${esc(meta.version)})</div>
        <div class="doc-id-sub">${esc(meta.appSubtitle)} &mdash; ${esc(meta.unit)}, Ditjen PSDKP, KKP RI</div>
      </div>
    </div>

    <table class="meta-table">
      <tbody>
        <tr><td class="meta-k">Nama Aplikasi</td><td class="meta-v"><strong>${esc(meta.appName)}</strong> (${esc(meta.appSubtitle)})</td></tr>
        <tr><td class="meta-k">Versi &amp; Edisi</td><td class="meta-v">${esc(meta.version)} &middot; ${esc(meta.edition)}</td></tr>
        <tr><td class="meta-k">Unit Pengelola</td><td class="meta-v">${esc(meta.unit)} (DJPSDKP.3)</td></tr>
        <tr><td class="meta-k">Unit Eselon I</td><td class="meta-v">${esc(meta.eselon1)}</td></tr>
        <tr><td class="meta-k">Kementerian</td><td class="meta-v">${esc(meta.ministry)}</td></tr>
        <tr><td class="meta-k">Alamat Kantor</td><td class="meta-v">${esc(meta.address)}</td></tr>
        <tr><td class="meta-k">Standar Naskah Dinas</td><td class="meta-v">Peraturan Menteri Kelautan dan Perikanan Nomor 13 Tahun 2025 tentang Tata Naskah Dinas</td></tr>
        <tr><td class="meta-k">Cakupan Sistem</td><td class="meta-v">Konsolidasi 5 Aplikasi Unit Kerja (SIKAP/PATRA, Nakhoda, Operasi &amp; Pemantauan, Sistik, Siaga), 34 Kapal Pengawas, 20 Pangkalan PSDKP, IKU Multi-Tahun, serta Ekspor Looker Studio Mart</td></tr>
      </tbody>
    </table>

    <div class="fm-sec-title"><span class="fm-sec-bar"></span>Pemetaan Bab Berdasarkan Peran Pengguna</div>
    <p class="fm-lead">Gunakan tabel pemetaan berikut untuk langsung menuju bab yang paling relevan dengan kewenangan harian Anda di Direktorat Pengendalian Operasi Armada:</p>

    <table class="role-table">
      <thead>
        <tr>
          <th style="width:24%">Peran Pengguna</th>
          <th style="width:53%">Fokus Penggunaan Utama</th>
          <th style="width:23%">Bab Rujukan</th>
        </tr>
      </thead>
      <tbody>${roleRowsHtml}</tbody>
    </table>

    <div class="fm-preface-box">
      <strong>Catatan Redaksi:</strong> Seluruh tangkapan layar pada buku panduan ini menggunakan data contoh simulasi yang merepresentasikan postur operasional 34 Kapal Pengawas dan 20 Pangkalan PSDKP secara realistis. Tata letak antarmuka, nama menu, simbol siluet kapal, serta format cetak Nota Dinas dan Surat Dinas mengikuti implementasi resmi Radar POA versi produksi.
    </div>
  </section>

  <!-- Daftar Isi -->
  <section class="fm-page-break">
    <div class="fm-kicker">Navigasi Isi Panduan</div>
    <h1 class="fm-h1">Daftar Isi</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list">${tocHtml}</ul>
  </section>

  <!-- Daftar Tabel -->
  <section class="fm-page-break">
    <div class="fm-kicker">Indeks Referensi Tabular</div>
    <h1 class="fm-h1">Daftar Tabel</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list">${lotHtml}</ul>

    <div style="margin-top: 4mm;">
      <div class="fm-kicker">Indeks Tangkapan Layar &amp; Diagram</div>
      <h1 class="fm-h1" style="font-size:15pt; margin-bottom:1.5mm;">Daftar Gambar</h1>
      <div class="fm-rule" style="margin-bottom:3.5mm;"></div>
      <ul class="toc-list">${lofHtml}</ul>
    </div>
  </section>
</body>
</html>`;
}

// =============================================================================
// 3. BODY + BACK COVER CSS & HTML (Arabic Pages 1, 2, 3... + Back Cover)
// =============================================================================
function buildChapterNamedPagesCss(processedSections) {
  return processedSections.map((sec) => {
    const chLabel = `BAB ${sec.num}  \u00B7  ${sec.tocTitle.toUpperCase()}`.replace(/"/g, '\\"');
    return `
      @page ch_${sec.num} {
        size: A4 portrait;
        margin: 18mm 16mm 18mm 18mm;
        @top-left {
          content: "RADAR POA  \u00B7  BUKU PANDUAN PENGGUNA";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 6.7pt;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #535D68;
          border-bottom: 0.5pt solid #CBD7E1;
          padding-bottom: 2.4mm;
          margin-bottom: 4mm;
          vertical-align: bottom;
        }
        @top-right {
          content: "${chLabel}";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 6.6pt;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #0B4F6C;
          border-bottom: 0.5pt solid #CBD7E1;
          padding-bottom: 2.4mm;
          margin-bottom: 4mm;
          vertical-align: bottom;
        }
        @right-top {
          content: "${sec.num}";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 7.4pt;
          font-weight: 800;
          color: #FFFFFF;
          background: #092234;
          border-left: 2pt solid #B4761F;
          padding: 2.2mm 2.2mm 2.2mm 2mm;
          margin-top: ${14 + (parseInt(sec.num, 10) - 1) * 18}mm;
          vertical-align: top;
          text-align: center;
          width: 7.5mm;
          height: 8.5mm;
        }
        @bottom-left {
          content: "Direktorat Pengendalian Operasi Armada  \u00B7  Ditjen PSDKP  \u00B7  KKP RI";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 6.8pt;
          color: #535D68;
          border-top: 0.5pt solid #CBD7E1;
          padding-top: 2.4mm;
          vertical-align: top;
        }
        @bottom-right {
          content: "|  " counter(page);
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 8pt;
          font-weight: 800;
          color: #092234;
          border-top: 0.5pt solid #CBD7E1;
          padding-top: 2.4mm;
          vertical-align: top;
        }
      }
      .chapter-ch_${sec.num} {
        page: ch_${sec.num};
      }
    `;
  }).join('\n');
}

function buildBodyAndBackCoverHtml(crestUri, processedSections, isPass1) {
  const namedPagesCss = buildChapterNamedPagesCss(processedSections);

  const chaptersHtml = processedSections.map((sec) => `
    <article class="chapter-section chapter-ch_${sec.num} ${sec.pageBreakBefore ? 'ch-break' : ''}" id="ch-${sec.id}">
      <header class="chapter-opener">
        <div class="ch-num-col">
          <div class="ch-num-label">BAB</div>
          <div class="ch-num">${esc(sec.num)}</div>
        </div>
        <div class="ch-head-col">
          <div class="ch-role-row">
            <span class="ch-role-pill">${esc(sec.roleTag)}</span>
          </div>
          <h2 class="ch-title">${esc(sec.heading)}<span class="pdf-anchor"> ${sec.anchor}</span></h2>
          <p class="ch-lead">${esc(sec.lead)}</p>
        </div>
      </header>
      <div class="ch-pub-rule"></div>
      <div class="chapter-body">
        ${sec.processedBody}
      </div>
    </article>
  `).join('\n');

  const backCoverHtml = isPass1 ? '' : `
    <section class="backcover-sheet">
      <div class="bc-meridian-line" aria-hidden="true"></div>
      <svg class="bc-radar-bg" viewBox="0 0 794 1122" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <g fill="none" stroke="#FFFFFF" stroke-opacity="0.055">
          <circle cx="670" cy="430" r="140" stroke-width="1"/>
          <circle cx="670" cy="430" r="245" stroke-width="1"/>
          <circle cx="670" cy="430" r="355" stroke-width="0.9" stroke-dasharray="5,6"/>
          <circle cx="670" cy="430" r="465" stroke-width="0.8"/>
          <line x1="68" y1="430" x2="794" y2="430" stroke-width="0.7"/>
          <line x1="670" y1="0" x2="670" y2="1122" stroke-width="0.7"/>
          <line x1="280" y1="0" x2="280" y2="1122" stroke-width="0.5" stroke-dasharray="2,7"/>
          <line x1="475" y1="0" x2="475" y2="1122" stroke-width="0.5" stroke-dasharray="2,7"/>
        </g>
      </svg>

      <div class="bc-content">
        <div class="bc-top">
          <div class="bc-kicker">SISTEM INFORMASI INTERNAL &middot; DIT. POA</div>
          <div class="bc-line-short"></div>
        </div>

        <div class="bc-center">
          <img class="bc-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
          <div class="bc-brand">RADAR POA</div>
          <div class="bc-sub">${esc(meta.appSubtitle)}</div>
          <p class="bc-summary">
            Portal konsolidasi strategis Direktorat Pengendalian Operasi Armada yang menghimpun data kinerja lintas unit kerja—SIKAP/PATRA, Nakhoda, Operasi &amp; Pemantauan, serta kesiapan integrasi Sistik &amp; Siaga—menjadi satu layar kendali pimpinan, peta 34 Kapal Pengawas, dan keluaran Naskah Dinas resmi.
          </p>

          <div class="bc-eco-grid">
            <div class="bc-eco-item">
              <div class="bc-eco-k">ARMADA TERPANTAU</div>
              <div class="bc-eco-v">34 Kapal Pengawas (Kelas I&ndash;V)</div>
            </div>
            <div class="bc-eco-item">
              <div class="bc-eco-k">JARINGAN PANGKALAN</div>
              <div class="bc-eco-v">20 UPT &amp; Stasiun PSDKP</div>
            </div>
            <div class="bc-eco-item">
              <div class="bc-eco-k">TATA NASKAH DINAS</div>
              <div class="bc-eco-v">Permen KP No. 13 Tahun 2025</div>
            </div>
          </div>
        </div>

        <div class="bc-bottom">
          <div class="bc-colophon-rule"></div>
          <div class="bc-unit">${esc(meta.unit)}</div>
          <div class="bc-eselon">${esc(meta.eselon1)} &middot; ${esc(meta.ministry)}</div>
          <div class="bc-addr">${esc(meta.address)}</div>
          <div class="bc-addr">${esc(meta.contact)}</div>
          <div class="bc-ver-strip">${esc(meta.docTitle)} &middot; ${esc(meta.version)} &middot; ${esc(meta.edition)}</div>
        </div>
      </div>
    </section>
  `;

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
${buildFontsHead()}
<style>
  ${SHARED_RESET_CSS}
  ${namedPagesCss}

  @page backcover {
    size: A4 portrait;
    margin: 0;
    @top-left { content: none; border: none; }
    @top-right { content: none; border: none; }
    @right-top { content: none; border: none; background: none; }
    @bottom-left { content: none; border: none; }
    @bottom-right { content: none; border: none; }
  }

  body {
    font-size: 8.75pt;
    line-height: 1.56;
    color: var(--ink);
  }

  /* Anchor mikro untuk Pass 1 pdftotext; tidak terlihat secara visual pada Pass 2 */
  .pdf-anchor {
    font-size: ${isPass1 ? '1.5pt' : '0'};
    color: transparent;
    display: ${isPass1 ? 'inline' : 'none'};
    user-select: none;
    line-height: 0;
  }

  .ch-break {
    page-break-before: always;
    break-before: page;
  }

  /* CHAPTER OPENER — Asymmetric Hydrographic Broadsheet (Zero Heavy Box) */
  .chapter-opener {
    display: grid;
    grid-template-columns: 23mm 1fr;
    gap: 5.5mm;
    align-items: end;
    margin-bottom: 3mm;
    break-after: avoid;
    page-break-after: avoid;
  }
  .ch-num-col {
    border-right: 1.8pt solid var(--brass);
    padding-right: 4.5mm;
    text-align: right;
  }
  .ch-num-label {
    font-size: 6.6pt;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--muted);
    margin-bottom: 0.8mm;
  }
  .ch-num {
    font-size: 31pt;
    font-weight: 800;
    line-height: 0.9;
    letter-spacing: -0.04em;
    color: var(--brass);
    font-variant-numeric: tabular-nums;
  }
  .ch-head-col {
    padding-bottom: 0.5mm;
  }
  .ch-role-row {
    margin-bottom: 1.8mm;
  }
  .ch-role-pill {
    display: inline-block;
    font-size: 6.7pt;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--sea);
    background: var(--ice);
    border: 0.65pt solid #BDD0DE;
    padding: 0.7mm 2.4mm;
  }
  .ch-title {
    margin: 0 0 1.6mm 0;
    font-size: 16.5pt;
    font-weight: 800;
    line-height: 1.16;
    letter-spacing: -0.02em;
    color: var(--admiralty);
  }
  .ch-lead {
    margin: 0;
    font-size: 8.6pt;
    line-height: 1.46;
    color: var(--slate);
  }
  .ch-pub-rule {
    height: 1.8pt;
    background: linear-gradient(90deg, var(--brass) 0%, var(--brass) 23mm, var(--admiralty) 23mm, var(--admiralty) 100%);
    margin-bottom: 5mm;
    break-after: avoid;
    page-break-after: avoid;
  }

  /* PROSE & TYPOGRAPHY */
  .chapter-body p {
    margin: 0 0 3.2mm 0;
    text-align: left;
    orphans: 3;
    widows: 3;
  }
  .chapter-body ul {
    margin: 0 0 3.6mm 0;
    padding-left: 5.5mm;
  }
  .chapter-body li {
    margin-bottom: 1.3mm;
  }
  .chapter-body code {
    font-family: var(--font-mono);
    font-size: 7.7pt;
    color: var(--admiralty);
    background: #EDF3F7;
    padding: 0.25mm 1.3mm;
    border-radius: 1.5px;
    border: 0.4pt solid #D4DFE8;
  }

  /* SUBSECTION H3 — Asymmetric Left-Rail Code */
  .sub-h3 {
    display: grid;
    grid-template-columns: 12.5mm 1fr;
    gap: 3mm;
    align-items: baseline;
    margin: 5.8mm 0 2.6mm 0;
    padding-bottom: 1.4mm;
    border-bottom: 0.6pt solid var(--rule);
    break-after: avoid;
    page-break-after: avoid;
  }
  .sub-code {
    font-size: 9.2pt;
    font-weight: 800;
    color: var(--sea);
    font-variant-numeric: tabular-nums;
    border-right: 1.1pt solid var(--brass);
    padding-right: 2.2mm;
    text-align: right;
  }
  .sub-title {
    font-size: 10.6pt;
    font-weight: 700;
    color: var(--admiralty);
    letter-spacing: -0.01em;
    line-height: 1.25;
  }

  /* STEP LIST — Editorial Naval Index Badges */
  .step-list {
    list-style: none;
    counter-reset: poastep;
    margin: 0 0 4mm 0;
    padding: 0;
  }
  .step-list li {
    counter-increment: poastep;
    position: relative;
    padding-left: 7.2mm;
    margin-bottom: 2.2mm;
    break-inside: avoid;
  }
  .step-list li::before {
    content: counter(poastep);
    position: absolute;
    left: 0;
    top: 0.35mm;
    width: 5mm;
    height: 5mm;
    background: var(--ice);
    border: 0.75pt solid var(--sea);
    color: var(--admiralty);
    font-size: 7.2pt;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;
  }

  /* MERIDIAN NOTES */
  .meridian-note {
    margin: 3.4mm 0 4.2mm 0;
    padding: 2.8mm 3.8mm;
    background: var(--ice);
    border-left: 2.6pt solid var(--sea);
    border-top: 0.45pt solid var(--rule-soft);
    border-right: 0.45pt solid var(--rule-soft);
    border-bottom: 0.45pt solid var(--rule-soft);
    font-size: 8.3pt;
    line-height: 1.5;
    color: var(--slate);
    break-inside: avoid;
  }
  .meridian-note.is-warn {
    background: var(--warn-bg);
    border-left-color: var(--brass);
    border-top-color: #EADAC0;
    border-right-color: #EADAC0;
    border-bottom-color: #EADAC0;
  }
  .mn-title {
    font-size: 7.9pt;
    font-weight: 800;
    letter-spacing: 0.03em;
    color: var(--admiralty);
    margin-bottom: 1.1mm;
    text-transform: uppercase;
  }
  .meridian-note.is-warn .mn-title {
    color: #8A530B;
  }

  /* OPEN-SIDED BROADSHEET / BOOKTABS TABLES */
  .table-block {
    margin: 3.8mm 0 4.8mm 0;
    break-inside: avoid;
  }
  .tbl-cap {
    font-size: 7.8pt;
    font-weight: 600;
    color: var(--slate);
    margin-bottom: 1.8mm;
    display: flex;
    align-items: baseline;
    gap: 2mm;
    break-after: avoid;
  }
  .tbl-code {
    font-weight: 800;
    color: var(--admiralty);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    border-right: 1pt solid var(--brass);
    padding-right: 2mm;
  }
  .ed-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8pt;
    line-height: 1.44;
    border-top: 1.6pt solid var(--admiralty);
    border-bottom: 1.1pt solid var(--admiralty);
  }
  .ed-table thead { display: table-header-group; }
  .ed-table thead th {
    background: var(--ice-hdr);
    color: var(--admiralty);
    font-weight: 700;
    font-size: 7.6pt;
    text-align: left;
    padding: 1.75mm 2.1mm;
    border-bottom: 0.9pt solid var(--admiralty);
  }
  .ed-table tbody td {
    padding: 1.55mm 2.1mm;
    border-bottom: 0.45pt solid var(--rule-soft);
    vertical-align: top;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .ed-table tbody tr { break-inside: avoid; }
  .ed-table tbody tr:nth-child(even) td { background: #FAFBFD; }
  .ed-table tbody tr:last-child td { border-bottom: none; }
  .t-ctr { text-align: center !important; font-weight: 700; }

  /* FIGURE PLATES & DIAGRAMS */
  .figure-block {
    margin: 3.1mm 0 4.1mm 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fig-frame {
    background: #FFFFFF;
    border: 0.75pt solid #C2D2DF;
    padding: 1.5mm;
    box-shadow: 0 1.5px 4px rgba(9, 34, 52, 0.06);
  }
  .fig-frame img {
    display: block;
    width: 100%;
    max-height: 94mm;
    object-fit: contain;
    margin: 0 auto;
  }
  .fig-frame.is-narrow {
    max-width: 112mm;
    margin: 0 auto;
  }
  .fig-frame.is-narrow img {
    max-height: 84mm;
  }
  .fig-frame.is-popover {
    max-width: 82mm;
    margin: 0 auto;
  }
  .fig-frame.is-popover img {
    max-height: 68mm;
  }
  .diagram-card {
    background: #FFFFFF;
    border: 0.75pt solid #C2D2DF;
    padding: 2.2mm 2.4mm;
  }
  .diagram-card svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .fig-cap {
    margin-top: 1.6mm;
    font-size: 7.65pt;
    line-height: 1.38;
    color: var(--slate);
  }
  .fig-code {
    font-weight: 800;
    color: var(--sea);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    border-right: 1pt solid var(--brass);
    padding-right: 1.8mm;
    margin-right: 1.8mm;
  }

  /* SIDE-BY-SIDE PAIR (Mobile, Naskah Dinas comparison, dll.) */
  .fig-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4.5mm;
    align-items: start;
    margin: 3.1mm 0 4.1mm 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fig-pair .figure-block {
    margin: 0;
  }
  .fig-pair .fig-frame img {
    max-height: 86mm;
    width: auto;
    max-width: 100%;
  }

  /* CONTACT CARD */
  .contact-card {
    margin: 3.2mm 0 4.5mm 0;
    border-top: 1.4pt solid var(--admiralty);
    border-bottom: 1pt solid var(--admiralty);
    background: var(--ice);
    padding: 2.8mm 3.6mm;
    break-inside: avoid;
  }
  .cc-row {
    display: grid;
    grid-template-columns: 32mm 1fr;
    gap: 3mm;
    padding: 1.2mm 0;
    border-bottom: 0.4pt solid var(--rule-soft);
    font-size: 8.2pt;
  }
  .cc-row:last-child { border-bottom: none; }
  .cc-k { font-weight: 700; color: var(--admiralty); }
  .cc-v { color: var(--ink); }

  /* Bab 11 compact editorial fit so Tabel 5 + Contact Card + Tabel 6 sit cleanly on 1 balanced page */
  .chapter-ch_11 .ch-pub-rule { margin-bottom: 3.2mm; }
  .chapter-ch_11 .sub-h3 { margin: 3.6mm 0 1.8mm 0; }
  .chapter-ch_11 p { margin-bottom: 2mm; font-size: 8.3pt; }
  .chapter-ch_11 .table-block { margin: 2.2mm 0 3mm 0; }
  .chapter-ch_11 .ed-table { font-size: 7.55pt; line-height: 1.36; }
  .chapter-ch_11 .ed-table thead th { padding: 1.3mm 1.9mm; font-size: 7.35pt; }
  .chapter-ch_11 .ed-table tbody td { padding: 1.15mm 1.9mm; }
  .chapter-ch_11 .contact-card { margin: 2mm 0 2.8mm 0; padding: 1.8mm 3mm; }
  .chapter-ch_11 .cc-row { padding: 0.75mm 0; font-size: 7.75pt; }

  /* BACK COVER */
  .backcover-sheet {
    page: backcover;
    page-break-before: always;
    break-before: page;
    position: relative;
    width: 210mm;
    height: 297mm;
    background: #092234;
    color: #FFFFFF;
    overflow: hidden;
  }
  .bc-meridian-line {
    position: absolute;
    left: 18mm;
    top: 0;
    bottom: 0;
    width: 3pt;
    background: #B4761F;
    z-index: 4;
  }
  .bc-radar-bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 1;
  }
  .bc-content {
    position: relative;
    z-index: 3;
    height: 297mm;
    padding: 22mm 20mm 20mm 32mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .bc-kicker {
    font-size: 7.4pt;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: #E3B96E;
    margin-bottom: 2.5mm;
  }
  .bc-line-short {
    width: 26mm;
    height: 1.5pt;
    background: #B4761F;
  }
  .bc-crest {
    width: 18mm;
    height: 20.4mm;
    object-fit: contain;
    display: block;
    margin-bottom: 5mm;
  }
  .bc-brand {
    font-size: 26pt;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1;
    color: #FFFFFF;
  }
  .bc-sub {
    font-size: 11pt;
    font-weight: 500;
    color: #E3B96E;
    margin: 2mm 0 5.5mm 0;
  }
  .bc-summary {
    max-width: 132mm;
    font-size: 8.8pt;
    line-height: 1.65;
    color: #CBD9E4;
    margin: 0 0 8mm 0;
  }
  .bc-eco-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4mm;
    max-width: 146mm;
  }
  .bc-eco-item {
    border-top: 1.2pt solid #B4761F;
    padding-top: 2.4mm;
  }
  .bc-eco-k {
    font-size: 6.5pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #9BB4C7;
    margin-bottom: 1mm;
  }
  .bc-eco-v {
    font-size: 8.3pt;
    font-weight: 700;
    color: #FFFFFF;
  }
  .bc-colophon-rule {
    height: 0.7pt;
    background: rgba(255, 255, 255, 0.2);
    margin-bottom: 4.5mm;
  }
  .bc-unit {
    font-size: 9.2pt;
    font-weight: 700;
    color: #FFFFFF;
    margin-bottom: 1mm;
  }
  .bc-eselon {
    font-size: 8pt;
    color: #CBD9E4;
    margin-bottom: 2mm;
  }
  .bc-addr {
    font-size: 7.4pt;
    color: #9BB4C7;
    line-height: 1.5;
  }
  .bc-ver-strip {
    margin-top: 4mm;
    font-family: var(--font-mono);
    font-size: 7pt;
    letter-spacing: 0.06em;
    color: #E3B96E;
  }
</style>
</head>
<body>
  ${chaptersHtml}
  ${backCoverHtml}
</body>
</html>`;
}

async function renderHtmlToPdf(browser, html, destPath) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle', timeout: 30000 }).catch(async () => {
      await page.setContent(html, { waitUntil: 'load', timeout: 30000 });
    });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(250);
    await page.pdf({
      path: destPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false
    });
  } finally {
    await page.close();
  }
}

(async () => {
  console.log('[BUILD] Mempersiapkan aset & naskah Radar POA v1.0...');
  const crestUri = extractPsdkpCrestDataUri();
  const rawPhotoUri = extractAuthPhotoDataUri();
  const primaryUiUri = imgDataUri('08_overview_map_fleet.png');
  const secondaryUiUri = imgDataUri('03_overview_top.png');

  const { processed, tocChapters, tablesList, figuresList } = prepareSections(sections);
  console.log(`[BUILD] Terindeks: ${tocChapters.length} Bab, ${tablesList.length} Tabel, ${figuresList.length} Gambar.`);

  const executablePath = resolveChromiumPath();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

  const tmpCover = path.join(MANUAL_DIR, '.tmp_cover.pdf');
  const tmpFront = path.join(MANUAL_DIR, '.tmp_front.pdf');
  const tmpBodyPass1 = path.join(MANUAL_DIR, '.tmp_body_pass1.pdf');
  const tmpBodyPass2 = path.join(MANUAL_DIR, '.tmp_body_pass2.pdf');

  try {
    // Pre-bake cover photo onto flat RGB #F4F7F9 canvas
    console.log('[BUILD] Pre-baking foto personel PSDKP (flat RGB JPEG, bebas soft-mask)...');
    const bakedPhotoUri = await prebakeCoverPhoto(browser, rawPhotoUri);

    // PASS 1: Render Body with micro-anchors to extract exact Arabic page numbers
    console.log('[BUILD] Pass 1: Mengukur nomor halaman eksak seluruh bab, subbab, tabel, & gambar...');
    const pass1Html = buildBodyAndBackCoverHtml(crestUri, processed, true);
    await renderHtmlToPdf(browser, pass1Html, tmpBodyPass1);
    const { map: pageMap, totalPages: bodyPages } = extractAnchorPages(tmpBodyPass1);

    // Verify zero missing anchors
    const unresolved = [];
    for (const ch of tocChapters) {
      if (!pageMap[ch.anchor]) unresolved.push(ch.anchor);
      for (const s of ch.subs) {
        if (!pageMap[s.anchor]) unresolved.push(s.anchor);
      }
    }
    for (const t of tablesList) if (!pageMap[t.anchor]) unresolved.push(t.anchor);
    for (const f of figuresList) if (!pageMap[f.anchor]) unresolved.push(f.anchor);
    if (unresolved.length > 0) {
      throw new Error('Terdapat anchor halaman tidak terdeteksi di Pass 1: ' + unresolved.join(', '));
    }
    console.log(`[BUILD] Pass 1 selesai: ${bodyPages} halaman isi, 0 anchor hilang.`);

    // PASS 2: Render Cover, Front Matter (with exact page numbers), and Final Body + Back Cover
    console.log('[BUILD] Pass 2: Merender Cover (garis vertikal), Halaman Pendahuluan, dan Isi + Sampul Belakang...');
    const coverHtml = buildCoverHtml(crestUri, bakedPhotoUri, primaryUiUri, secondaryUiUri);
    const frontHtml = buildFrontMatterHtml(crestUri, tocChapters, tablesList, figuresList, pageMap);
    const pass2Html = buildBodyAndBackCoverHtml(crestUri, processed, false);

    await renderHtmlToPdf(browser, coverHtml, tmpCover);
    await renderHtmlToPdf(browser, frontHtml, tmpFront);
    await renderHtmlToPdf(browser, pass2Html, tmpBodyPass2);

    // Merge using pdfunite
    execFileSync('pdfunite', [tmpCover, tmpFront, tmpBodyPass2, OUT_PDF]);

    // Validate final PDF via pdftotext
    const finalText = execFileSync('pdftotext', [OUT_PDF, '-'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024
    });
    const finalPages = finalText.split('\f').length - 1;
    const hasUnresolvedMarkers = /@@[A-Z0-9_]+@@/.test(finalText);
    const hasDoubleQuestion = /\?\?/.test(finalText);
    const stat = fs.statSync(OUT_PDF);

    console.log(`[DONE] ${OUT_PDF}`);
    console.log(`[STATS] Total halaman: ${finalPages} | Ukuran: ${(stat.size / (1024 * 1024)).toFixed(2)} MB | Anchor tersisa: ${hasUnresolvedMarkers ? 'YA (ERROR)' : '0'} | Tanda ?? : ${hasDoubleQuestion ? 'YA' : '0'}`);
    if (hasUnresolvedMarkers) {
      throw new Error('Anchor @@ masih muncul pada PDF final!');
    }
  } finally {
    await browser.close();
    for (const f of [tmpCover, tmpFront, tmpBodyPass1, tmpBodyPass2]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
})();
