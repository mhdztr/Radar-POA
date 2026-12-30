/**
 * docs/manual/build_pdf.js
 * Generator Buku Panduan Pengguna Radar POA v1.0 (2026) — Two-Pass Chromium PDF.
 *
 * Arah desain (Unslopped Editorial Monograph):
 *  - Karakter: tenang, presisi, berwibawa.
 *  - Palet: satu neutral ramp tinta-kertas (#FFFFFF / #F5F7FA / #111827 / #4B5563 / #6B7280),
 *    satu warna gelap instansi (#0D2436) khusus sampul, dan satu aksen tembaga maritim (#A66B1A)
 *    yang dipakai hemat (garis vertikal sampul & pembuka bab).
 *  - Sampul Depan: split vertikal (78 mm #0D2436 tenang tanpa kisi radar | garis vertikal penuh
 *    2 pt #A66B1A y=0..297mm | 131,3 mm #F5F7FA dengan foto personel PSDKP pre-baked flat RGB JPEG
 *    dan satu tampilan utuh layar Radar POA tanpa bilah macOS palsu atau pil mengambang).
 *  - Interior: Public Sans bobot 400–500 (maks 600), sentence case, tanpa huruf kapital berjarak,
 *    tanpa tab tepi mengambang, tanpa bar dua-warna, tabel booktabs hening, dan catatan berhairline.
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
 * Pre-bake foto personel PSDKP ke canvas RGB solid #F5F7FA dengan fade lembut
 * di bawah & kiri sehingga PDF benar-benar flat RGB JPEG tanpa soft-mask banding.
 */
async function prebakeCoverPhoto(browser, rawPhotoDataUri) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1120 } });
  try {
    return await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

      const W = 1200;
      const H = 1120;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#F5F7FA';
      ctx.fillRect(0, 0, W, H);

      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (W - dw) * 0.5;
      const dy = (H - dh) * 0.14;

      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.filter = 'saturate(0.70) contrast(1.02)';
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();

      const wash = ctx.createLinearGradient(0, 0, 0, H);
      wash.addColorStop(0.0, 'rgba(245, 247, 250, 0.18)');
      wash.addColorStop(0.55, 'rgba(245, 247, 250, 0.62)');
      wash.addColorStop(0.86, 'rgba(245, 247, 250, 0.96)');
      wash.addColorStop(1.0, 'rgba(245, 247, 250, 1.0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, W, H);

      const leftFade = ctx.createLinearGradient(0, 0, 120, 0);
      leftFade.addColorStop(0.0, 'rgba(245, 247, 250, 0.65)');
      leftFade.addColorStop(1.0, 'rgba(245, 247, 250, 0.0)');
      ctx.fillStyle = leftFade;
      ctx.fillRect(0, 0, 120, H);

      return canvas.toDataURL('image/jpeg', 0.92);
    }, rawPhotoDataUri);
  } finally {
    await page.close();
  }
}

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

    let html = sec.body.replace(/src="screenshots\/([^"]+)"/g, (_, fname) => {
      const fp = path.join(SHOTS_DIR, fname);
      if (!fs.existsSync(fp)) {
        missingImages.push(fname);
        return `src=""`;
      }
      return `src="${imgDataUri(fname)}"`;
    });

    // Replace italic emphasis <em> with clean medium-weight span (zero italic slop)
    html = html.replace(/<em>([\s\S]*?)<\/em>/g, '<span class="t-em">$1</span>');

    let subIdx = 0;
    html = html.replace(
      /<h3\s+id="([^"]+)"\s+data-toc-code="([^"]+)"\s+data-toc-title="([^"]+)">([\s\S]*?)<\/h3>/g,
      (_, id, code, tocTitle, inner) => {
        subIdx += 1;
        const anc = `@@SUB_${sec.num}_${subIdx}@@`;
        chEntry.subs.push({ code, title: tocTitle, id, anchor: anc });
        return `<h3 id="${id}" class="sub-h3"><span class="sub-code">${esc(code)}</span><span class="sub-title">${inner}<span class="pdf-anchor"> ${anc}</span></span></h3>`;
      }
    );

    let tblCount = 0;
    html = html.replace(
      /<div class="table-block" data-table-title="([^"]+)">([\s\S]*?)(<div class="tbl-cap"><span class="tbl-code">([^<]+)<\/span>)/g,
      (full, tTitle, mid, capPrefix, tblCode) => {
        tblCount += 1;
        const anc = `@@TBL_${sec.num}_${tblCount}@@`;
        tablesList.push({ code: tblCode.trim(), title: tTitle, anchor: anc });
        return `<div class="table-block" data-table-title="${esc(tTitle)}">${mid}${capPrefix}<span class="pdf-anchor"> ${anc}</span>`;
      }
    );

    let figCount = 0;
    html = html.replace(
      /<div class="figure-block" data-figure-title="([^"]+)">([\s\S]*?)(<div class="fig-cap"><span class="fig-code">([^<]+)<\/span>)/g,
      (full, fTitle, mid, capPrefix, figCode) => {
        figCount += 1;
        const anc = `@@FIG_${sec.num}_${figCount}@@`;
        figuresList.push({ code: figCode.trim(), title: fTitle, anchor: anc });
        return `<div class="figure-block" data-figure-title="${esc(fTitle)}">${mid}${capPrefix}<span class="pdf-anchor"> ${anc}</span>`;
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
    <link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  `;
}

const SHARED_RESET_CSS = `
  :root {
    --dark-brand: #0D2436;
    --accent: #A66B1A;
    --accent-on-dark: #D6A95F;
    --paper: #FFFFFF;
    --surface: #F5F7FA;
    --surface-subtle: #FAFBFD;
    --ink: #111827;
    --body: #1F2937;
    --secondary: #4B5563;
    --muted: #6B7280;
    --hairline: #E2E7EE;
    --hairline-strong: #CBD5E1;
    --font-sans: 'Public Sans', 'Noto Sans', 'Liberation Sans', -apple-system, BlinkMacSystemFont, sans-serif;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    color: var(--body);
    font-family: var(--font-sans);
    font-weight: 400;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
`;

// =============================================================================
// 1. COVER HTML — Quiet Vertical Split (78mm | 2pt Brass Vertical | 131.3mm)
// =============================================================================
function buildCoverHtml(crestUri, bakedPhotoUri, heroUiUri) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
${buildFontsHead()}
<style>
  ${SHARED_RESET_CSS}
  @page { size: A4 portrait; margin: 0; }
  html, body { width: 210mm; height: 297mm; overflow: hidden; background: var(--surface); }

  .cover {
    width: 210mm;
    height: 297mm;
    display: flex;
    flex-direction: row;
    overflow: hidden;
  }

  /* Left column: quiet Deep Admiralty, zero radar/grid noise */
  .cover-left {
    width: 78mm;
    height: 297mm;
    background: var(--dark-brand);
    color: #F8FAFC;
    padding: 20mm 10mm 18mm 12mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .inst-lockup {
    display: flex;
    flex-direction: column;
    gap: 4mm;
  }
  .inst-crest {
    width: 13mm;
    height: 14.6mm;
    object-fit: contain;
    display: block;
  }
  .inst-lines {
    font-size: 7.4pt;
    line-height: 1.5;
    color: #94A3B8;
  }
  .inst-lines strong {
    display: block;
    color: #F8FAFC;
    font-weight: 500;
    margin-bottom: 1mm;
  }

  .cover-title-block {
    margin-top: -12mm;
  }
  .cover-kicker {
    font-size: 8.6pt;
    font-weight: 500;
    color: var(--accent-on-dark);
    margin-bottom: 3.5mm;
  }
  .cover-title {
    margin: 0 0 3.5mm 0;
    font-size: 31pt;
    font-weight: 600;
    line-height: 1.02;
    letter-spacing: -0.025em;
    color: #FFFFFF;
  }
  .cover-subtitle {
    margin: 0 0 6mm 0;
    font-size: 10.5pt;
    font-weight: 400;
    line-height: 1.38;
    color: #CBD5E1;
  }
  .cover-scope {
    margin: 0;
    font-size: 8.2pt;
    line-height: 1.6;
    color: #94A3B8;
    border-top: 0.6pt solid rgba(255, 255, 255, 0.14);
    padding-top: 4.5mm;
  }

  .cover-meta {
    font-size: 7.6pt;
    line-height: 1.55;
    color: #94A3B8;
  }
  .cover-meta-ver {
    color: #E2E8F0;
    font-weight: 500;
    margin-bottom: 1mm;
  }

  /* Signature continuous full-height vertical brass line */
  .cover-line {
    width: 2.2pt;
    height: 297mm;
    background: var(--accent);
    flex-shrink: 0;
  }

  /* Right column: calm photo fade + ONE clean full-width product showcase */
  .cover-right {
    position: relative;
    flex: 1;
    height: 297mm;
    background: var(--surface);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
  }

  .cover-photo {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 146mm;
    z-index: 1;
  }
  .cover-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .cover-right-spacer {
    height: 92mm;
    flex-shrink: 0;
  }

  .cover-showcase {
    position: relative;
    z-index: 3;
    padding: 0 12mm;
  }
  .cover-shot {
    background: #FFFFFF;
    border: 0.7pt solid rgba(17, 24, 39, 0.10);
    border-radius: 6px;
    padding: 2mm;
    box-shadow: 0 14px 34px rgba(13, 36, 54, 0.09), 0 2px 6px rgba(13, 36, 54, 0.05);
  }
  .cover-shot img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 3px;
  }
  .cover-shot-cap {
    margin-top: 3.5mm;
    font-size: 7.6pt;
    color: var(--muted);
    display: flex;
    justify-content: space-between;
  }

  .cover-right-foot {
    position: relative;
    z-index: 3;
    padding: 0 12mm 18mm 12mm;
  }
  .cover-foot-rule {
    height: 0.6pt;
    background: var(--hairline);
    margin-bottom: 3.5mm;
  }
  .cover-foot-text {
    font-size: 7.4pt;
    line-height: 1.5;
    color: var(--muted);
  }
  .cover-foot-text strong {
    display: block;
    color: var(--ink);
    font-weight: 500;
    margin-bottom: 0.5mm;
  }
</style>
</head>
<body>
  <div class="cover">
    <aside class="cover-left">
      <div class="inst-lockup">
        <img class="inst-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
        <div class="inst-lines">
          <strong>Direktorat Pengendalian Operasi Armada</strong>
          Direktorat Jenderal PSDKP<br>
          Kementerian Kelautan dan Perikanan
        </div>
      </div>

      <div class="cover-title-block">
        <div class="cover-kicker">${esc(meta.docTitle)}</div>
        <h1 class="cover-title">Radar POA</h1>
        <p class="cover-subtitle">${esc(meta.appSubtitle)}</p>
        <p class="cover-scope">Panduan operasional portal agregasi 34 kapal pengawas, 20 pangkalan PSDKP, IKU multi-tahun, rincian 8 domain, dan cetak naskah dinas resmi.</p>
      </div>

      <div class="cover-meta">
        <div class="cover-meta-ver">${esc(meta.version)} · ${esc(meta.edition)}</div>
        <div>Untuk Direktur, Kepala Divisi, Staf, dan Super Administrator</div>
      </div>
    </aside>

    <div class="cover-line" aria-hidden="true"></div>

    <main class="cover-right">
      <div class="cover-photo">
        <img src="${bakedPhotoUri}" alt="Personel Pengawasan PSDKP">
      </div>

      <div class="cover-right-spacer"></div>

      <div class="cover-showcase">
        <div class="cover-shot">
          <img src="${heroUiUri}" alt="Antarmuka Peta Gelar Armada Radar POA">
        </div>
        <div class="cover-shot-cap">
          <span>Peta Gelar Armada Nasional &amp; Status 34 Kapal Pengawas</span>
          <span>Permen KP 13/2025</span>
        </div>
      </div>

      <div class="cover-right-foot">
        <div class="cover-foot-rule"></div>
        <div class="cover-foot-text">
          <strong>${esc(meta.unit)}</strong>
          ${esc(meta.address)}
        </div>
      </div>
    </main>
  </div>
</body>
</html>`;
}

// =============================================================================
// 2. FRONT MATTER CSS & HTML (Calm Roman Pages i, ii, iii)
// =============================================================================
const FRONT_CSS = `
  ${SHARED_RESET_CSS}
  @page {
    size: A4 portrait;
    margin: 20mm 18mm 20mm 18mm;
    @top-left {
      content: "Radar POA — Buku Panduan Pengguna";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.4pt;
      font-weight: 400;
      color: #6B7280;
      border-bottom: 0.5pt solid #E2E7EE;
      padding-bottom: 2.5mm;
      margin-bottom: 5mm;
      vertical-align: bottom;
    }
    @top-right {
      content: "Pendahuluan";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.4pt;
      font-weight: 400;
      color: #6B7280;
      border-bottom: 0.5pt solid #E2E7EE;
      padding-bottom: 2.5mm;
      margin-bottom: 5mm;
      vertical-align: bottom;
    }
    @bottom-left {
      content: "Direktorat Pengendalian Operasi Armada · Ditjen PSDKP";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.2pt;
      color: #6B7280;
      border-top: 0.5pt solid #E2E7EE;
      padding-top: 2.5mm;
      vertical-align: top;
    }
    @bottom-right {
      content: counter(page, lower-roman);
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 8pt;
      font-weight: 500;
      color: #374151;
      border-top: 0.5pt solid #E2E7EE;
      padding-top: 2.5mm;
      vertical-align: top;
    }
  }

  body {
    font-size: 8.8pt;
    line-height: 1.58;
    color: var(--body);
  }

  .fm-page-break { page-break-before: always; break-before: page; }

  .fm-h1 {
    margin: 0 0 2.5mm 0;
    font-size: 16.5pt;
    font-weight: 500;
    letter-spacing: -0.02em;
    color: var(--ink);
    line-height: 1.2;
  }
  .fm-rule {
    height: 0.75pt;
    background: var(--hairline-strong);
    margin-bottom: 5.5mm;
  }
  .fm-lead {
    margin: 0 0 4.5mm 0;
    font-size: 8.8pt;
    color: var(--secondary);
    line-height: 1.58;
  }

  .meta-table, .role-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 6mm;
    font-size: 8.2pt;
    border-top: 1pt solid var(--ink);
    border-bottom: 1pt solid var(--ink);
  }
  .meta-table td {
    padding: 1.9mm 2.2mm;
    border-bottom: 0.45pt solid var(--hairline);
    vertical-align: top;
    line-height: 1.45;
  }
  .meta-table tr:last-child td { border-bottom: none; }
  .meta-k {
    width: 28%;
    font-weight: 500;
    color: var(--secondary);
  }
  .meta-v { color: var(--ink); }

  .fm-h2 {
    margin: 6mm 0 2.5mm 0;
    font-size: 11pt;
    font-weight: 500;
    color: var(--ink);
  }

  .role-table thead th {
    background: var(--surface);
    color: var(--ink);
    font-weight: 500;
    font-size: 8pt;
    text-align: left;
    padding: 2mm 2.2mm;
    border-bottom: 0.6pt solid var(--ink);
  }
  .role-table tbody td {
    padding: 2mm 2.2mm;
    border-bottom: 0.45pt solid var(--hairline);
    vertical-align: top;
    line-height: 1.46;
  }
  .role-table tbody tr:last-child td { border-bottom: none; }
  .role-name {
    font-weight: 500;
    color: var(--ink);
  }
  .role-ch {
    font-size: 7.9pt;
    color: var(--secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .fm-note {
    background: var(--surface);
    border-left: 1.6pt solid var(--hairline-strong);
    padding: 3.2mm 4.2mm;
    font-size: 8.2pt;
    color: var(--secondary);
    line-height: 1.56;
    margin-top: 5mm;
  }
  .fm-note strong {
    font-weight: 500;
    color: var(--ink);
  }

  /* Quiet TOC / LOT / LOF */
  .toc-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .toc-ch {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    margin-top: 2.2mm;
    break-inside: avoid;
  }
  .toc-ch:first-child { margin-top: 0; }
  .toc-ch-num {
    width: 6.5mm;
    font-weight: 500;
    font-size: 8.4pt;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .toc-ch-title {
    font-weight: 500;
    font-size: 8.5pt;
    color: var(--ink);
    line-height: 1.35;
  }
  .toc-dots {
    flex: 1;
    border-bottom: 0.6pt dotted #CBD5E1;
    margin: 0 2mm;
    transform: translateY(-2px);
    min-width: 6mm;
  }
  .toc-pg {
    font-weight: 500;
    font-size: 8.2pt;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    min-width: 6mm;
    text-align: right;
    flex-shrink: 0;
  }

  .toc-sub {
    display: flex;
    align-items: baseline;
    gap: 2mm;
    padding-left: 9mm;
    margin-top: 0.55mm;
    line-height: 1.35;
    break-inside: avoid;
  }
  .toc-sub-code {
    width: 7.5mm;
    font-size: 7.6pt;
    font-weight: 400;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .toc-sub-title {
    font-size: 7.9pt;
    color: var(--secondary);
  }
  .toc-sub .toc-pg {
    font-weight: 400;
    font-size: 7.8pt;
    color: var(--secondary);
  }

  .idx-row {
    display: flex;
    align-items: baseline;
    gap: 2.2mm;
    padding: 0.55mm 0;
    line-height: 1.32;
    break-inside: avoid;
  }
  .idx-code {
    width: 17mm;
    font-size: 7.5pt;
    font-weight: 500;
    color: var(--secondary);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .idx-title {
    font-size: 7.6pt;
    color: var(--body);
  }
  .idx-row .toc-pg {
    font-weight: 400;
    font-size: 7.6pt;
    color: var(--secondary);
  }
`;

function buildFrontMatterHtml(tocChapters, tablesList, figuresList, pageMap) {
  const pg = (anchor) => (pageMap && pageMap[anchor] ? String(pageMap[anchor]) : '00');

  const roleRowsHtml = roleRouting.map((r) => `
    <tr>
      <td><span class="role-name">${esc(r.role)}</span></td>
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
  <section>
    <h1 class="fm-h1">Informasi Dokumen dan Pemetaan Peran</h1>
    <div class="fm-rule"></div>

    <table class="meta-table">
      <tbody>
        <tr><td class="meta-k">Aplikasi</td><td class="meta-v">Radar POA (${esc(meta.appSubtitle)})</td></tr>
        <tr><td class="meta-k">Versi &amp; edisi</td><td class="meta-v">${esc(meta.version)} · ${esc(meta.edition)}</td></tr>
        <tr><td class="meta-k">Unit pengelola</td><td class="meta-v">${esc(meta.unit)} (DJPSDKP.3)</td></tr>
        <tr><td class="meta-k">Unit eselon I</td><td class="meta-v">${esc(meta.eselon1)}</td></tr>
        <tr><td class="meta-k">Kementerian</td><td class="meta-v">${esc(meta.ministry)}</td></tr>
        <tr><td class="meta-k">Alamat kantor</td><td class="meta-v">${esc(meta.address)}</td></tr>
        <tr><td class="meta-k">Tata naskah dinas</td><td class="meta-v">Peraturan Menteri Kelautan dan Perikanan Nomor 13 Tahun 2025</td></tr>
        <tr><td class="meta-k">Cakupan sistem</td><td class="meta-v">Konsolidasi 5 aplikasi unit (SIKAP/PATRA, Nakhoda, Operasi &amp; Pemantauan, Sistik, Siaga), 34 kapal pengawas, 20 pangkalan PSDKP, IKU multi-tahun, dan ekspor Looker Studio Mart</td></tr>
      </tbody>
    </table>

    <h2 class="fm-h2">Pemetaan bab berdasarkan peran pengguna</h2>
    <p class="fm-lead">Gunakan tabel berikut untuk langsung menuju bab yang relevan dengan kewenangan harian Anda di Direktorat Pengendalian Operasi Armada:</p>

    <table class="role-table">
      <thead>
        <tr>
          <th style="width:24%">Peran pengguna</th>
          <th style="width:52%">Fokus penggunaan utama</th>
          <th style="width:24%">Bab rujukan</th>
        </tr>
      </thead>
      <tbody>${roleRowsHtml}</tbody>
    </table>

    <div class="fm-note">
      <strong>Catatan redaksi.</strong> Seluruh tangkapan layar pada buku panduan ini menggunakan data simulasi yang merepresentasikan postur operasional 34 kapal pengawas dan 20 pangkalan PSDKP. Tata letak antarmuka, nama menu, siluet kapal, serta format cetak Nota Dinas dan Surat Dinas mengikuti implementasi resmi Radar POA versi produksi.
    </div>
  </section>

  <section class="fm-page-break">
    <h1 class="fm-h1">Daftar Isi</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list">${tocHtml}</ul>
  </section>

  <section class="fm-page-break">
    <h1 class="fm-h1" style="font-size:14.5pt;">Daftar Tabel</h1>
    <div class="fm-rule" style="margin-bottom:3.5mm;"></div>
    <ul class="toc-list">${lotHtml}</ul>

    <div style="margin-top: 6mm;">
      <h1 class="fm-h1" style="font-size:14.5pt;">Daftar Gambar</h1>
      <div class="fm-rule" style="margin-bottom:3.5mm;"></div>
      <ul class="toc-list">${lofHtml}</ul>
    </div>
  </section>
</body>
</html>`;
}

// =============================================================================
// 3. BODY + BACK COVER CSS & HTML (Calm Arabic Pages + Quiet Back Cover)
// =============================================================================
function buildChapterNamedPagesCss(processedSections) {
  return processedSections.map((sec) => {
    const chLabel = `Bab ${sec.num} · ${sec.tocTitle}`.replace(/"/g, '\\"');
    return `
      @page ch_${sec.num} {
        size: A4 portrait;
        margin: 20mm 18mm 20mm 18mm;
        @top-left {
          content: "Radar POA — Buku Panduan Pengguna";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 7.3pt;
          font-weight: 400;
          color: #6B7280;
          border-bottom: 0.5pt solid #E2E7EE;
          padding-bottom: 2.5mm;
          margin-bottom: 5mm;
          vertical-align: bottom;
        }
        @top-right {
          content: "${chLabel}";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 7.3pt;
          font-weight: 400;
          color: #6B7280;
          border-bottom: 0.5pt solid #E2E7EE;
          padding-bottom: 2.5mm;
          margin-bottom: 5mm;
          vertical-align: bottom;
        }
        @bottom-left {
          content: "Direktorat Pengendalian Operasi Armada · Ditjen PSDKP";
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 7.2pt;
          color: #6B7280;
          border-top: 0.5pt solid #E2E7EE;
          padding-top: 2.5mm;
          vertical-align: top;
        }
        @bottom-right {
          content: counter(page);
          font-family: 'Public Sans', 'Noto Sans', sans-serif;
          font-size: 8pt;
          font-weight: 500;
          color: #374151;
          border-top: 0.5pt solid #E2E7EE;
          padding-top: 2.5mm;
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
          <div class="ch-num">${esc(sec.num)}</div>
        </div>
        <div class="ch-head-col">
          <div class="ch-role">Akses: ${esc(sec.roleTag)}</div>
          <h2 class="ch-title">${esc(sec.heading)}<span class="pdf-anchor"> ${sec.anchor}</span></h2>
          <p class="ch-lead">${esc(sec.lead)}</p>
        </div>
      </header>
      <div class="ch-rule"></div>
      <div class="chapter-body">
        ${sec.processedBody}
      </div>
    </article>
  `).join('\n');

  const backCoverHtml = isPass1 ? '' : `
    <section class="backcover-sheet">
      <div class="bc-line" aria-hidden="true"></div>
      <div class="bc-content">
        <div class="bc-top">
          <img class="bc-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
        </div>

        <div class="bc-center">
          <div class="bc-brand">Radar POA</div>
          <div class="bc-sub">${esc(meta.appSubtitle)}</div>
          <p class="bc-summary">
            Portal konsolidasi strategis Direktorat Pengendalian Operasi Armada yang menghimpun data kinerja lintas unit kerja—SIKAP/PATRA, Nakhoda, Operasi &amp; Pemantauan, serta kesiapan integrasi Sistik &amp; Siaga—menjadi satu layar kendali pimpinan, peta 34 kapal pengawas, dan keluaran naskah dinas resmi.
          </p>
        </div>

        <div class="bc-bottom">
          <div class="bc-rule"></div>
          <div class="bc-unit">${esc(meta.unit)}</div>
          <div class="bc-eselon">${esc(meta.eselon1)} · ${esc(meta.ministry)}</div>
          <div class="bc-addr">${esc(meta.address)}</div>
          <div class="bc-addr">${esc(meta.contact)}</div>
          <div class="bc-ver">${esc(meta.docTitle)} · ${esc(meta.version)} · ${esc(meta.edition)}</div>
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
    @bottom-left { content: none; border: none; }
    @bottom-right { content: none; border: none; }
  }

  body {
    font-size: 8.8pt;
    line-height: 1.6;
    color: var(--body);
  }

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

  /* CHAPTER OPENER — One single signature vertical brass line, weight 500, generous breathing room */
  .chapter-opener {
    display: grid;
    grid-template-columns: 16mm 1fr;
    gap: 5mm;
    align-items: start;
    margin-bottom: 4mm;
    break-after: avoid;
    page-break-after: avoid;
  }
  .ch-num-col {
    border-right: 1.5pt solid var(--accent);
    padding-right: 4mm;
    padding-top: 1mm;
    text-align: right;
  }
  .ch-num {
    font-size: 23pt;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.02em;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
  }
  .ch-role {
    font-size: 7.7pt;
    font-weight: 400;
    color: var(--muted);
    margin-bottom: 1.4mm;
  }
  .ch-title {
    margin: 0 0 1.8mm 0;
    font-size: 16.5pt;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--ink);
  }
  .ch-lead {
    margin: 0;
    font-size: 8.7pt;
    line-height: 1.52;
    color: var(--secondary);
  }
  .ch-rule {
    height: 0.75pt;
    background: var(--hairline-strong);
    margin-bottom: 5.5mm;
    break-after: avoid;
    page-break-after: avoid;
  }

  /* PROSE — Calm, zero inline badge clutter, zero italics */
  .chapter-body p {
    margin: 0 0 3.4mm 0;
    text-align: left;
    orphans: 3;
    widows: 3;
  }
  .chapter-body strong {
    font-weight: 500;
    color: var(--ink);
  }
  .t-em {
    font-weight: 500;
    color: var(--ink);
  }
  .chapter-body ul {
    margin: 0 0 3.8mm 0;
    padding-left: 5mm;
  }
  .chapter-body li {
    margin-bottom: 1.4mm;
  }
  .chapter-body code {
    font-family: var(--font-sans);
    font-size: inherit;
    font-weight: 500;
    color: var(--ink);
    background: none;
    border: none;
    padding: 0;
  }

  /* SUBSECTION H3 — Clean left-aligned tabular code, no extra borders or pipes */
  .sub-h3 {
    display: grid;
    grid-template-columns: 10mm 1fr;
    gap: 2.5mm;
    align-items: baseline;
    margin: 6.5mm 0 2.8mm 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  .sub-code {
    font-size: 9pt;
    font-weight: 500;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .sub-title {
    font-size: 10.8pt;
    font-weight: 500;
    color: var(--ink);
    line-height: 1.3;
  }

  /* STEP LIST — Quiet aligned numbers, zero boxed square badges */
  .step-list {
    list-style: none;
    counter-reset: poastep;
    margin: 0 0 4.2mm 0;
    padding: 0;
  }
  .step-list li {
    counter-increment: poastep;
    position: relative;
    padding-left: 6.5mm;
    margin-bottom: 2.2mm;
    break-inside: avoid;
  }
  .step-list li::before {
    content: counter(poastep) ".";
    position: absolute;
    left: 0;
    top: 0;
    width: 5mm;
    color: var(--muted);
    font-size: 8.5pt;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  /* CALLOUT NOTES — Quiet neutral surface, 1.5pt hairline left, zero outer box borders */
  .meridian-note {
    margin: 4mm 0 4.6mm 0;
    padding: 3.2mm 4.2mm;
    background: var(--surface);
    border-left: 1.6pt solid var(--hairline-strong);
    font-size: 8.3pt;
    line-height: 1.54;
    color: var(--secondary);
    break-inside: avoid;
  }
  .meridian-note.is-warn {
    background: var(--surface);
    border-left-color: var(--accent);
  }
  .meridian-note p:last-child {
    margin-bottom: 0;
  }
  .mn-title {
    font-size: 8.4pt;
    font-weight: 500;
    color: var(--ink);
    margin-bottom: 1.2mm;
  }
  .meridian-note.is-warn .mn-title {
    color: var(--ink);
  }

  /* BOOKTABS TABLES — Quiet, airy, zero heavy chrome */
  .table-block {
    margin: 4.2mm 0 5.2mm 0;
    break-inside: avoid;
  }
  .tbl-cap {
    font-size: 7.9pt;
    font-weight: 400;
    color: var(--secondary);
    margin-bottom: 2mm;
    break-after: avoid;
  }
  .tbl-code {
    font-weight: 500;
    color: var(--ink);
    margin-right: 1.8mm;
  }
  .tbl-code::after {
    content: "—";
    margin-left: 1.8mm;
    color: var(--muted);
    font-weight: 400;
  }
  .ed-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8pt;
    line-height: 1.46;
    border-top: 1pt solid var(--ink);
    border-bottom: 1pt solid var(--ink);
  }
  .ed-table thead { display: table-header-group; }
  .ed-table thead th {
    background: var(--surface);
    color: var(--ink);
    font-weight: 500;
    font-size: 7.8pt;
    text-align: left;
    padding: 1.9mm 2.2mm;
    border-bottom: 0.6pt solid var(--ink);
  }
  .ed-table tbody td {
    padding: 1.75mm 2.2mm;
    border-bottom: 0.45pt solid var(--hairline);
    vertical-align: top;
    color: var(--body);
    font-variant-numeric: tabular-nums;
  }
  .ed-table tbody tr { break-inside: avoid; }
  .ed-table tbody tr:last-child td { border-bottom: none; }
  .t-ctr { text-align: center !important; font-weight: 500; }

  /* FIGURES & DIAGRAMS — Hairline frame, zero drop shadow */
  .figure-block {
    margin: 3.6mm 0 4.8mm 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fig-frame {
    background: #FFFFFF;
    border: 0.6pt solid var(--hairline);
    border-radius: 4px;
    padding: 1.5mm;
  }
  .fig-frame img {
    display: block;
    width: 100%;
    max-height: 92mm;
    object-fit: contain;
    margin: 0 auto;
    border-radius: 2px;
  }
  .fig-frame.is-narrow {
    max-width: 112mm;
    margin: 0 auto;
  }
  .fig-frame.is-narrow img {
    max-height: 82mm;
  }
  .fig-frame.is-popover {
    max-width: 78mm;
    margin: 0 auto;
  }
  .fig-frame.is-popover img {
    max-height: 64mm;
  }
  .diagram-card {
    background: #FFFFFF;
    border: 0.6pt solid var(--hairline);
    border-radius: 4px;
    padding: 2.5mm;
  }
  .diagram-card svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .fig-cap {
    margin-top: 1.8mm;
    font-size: 7.7pt;
    line-height: 1.42;
    color: var(--secondary);
  }
  .fig-code {
    font-weight: 500;
    color: var(--ink);
    margin-right: 1.6mm;
  }
  .fig-code::after {
    content: "—";
    margin-left: 1.6mm;
    color: var(--muted);
    font-weight: 400;
  }

  .fig-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4.5mm;
    align-items: start;
    margin: 3.6mm 0 4.8mm 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fig-pair .figure-block { margin: 0; }
  .fig-pair .fig-frame img {
    max-height: 84mm;
    width: auto;
    max-width: 100%;
  }

  /* CONTACT CARD — Quiet table-like key/value block */
  .contact-card {
    margin: 3.2mm 0 4.5mm 0;
    border-top: 1pt solid var(--ink);
    border-bottom: 1pt solid var(--ink);
    padding: 2mm 0;
    break-inside: avoid;
  }
  .cc-row {
    display: grid;
    grid-template-columns: 32mm 1fr;
    gap: 3mm;
    padding: 1.2mm 2mm;
    border-bottom: 0.4pt solid var(--hairline);
    font-size: 8.1pt;
  }
  .cc-row:last-child { border-bottom: none; }
  .cc-k { font-weight: 500; color: var(--secondary); }
  .cc-v { color: var(--ink); }

  /* Bab 11 balanced fit on 1 page (zero orphan Tabel 6 spill) */
  .chapter-ch_11 .chapter-opener { margin-bottom: 2.5mm; }
  .chapter-ch_11 .ch-rule { margin-bottom: 2.5mm; }
  .chapter-ch_11 .sub-h3 { margin: 2.8mm 0 1.4mm 0; }
  .chapter-ch_11 p { margin-bottom: 1.6mm; font-size: 8pt; line-height: 1.45; }
  .chapter-ch_11 .table-block { margin: 1.6mm 0 2.4mm 0; }
  .chapter-ch_11 .tbl-cap { margin-bottom: 1.2mm; font-size: 7.5pt; }
  .chapter-ch_11 .ed-table { font-size: 7.35pt; line-height: 1.32; }
  .chapter-ch_11 .ed-table thead th { padding: 1.15mm 1.8mm; font-size: 7.25pt; }
  .chapter-ch_11 .ed-table tbody td { padding: 0.95mm 1.8mm; }
  .chapter-ch_11 .contact-card { margin: 1.6mm 0 2.2mm 0; padding: 0.8mm 0; }
  .chapter-ch_11 .cc-row { padding: 0.65mm 1.8mm; font-size: 7.5pt; }

  /* BACK COVER — Calm Admiralty + single vertical brass line, zero radar/grid noise */
  .backcover-sheet {
    page: backcover;
    page-break-before: always;
    break-before: page;
    position: relative;
    width: 210mm;
    height: 297mm;
    background: var(--dark-brand);
    color: #F8FAFC;
    overflow: hidden;
  }
  .bc-line {
    position: absolute;
    left: 18mm;
    top: 0;
    bottom: 0;
    width: 2.2pt;
    background: var(--accent);
  }
  .bc-content {
    height: 297mm;
    padding: 24mm 24mm 22mm 34mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .bc-crest {
    width: 15mm;
    height: 17mm;
    object-fit: contain;
    display: block;
  }
  .bc-brand {
    font-size: 24pt;
    font-weight: 600;
    letter-spacing: -0.025em;
    line-height: 1.05;
    color: #FFFFFF;
  }
  .bc-sub {
    font-size: 10.5pt;
    font-weight: 400;
    color: var(--accent-on-dark);
    margin: 2mm 0 5.5mm 0;
  }
  .bc-summary {
    max-width: 126mm;
    font-size: 8.8pt;
    line-height: 1.68;
    color: #CBD5E1;
    margin: 0;
  }
  .bc-rule {
    height: 0.6pt;
    background: rgba(255, 255, 255, 0.16);
    margin-bottom: 4.5mm;
  }
  .bc-unit {
    font-size: 9pt;
    font-weight: 500;
    color: #FFFFFF;
    margin-bottom: 1mm;
  }
  .bc-eselon {
    font-size: 8pt;
    color: #CBD5E1;
    margin-bottom: 2.2mm;
  }
  .bc-addr {
    font-size: 7.5pt;
    color: #94A3B8;
    line-height: 1.55;
  }
  .bc-ver {
    margin-top: 4mm;
    font-size: 7.4pt;
    color: var(--accent-on-dark);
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
  console.log('[BUILD] Mempersiapkan aset & naskah Radar POA v1.0 (unslop)...');
  const crestUri = extractPsdkpCrestDataUri();
  const rawPhotoUri = extractAuthPhotoDataUri();
  const heroUiUri = imgDataUri('08_overview_map_fleet.png');

  const { processed, tocChapters, tablesList, figuresList } = prepareSections(sections);
  console.log(`[BUILD] Terindeks: ${tocChapters.length} Bab, ${tablesList.length} Tabel, ${figuresList.length} Gambar.`);

  const executablePath = resolveChromiumPath();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

  const tmpCover = path.join(MANUAL_DIR, '.tmp_cover.pdf');
  const tmpFront = path.join(MANUAL_DIR, '.tmp_front.pdf');
  const tmpBodyPass1 = path.join(MANUAL_DIR, '.tmp_body_pass1.pdf');
  const tmpBodyPass2 = path.join(MANUAL_DIR, '.tmp_body_pass2.pdf');

  try {
    console.log('[BUILD] Pre-baking foto personel PSDKP (flat RGB JPEG)...');
    const bakedPhotoUri = await prebakeCoverPhoto(browser, rawPhotoUri);

    console.log('[BUILD] Pass 1: Mengukur nomor halaman eksak seluruh bab, subbab, tabel, & gambar...');
    const pass1Html = buildBodyAndBackCoverHtml(crestUri, processed, true);
    await renderHtmlToPdf(browser, pass1Html, tmpBodyPass1);
    const { map: pageMap, totalPages: bodyPages } = extractAnchorPages(tmpBodyPass1);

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

    console.log('[BUILD] Pass 2: Merender Cover, Pendahuluan, Isi, dan Sampul Belakang...');
    const coverHtml = buildCoverHtml(crestUri, bakedPhotoUri, heroUiUri);
    const frontHtml = buildFrontMatterHtml(tocChapters, tablesList, figuresList, pageMap);
    const pass2Html = buildBodyAndBackCoverHtml(crestUri, processed, false);

    await renderHtmlToPdf(browser, coverHtml, tmpCover);
    await renderHtmlToPdf(browser, frontHtml, tmpFront);
    await renderHtmlToPdf(browser, pass2Html, tmpBodyPass2);

    execFileSync('pdfunite', [tmpCover, tmpFront, tmpBodyPass2, OUT_PDF]);

    const finalText = execFileSync('pdftotext', [OUT_PDF, '-'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024
    });
    const finalPages = finalText.split('\f').length - 1;
    const hasUnresolvedMarkers = /@@[A-Z0-9_]+@@/.test(finalText);
    const hasDoubleQuestion = /\?\?/.test(finalText);
    const hasAmp = /&amp;/.test(finalText);
    const stat = fs.statSync(OUT_PDF);

    console.log(`[DONE] ${OUT_PDF}`);
    console.log(`[STATS] Total halaman: ${finalPages} | Ukuran: ${(stat.size / (1024 * 1024)).toFixed(2)} MB | Anchor: ${hasUnresolvedMarkers ? 'ERR' : '0'} | ?? : ${hasDoubleQuestion ? 'ERR' : '0'} | &amp; : ${hasAmp ? 'ERR' : '0'}`);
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
