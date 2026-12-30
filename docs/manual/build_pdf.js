/**
 * docs/manual/build_pdf.js
 * Generator Buku Panduan Pengguna Radar POA v1.0 (2026) — Two-Pass Chromium PDF.
 *
 * Berada dalam satu keluarga mutu kebersihan dengan panduan PATRA dan Nakhoda,
 * namun dengan identitas visual tersendiri milik Radar POA:
 *  - Sampul Depan: split vertikal (88 mm Deep Admiralty #0B2239 | garis vertikal penuh
 *    3 pt Maritime Brass #B4761F y=0..297mm | 121 mm putih bersih #FFFFFF dengan fade lembut
 *    foto personel PSDKP + 2 tangkapan layar UI Radar POA bertumpuk tanpa bingkai palsu).
 *  - Pendahuluan 3 halaman lapang: Daftar Isi (i), Daftar Tabel (ii), Daftar Gambar (iii).
 *  - Isi: tipografi Public Sans 9,6 pt lapang (margin 22 mm x 20 mm), pembuka bab 1 baris
 *    (01 | Judul Bab), tabel booktabs terbuka bertint halus (#F1F5F9), tanpa diagram SVG
 *    kotak-panah, tangkapan layar 2x Retina lebar penuh, dan sampul belakang simetris
 *    bergaris vertikal #B4761F di sisi kiri.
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

const { meta, sections } = require('./content/sections');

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
 * Pre-bake foto personel PSDKP ke canvas RGB solid #FFFFFF dengan fade lembut
 * di sisi bawah sehingga menyatu mulus ke bidang putih kanan tanpa soft-mask banding.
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

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (W - dw) * 0.5;
      const dy = (H - dh) * 0.14;

      ctx.save();
      ctx.globalAlpha = 0.20;
      ctx.filter = 'grayscale(100%) contrast(1.06)';
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();

      const wash = ctx.createLinearGradient(0, 0, 0, H);
      wash.addColorStop(0.0, 'rgba(255, 255, 255, 0.08)');
      wash.addColorStop(0.50, 'rgba(255, 255, 255, 0.45)');
      wash.addColorStop(0.84, 'rgba(255, 255, 255, 0.94)');
      wash.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, W, H);

      return canvas.toDataURL('image/jpeg', 0.92);
    }, rawPhotoDataUri);
  } finally {
    await page.close();
  }
}

/**
 * Pre-bake pola naval minimalis khusus halaman isi (berbeda dari cover):
 * Kuadran busur derajat navigasi (0°–90° azimuth protractor) dengan garis haluan,
 * tanda derajat 5°/15°, serta pola ombak/gelombang geometris naval minimalis di pojok
 * kiri atas (96 mm x 96 mm), memudar mulus secara radial ke putih murni (#FFFFFF).
 */
async function prebakeInteriorCornerPattern(browser) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  try {
    return await page.evaluate(() => {
      const S = 1000; // ~265 DPI untuk area 96mm x 96mm
      const canvas = document.createElement('canvas');
      canvas.width = S;
      canvas.height = S;
      const ctx = canvas.getContext('2d');

      const pat = document.createElement('canvas');
      pat.width = S;
      pat.height = S;
      const pctx = pat.getContext('2d');

      // 1. Minimalist stylized naval wave-crest lines (crisp nautical parallel arcs / sea ripples)
      const waveSpacing = 56;
      pctx.strokeStyle = 'rgba(11, 34, 57, 0.14)';
      pctx.lineWidth = 1.6;
      for (let row = 0; row < 16; row++) {
        const yBase = row * waveSpacing + 18;
        pctx.beginPath();
        for (let x = -40; x <= S + 40; x += 10) {
          // Crisp minimalist naval wave (gentle asymmetric swell)
          const phase = (x / 112) * Math.PI * 2 + (row % 2) * Math.PI;
          const y = yBase + Math.sin(phase) * 9.5 - Math.cos(phase * 2) * 1.8;
          if (x === -40) pctx.moveTo(x, y);
          else pctx.lineTo(x, y);
        }
        pctx.stroke();
      }

      // 2. Naval Azimuth / Compass Bearing Quadrant radiating from top-left (0, 0)
      const radii = [165, 290, 420, 560, 710, 860];
      radii.forEach((r, idx) => {
        pctx.beginPath();
        pctx.arc(0, 0, r, 0, Math.PI / 2);
        pctx.strokeStyle = idx === 2 || idx === 4
          ? 'rgba(11, 34, 57, 0.22)'
          : 'rgba(11, 34, 57, 0.12)';
        pctx.lineWidth = idx === 2 ? 2.0 : 1.3;
        if (idx === 1 || idx === 3) pctx.setLineDash([7, 10]);
        else pctx.setLineDash([]);
        pctx.stroke();
      });
      pctx.setLineDash([]);

      // 3. Precision 5-degree & 15-degree naval azimuth bearing ticks on two protractor rings
      for (let deg = 0; deg <= 90; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const isMajor = deg % 15 === 0;
        const isMid45 = deg === 45;

        // Inner azimuth ring ticks (r = 420)
        const rIn1 = isMajor ? 396 : 408;
        const rOut1 = 420;
        pctx.beginPath();
        pctx.moveTo(Math.cos(rad) * rIn1, Math.sin(rad) * rIn1);
        pctx.lineTo(Math.cos(rad) * rOut1, Math.sin(rad) * rOut1);
        pctx.strokeStyle = isMid45 ? 'rgba(180, 118, 31, 0.42)' : (isMajor ? 'rgba(11, 34, 57, 0.24)' : 'rgba(11, 34, 57, 0.14)');
        pctx.lineWidth = isMajor ? 1.8 : 1.1;
        pctx.stroke();

        // Outer azimuth ring ticks (r = 710)
        const rIn2 = isMajor ? 684 : 696;
        const rOut2 = 710;
        pctx.beginPath();
        pctx.moveTo(Math.cos(rad) * rIn2, Math.sin(rad) * rIn2);
        pctx.lineTo(Math.cos(rad) * rOut2, Math.sin(rad) * rOut2);
        pctx.strokeStyle = isMid45 ? 'rgba(180, 118, 31, 0.34)' : (isMajor ? 'rgba(11, 34, 57, 0.20)' : 'rgba(11, 34, 57, 0.12)');
        pctx.lineWidth = isMajor ? 1.6 : 1.0;
        pctx.stroke();
      }

      // 4. Clean naval bearing rays (15°, 30°, 45°, 60°, 75°) + minimalist compass pointer along 45°
      [15, 30, 45, 60, 75].forEach((deg) => {
        const rad = (deg * Math.PI) / 180;
        const isCourse = deg === 45;
        pctx.beginPath();
        pctx.moveTo(Math.cos(rad) * 110, Math.sin(rad) * 110);
        pctx.lineTo(Math.cos(rad) * 860, Math.sin(rad) * 860);
        pctx.strokeStyle = isCourse ? 'rgba(180, 118, 31, 0.30)' : 'rgba(11, 34, 57, 0.11)';
        pctx.lineWidth = isCourse ? 1.8 : 1.1;
        pctx.stroke();
      });

      // Subtle naval compass diamond marker at 45° on r=290 & r=560
      [290, 560].forEach((r, idx) => {
        const rad = Math.PI / 4;
        const cx = Math.cos(rad) * r;
        const cy = Math.sin(rad) * r;
        const sz = idx === 0 ? 11 : 8;
        pctx.save();
        pctx.translate(cx, cy);
        pctx.rotate(rad);
        pctx.beginPath();
        pctx.moveTo(sz * 1.4, 0);
        pctx.lineTo(0, sz * 0.65);
        pctx.lineTo(-sz * 1.4, 0);
        pctx.lineTo(0, -sz * 0.65);
        pctx.closePath();
        pctx.fillStyle = idx === 0 ? 'rgba(180, 118, 31, 0.32)' : 'rgba(11, 34, 57, 0.22)';
        pctx.fill();
        pctx.restore();
      });

      // 5. Silky radial fade so opacity stays low and dissolves seamlessly into pure white #FFFFFF
      pctx.globalCompositeOperation = 'destination-in';
      const mask = pctx.createRadialGradient(0, 0, 40, 0, 0, S * 0.90);
      mask.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
      mask.addColorStop(0.32, 'rgba(0, 0, 0, 0.56)');
      mask.addColorStop(0.62, 'rgba(0, 0, 0, 0.26)');
      mask.addColorStop(0.84, 'rgba(0, 0, 0, 0.06)');
      mask.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      pctx.fillStyle = mask;
      pctx.fillRect(0, 0, S, S);

      // Composite onto opaque pure white #FFFFFF (zero PDF soft-mask banding)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, S, S);
      ctx.drawImage(pat, 0, 0);

      return canvas.toDataURL('image/jpeg', 0.94);
    });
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

    let subIdx = 0;
    html = html.replace(
      /<h3\s+id="([^"]+)"\s+data-toc-code="([^"]+)"\s+data-toc-title="([^"]+)">([\s\S]*?)<\/h3>/g,
      (_, id, code, tocTitle, inner) => {
        subIdx += 1;
        const anc = `@@SUB_${sec.num}_${subIdx}@@`;
        chEntry.subs.push({ code, title: tocTitle, id, anchor: anc });
        return `<h3 id="${id}" class="sub-h3"><span class="sub-code">${esc(code)}</span> ${inner}<span class="pdf-anchor"> ${anc}</span></h3>`;
      }
    );

    let tblCount = 0;
    html = html.replace(
      /<div class="table-block" data-table-title="([^"]+)">([\s\S]*?)(<div class="tbl-cap"><span class="tbl-code">([^<]+)<\/span>)/g,
      (full, tTitle, mid, capPrefix, tblCode) => {
        tblCount += 1;
        const anc = `@@TBL_${sec.num}_${tblCount}@@`;
        tablesList.push({ code: tblCode.trim().replace(/\.$/, ''), title: tTitle, anchor: anc });
        return `<div class="table-block" data-table-title="${esc(tTitle)}">${mid}${capPrefix}<span class="pdf-anchor"> ${anc}</span>`;
      }
    );

    let figCount = 0;
    html = html.replace(
      /<div class="figure-block" data-figure-title="([^"]+)">([\s\S]*?)(<div class="fig-cap"><span class="fig-code">([^<]+)<\/span>)/g,
      (full, fTitle, mid, capPrefix, figCode) => {
        figCount += 1;
        const anc = `@@FIG_${sec.num}_${figCount}@@`;
        figuresList.push({ code: figCode.trim().replace(/\.$/, ''), title: fTitle, anchor: anc });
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
    <link href="https://fonts.googleapis.com/css2?family=Public+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap" rel="stylesheet">
  `;
}

const SHARED_CSS = `
  :root {
    --navy: #0B2239;
    --brass: #B4761F;
    --brass-light: #DFAD5C;
    --ink: #1E293B;
    --heading: #0B2239;
    --muted: #64748B;
    --subtle: #94A3B8;
    --tint: #F1F5F9;
    --soft-bg: #F8FAFC;
    --line: #E2E8F0;
    --font-sans: 'Public Sans', 'Noto Sans', 'Liberation Sans', -apple-system, BlinkMacSystemFont, sans-serif;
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
// 1. COVER HTML — Vertical Split Family (88mm Navy | 3pt Vertical Brass | 121mm White)
// =============================================================================
function buildCoverHtml(crestUri, bakedPhotoUri, backShotUri, frontShotUri) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
${buildFontsHead()}
<style>
  ${SHARED_CSS}
  @page { size: A4 portrait; margin: 0; }
  html, body { width: 210mm; height: 297mm; overflow: hidden; background: #FFFFFF; }

  .cover {
    width: 210mm;
    height: 297mm;
    display: flex;
    flex-direction: row;
    overflow: hidden;
  }

  /* Left dark panel: 88mm Deep Admiralty #0B2239 */
  .cover-left {
    position: relative;
    width: 88mm;
    height: 297mm;
    background: var(--navy);
    color: #FFFFFF;
    padding: 20mm 11mm 17mm 13mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-shrink: 0;
    overflow: hidden;
  }
  .naval-pattern {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 0;
  }
  .cover-left > *:not(.naval-pattern) {
    position: relative;
    z-index: 2;
  }

  .cover-inst {
    display: flex;
    align-items: center;
    gap: 3.5mm;
  }
  .cover-crest {
    width: 13mm;
    height: 14.6mm;
    object-fit: contain;
    display: block;
    flex-shrink: 0;
  }
  .cover-inst-txt {
    font-size: 7.4pt;
    line-height: 1.42;
    color: #CBD5E1;
  }
  .cover-inst-txt strong {
    display: block;
    color: #FFFFFF;
    font-weight: 700;
    font-size: 7.8pt;
  }

  .cover-main {
    margin-top: -10mm;
  }
  .cover-kicker {
    font-size: 8.8pt;
    font-weight: 600;
    color: var(--brass-light);
    margin-bottom: 3mm;
  }
  .cover-title {
    margin: 0 0 3.5mm 0;
    font-size: 36pt;
    font-weight: 800;
    line-height: 0.96;
    letter-spacing: -0.03em;
    color: #FFFFFF;
  }
  .cover-sub {
    margin: 0 0 5.5mm 0;
    font-size: 11.5pt;
    font-weight: 500;
    line-height: 1.35;
    color: #E2E8F0;
  }
  .cover-desc {
    margin: 0;
    font-size: 8.5pt;
    line-height: 1.58;
    color: #94A3B8;
  }

  .cover-left-foot {
    font-size: 8.2pt;
    font-weight: 500;
    color: #CBD5E1;
    border-top: 0.5pt solid rgba(255, 255, 255, 0.16);
    padding-top: 4mm;
  }

  /* Continuous full-height vertical Maritime Brass line */
  .cover-vline {
    width: 3pt;
    height: 297mm;
    background: var(--brass);
    flex-shrink: 0;
  }

  /* Right clean white panel: soft photo fade + 2 crisp stepped bare screenshots */
  .cover-right {
    position: relative;
    flex: 1;
    height: 297mm;
    background: #FFFFFF;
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
    height: 152mm;
    z-index: 1;
  }
  .cover-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .cover-right-top {
    position: relative;
    z-index: 2;
    padding: 20mm 13mm 0 12mm;
    text-align: right;
    font-size: 8pt;
    line-height: 1.45;
    color: var(--muted);
  }
  .cover-right-top strong {
    display: block;
    color: var(--navy);
    font-weight: 700;
  }

  .cover-stage {
    position: relative;
    z-index: 3;
    padding: 0 10mm 0 11mm;
    margin-top: 22mm;
  }
  .cover-shot-back {
    width: 91mm;
    display: block;
    margin-left: auto;
    border-radius: 5px;
    border: 0.6pt solid #E2E8F0;
    box-shadow: 0 10px 26px rgba(11, 34, 57, 0.10), 0 2px 6px rgba(11, 34, 57, 0.05);
  }
  .cover-shot-front {
    position: relative;
    z-index: 4;
    width: 94mm;
    display: block;
    margin-right: auto;
    margin-top: -18mm;
    border-radius: 5px;
    border: 0.6pt solid #CBD5E1;
    box-shadow: 0 16px 36px rgba(11, 34, 57, 0.15), 0 3px 8px rgba(11, 34, 57, 0.07);
  }

  .cover-right-foot {
    position: relative;
    z-index: 3;
    padding: 0 13mm 17mm 12mm;
  }
  .cover-right-foot-inner {
    border-top: 0.6pt solid var(--line);
    padding-top: 3.5mm;
    display: flex;
    justify-content: space-between;
    font-size: 8pt;
    color: var(--muted);
  }
</style>
</head>
<body>
  <div class="cover">
    <aside class="cover-left">
      <!-- Minimalist naval hydrographic chart & compass-arc pattern -->
      <svg class="naval-pattern" viewBox="0 0 332 1122" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <!-- Repeating fine nautical chart crosshair & rhumb-line tile -->
          <pattern id="naval-chart-tile" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M 28 24.5 L 28 31.5 M 24.5 28 L 31.5 28" stroke="#FFFFFF" stroke-opacity="0.085" stroke-width="0.7"/>
            <path d="M 0 56 L 56 0" stroke="#FFFFFF" stroke-opacity="0.028" stroke-width="0.6"/>
            <circle cx="0" cy="0" r="0.9" fill="#FFFFFF" fill-opacity="0.08"/>
            <circle cx="56" cy="0" r="0.9" fill="#FFFFFF" fill-opacity="0.08"/>
            <circle cx="0" cy="56" r="0.9" fill="#FFFFFF" fill-opacity="0.08"/>
            <circle cx="56" cy="56" r="0.9" fill="#FFFFFF" fill-opacity="0.08"/>
          </pattern>
        </defs>

        <!-- Base minimalist naval coordinate field -->
        <rect x="0" y="0" width="332" height="1122" fill="url(#naval-chart-tile)"/>

        <!-- Precision meridian bearing ticks along the right edge beside the vertical brass line -->
        <g stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="0.75">
          <line x1="322" y1="80" x2="332" y2="80"/>
          <line x1="326" y1="120" x2="332" y2="120"/>
          <line x1="322" y1="160" x2="332" y2="160"/>
          <line x1="326" y1="200" x2="332" y2="200"/>
          <line x1="322" y1="240" x2="332" y2="240"/>
          <line x1="326" y1="280" x2="332" y2="280"/>
          <line x1="322" y1="320" x2="332" y2="320"/>
          <line x1="326" y1="360" x2="332" y2="360"/>
          <line x1="322" y1="400" x2="332" y2="400"/>
          <line x1="326" y1="440" x2="332" y2="440"/>
          <line x1="322" y1="480" x2="332" y2="480"/>
          <line x1="326" y1="520" x2="332" y2="520"/>
          <line x1="322" y1="560" x2="332" y2="560"/>
          <line x1="326" y1="600" x2="332" y2="600"/>
          <line x1="322" y1="640" x2="332" y2="640"/>
          <line x1="326" y1="680" x2="332" y2="680"/>
          <line x1="322" y1="720" x2="332" y2="720"/>
          <line x1="326" y1="760" x2="332" y2="760"/>
          <line x1="322" y1="800" x2="332" y2="800"/>
          <line x1="326" y1="840" x2="332" y2="840"/>
          <line x1="322" y1="880" x2="332" y2="880"/>
          <line x1="326" y1="920" x2="332" y2="920"/>
          <line x1="322" y1="960" x2="332" y2="960"/>
          <line x1="326" y1="1000" x2="332" y2="1000"/>
          <line x1="322" y1="1040" x2="332" y2="1040"/>
        </g>

        <!-- Minimalist naval compass-rose arc geometry anchored at bottom-left -->
        <g fill="none" stroke="#FFFFFF">
          <circle cx="24" cy="905" r="142" stroke-opacity="0.09" stroke-width="0.9"/>
          <circle cx="24" cy="905" r="196" stroke-opacity="0.075" stroke-width="0.85" stroke-dasharray="3,6"/>
          <circle cx="24" cy="905" r="252" stroke-opacity="0.06" stroke-width="0.8"/>
          <!-- Clean cardinal bearing rays -->
          <line x1="24" y1="709" x2="24" y2="1101" stroke-opacity="0.08" stroke-width="0.7"/>
          <line x1="-20" y1="905" x2="276" y2="905" stroke-opacity="0.08" stroke-width="0.7"/>
          <line x1="24" y1="905" x2="202" y2="727" stroke-opacity="0.065" stroke-width="0.7"/>
          <line x1="24" y1="905" x2="202" y2="1083" stroke-opacity="0.065" stroke-width="0.7"/>
          <!-- Fine 15-degree tick marks on compass ring r=142 -->
          <g stroke-opacity="0.16" stroke-width="0.8">
            <line x1="24" y1="758" x2="24" y2="768"/>
            <line x1="60.7" y1="767.8" x2="58.1" y2="777.5"/>
            <line x1="95" y1="782" x2="90" y2="790.7"/>
            <line x1="124.4" y1="804.6" x2="117.3" y2="811.7"/>
            <line x1="147" y1="834" x2="138.3" y2="839"/>
            <line x1="161.2" y1="868.3" x2="151.5" y2="870.9"/>
            <line x1="166" y1="905" x2="156" y2="905"/>
            <line x1="161.2" y1="941.7" x2="151.5" y2="939.1"/>
            <line x1="147" y1="976" x2="138.3" y2="971"/>
            <line x1="124.4" y1="1005.4" x2="117.3" y2="998.3"/>
          </g>
        </g>

        <!-- Minimalist hydrographic wave-contour lines sweeping calmly across upper-mid zone -->
        <g fill="none" stroke="#FFFFFF" stroke-opacity="0.065" stroke-width="0.85">
          <path d="M -20 228 C 72 204, 152 252, 238 228 C 280 216, 310 212, 344 222"/>
          <path d="M -20 250 C 72 226, 152 274, 238 250 C 280 238, 310 234, 344 244"/>
          <path d="M -20 272 C 72 248, 152 296, 238 272 C 280 260, 310 256, 344 266"/>
        </g>

        <!-- Quiet Maritime Brass micro-reticle accents (2 subtle nautical waypoints) -->
        <g stroke="#DFAD5C" stroke-opacity="0.34" stroke-width="0.85" fill="none">
          <circle cx="24" cy="905" r="4"/>
          <circle cx="166" cy="905" r="2.2" fill="#DFAD5C" fill-opacity="0.34"/>
          <path d="M 275 232 L 285 232 M 280 227 L 280 237"/>
        </g>
      </svg>

      <div class="cover-inst">
        <img class="cover-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
        <div class="cover-inst-txt">
          <strong>Direktorat Pengendalian Operasi Armada</strong>
          Ditjen PSDKP, Kementerian Kelautan dan Perikanan
        </div>
      </div>

      <div class="cover-main">
        <div class="cover-kicker">${esc(meta.docTitle)}</div>
        <h1 class="cover-title">RADAR<br>POA</h1>
        <p class="cover-sub">${esc(meta.appSubtitle)}</p>
        <p class="cover-desc">Panduan praktis pemantauan 34 kapal pengawas, 20 pangkalan PSDKP, capaian IKU, rincian 8 domain, dan cetak naskah dinas resmi.</p>
      </div>

      <div class="cover-left-foot">${esc(meta.version)}, ${esc(meta.year)}</div>
    </aside>

    <div class="cover-vline" aria-hidden="true"></div>

    <main class="cover-right">
      <div class="cover-photo">
        <img src="${bakedPhotoUri}" alt="Personel PSDKP">
      </div>

      <div class="cover-right-top">
        <strong>${esc(meta.edition)}</strong>
        Panduan Operasional
      </div>

      <div class="cover-stage">
        <img class="cover-shot-back" src="${backShotUri}" alt="Ikhtisar Radar POA">
        <img class="cover-shot-front" src="${frontShotUri}" alt="Peta Gelar Armada Radar POA">
      </div>

      <div class="cover-right-foot">
        <div class="cover-right-foot-inner">
          <span>${esc(meta.unit)}</span>
          <span>${esc(meta.year)}</span>
        </div>
      </div>
    </main>
  </div>
</body>
</html>`;
}

// =============================================================================
// 2. FRONT MATTER CSS & HTML — 3 Spacious Pages (i Daftar Isi, ii Daftar Tabel, iii Daftar Gambar)
// =============================================================================
function buildFrontCss(cornerPatternUri) {
  return `
  ${SHARED_CSS}
  @page {
    size: A4 portrait;
    margin: 22mm 20mm 22mm 20mm;
    @top-left-corner {
      content: "";
      background-image: url("${cornerPatternUri}");
      background-size: 96mm 96mm;
      background-position: 0 0;
      background-repeat: no-repeat;
    }
    @left-top {
      content: "";
      background-image: url("${cornerPatternUri}");
      background-size: 96mm 96mm;
      background-position: 0 -22mm;
      background-repeat: no-repeat;
    }
    @top-left {
      content: "Buku Panduan Pengguna Radar POA";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #94A3B8;
      padding-bottom: 8.5mm;
      margin-bottom: 0;
      vertical-align: bottom;
      background-image:
        linear-gradient(to bottom, transparent 15.8mm, #E2E8F0 15.8mm, #E2E8F0 16.0mm, transparent 16.0mm),
        url("${cornerPatternUri}");
      background-size: 100% 100%, 96mm 96mm;
      background-position: 0 0, -20mm 0;
      background-repeat: no-repeat, no-repeat;
    }
    @top-right {
      content: "Edisi 2026, Versi 1.0";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #94A3B8;
      padding-bottom: 8.5mm;
      margin-bottom: 0;
      vertical-align: bottom;
      background-image: linear-gradient(to bottom, transparent 15.8mm, #E2E8F0 15.8mm, #E2E8F0 16.0mm, transparent 16.0mm);
      background-size: 100% 100%;
      background-repeat: no-repeat;
    }
    @bottom-left {
      content: "Direktorat Pengendalian Operasi Armada, Ditjen PSDKP";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #64748B;
      border-top: 0.45pt solid #E2E8F0;
      padding-top: 3mm;
      vertical-align: top;
    }
    @bottom-right {
      content: counter(page, lower-roman);
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 8.5pt;
      font-weight: 700;
      color: #0B2239;
      border-top: 1.6pt solid #B4761F;
      padding-top: 2.5mm;
      vertical-align: top;
      min-width: 14mm;
      text-align: right;
    }
  }
  .page-corner-feather {
    position: fixed;
    top: 0;
    left: 0;
    width: 76mm;
    height: 74mm;
    background-image: url("${cornerPatternUri}");
    background-size: 96mm 96mm;
    background-position: -20mm -22mm;
    background-repeat: no-repeat;
    pointer-events: none;
    z-index: -1;
  }

  .fm-break { page-break-before: always; break-before: page; }

  .fm-title {
    margin: 0 0 2.5mm 0;
    font-size: 16.5pt;
    font-weight: 700;
    color: var(--heading);
    letter-spacing: -0.02em;
    display: flex;
    align-items: center;
    gap: 3mm;
  }
  .fm-tick {
    display: inline-block;
    width: 2.2pt;
    height: 14pt;
    background: var(--brass);
    flex-shrink: 0;
  }
  .fm-rule {
    height: 0.6pt;
    background: var(--line);
    margin-bottom: 6mm;
  }

  .toc-list {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .toc-ch {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    margin-top: 2.8mm;
    break-inside: avoid;
  }
  .toc-ch:first-child { margin-top: 0; }
  .toc-ch-num {
    width: 6.5mm;
    font-weight: 700;
    font-size: 9pt;
    color: var(--brass);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .toc-ch-title {
    font-weight: 600;
    font-size: 9pt;
    color: var(--heading);
  }
  .toc-dots {
    flex: 1;
    border-bottom: 0.65pt dotted #CBD5E1;
    margin: 0 2.5mm;
    transform: translateY(-2.5px);
    min-width: 8mm;
  }
  .toc-pg {
    font-weight: 600;
    font-size: 8.8pt;
    color: var(--heading);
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
    margin-top: 0.85mm;
    break-inside: avoid;
  }
  .toc-sub-code {
    width: 8mm;
    font-size: 8.2pt;
    font-weight: 500;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .toc-sub-title {
    font-size: 8.3pt;
    color: #475569;
  }
  .toc-sub .toc-pg {
    font-weight: 400;
    font-size: 8.2pt;
    color: var(--muted);
  }

  .idx-row {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    padding: 1.55mm 0;
    line-height: 1.38;
    break-inside: avoid;
  }
  .idx-code {
    width: 19mm;
    font-size: 8.3pt;
    font-weight: 600;
    color: var(--brass);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .idx-title {
    font-size: 8.4pt;
    color: var(--ink);
  }
  .idx-row .toc-pg {
    font-weight: 500;
    font-size: 8.3pt;
    color: var(--heading);
  }
  .idx-list-compact .idx-row {
    padding: 0.95mm 0;
  }
`;
}

function buildFrontMatterHtml(tocChapters, tablesList, figuresList, pageMap, cornerPatternUri) {
  const pg = (anchor) => (pageMap && pageMap[anchor] ? String(pageMap[anchor]) : '00');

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
<style>${buildFrontCss(cornerPatternUri)}</style>
</head>
<body>
  <div class="page-corner-feather" aria-hidden="true"></div>
  <section>
    <h1 class="fm-title"><span class="fm-tick"></span>Daftar Isi</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list">${tocHtml}</ul>
  </section>

  <section class="fm-break">
    <h1 class="fm-title"><span class="fm-tick"></span>Daftar Tabel</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list">${lotHtml}</ul>
  </section>

  <section class="fm-break">
    <h1 class="fm-title"><span class="fm-tick"></span>Daftar Gambar</h1>
    <div class="fm-rule"></div>
    <ul class="toc-list idx-list-compact">${lofHtml}</ul>
  </section>
</body>
</html>`;
}

// =============================================================================
// 3. BODY + BACK COVER CSS & HTML — Airy, Crisp, Uncluttered Monograph
// =============================================================================
function buildBodyAndBackCoverHtml(crestUri, processedSections, isPass1, cornerPatternUri) {
  const chaptersHtml = processedSections.map((sec) => `
    <article class="chapter ${sec.pageBreakBefore ? 'ch-break' : ''}" id="ch-${sec.id}">
      <h2 class="ch-heading">
        <span class="ch-num">${esc(sec.num)}</span>
        <span class="ch-tick" aria-hidden="true"></span>
        <span class="ch-title-text">${esc(sec.heading)}<span class="pdf-anchor"> ${sec.anchor}</span></span>
      </h2>
      <div class="ch-rule"></div>
      <div class="chapter-body">
        ${sec.processedBody}
      </div>
    </article>
  `).join('\n');

  const backCoverHtml = isPass1 ? '' : `
    <section class="backcover">
      <svg class="bc-pattern" viewBox="0 0 794 1122" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="bc-naval-tile" width="64" height="64" patternUnits="userSpaceOnUse">
            <path d="M 32 28.5 L 32 35.5 M 28.5 32 L 35.5 32" stroke="#FFFFFF" stroke-opacity="0.065" stroke-width="0.7"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="794" height="1122" fill="url(#bc-naval-tile)"/>
        <g fill="none" stroke="#FFFFFF">
          <circle cx="715" cy="960" r="190" stroke-opacity="0.07" stroke-width="0.9"/>
          <circle cx="715" cy="960" r="270" stroke-opacity="0.055" stroke-width="0.85" stroke-dasharray="3,6"/>
          <circle cx="715" cy="960" r="350" stroke-opacity="0.045" stroke-width="0.8"/>
        </g>
        <g fill="none" stroke="#FFFFFF" stroke-opacity="0.055" stroke-width="0.85">
          <path d="M 60 220 C 240 190, 420 250, 600 220 C 680 206, 745 204, 810 218"/>
          <path d="M 60 244 C 240 214, 420 274, 600 244 C 680 230, 745 228, 810 242"/>
        </g>
      </svg>
      <div class="bc-vline" aria-hidden="true"></div>
      <div class="bc-inner">
        <div></div>
        <div class="bc-center">
          <img class="bc-crest" src="${crestUri}" alt="Logo Ditjen PSDKP">
          <div class="bc-brand">RADAR POA</div>
          <div class="bc-sub">${esc(meta.appSubtitle)}</div>
          <div class="bc-dash"></div>
          <p class="bc-desc">Panduan penggunaan internal untuk lingkungan Direktorat Pengendalian Operasi Armada, Ditjen PSDKP. ${esc(meta.version)}, ${esc(meta.edition)}.</p>
        </div>
        <div class="bc-foot">
          <div class="bc-foot-unit">${esc(meta.unit)}</div>
          <div class="bc-foot-addr">${esc(meta.eselon1)} · ${esc(meta.address)}</div>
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
  ${SHARED_CSS}

  @page {
    size: A4 portrait;
    margin: 22mm 20mm 22mm 20mm;
    @top-left-corner {
      content: "";
      background-image: url("${cornerPatternUri}");
      background-size: 96mm 96mm;
      background-position: 0 0;
      background-repeat: no-repeat;
    }
    @left-top {
      content: "";
      background-image: url("${cornerPatternUri}");
      background-size: 96mm 96mm;
      background-position: 0 -22mm;
      background-repeat: no-repeat;
    }
    @top-left {
      content: "Buku Panduan Pengguna Radar POA";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #94A3B8;
      padding-bottom: 8.5mm;
      margin-bottom: 0;
      vertical-align: bottom;
      background-image:
        linear-gradient(to bottom, transparent 15.8mm, #E2E8F0 15.8mm, #E2E8F0 16.0mm, transparent 16.0mm),
        url("${cornerPatternUri}");
      background-size: 100% 100%, 96mm 96mm;
      background-position: 0 0, -20mm 0;
      background-repeat: no-repeat, no-repeat;
    }
    @top-right {
      content: "Edisi 2026, Versi 1.0";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #94A3B8;
      padding-bottom: 8.5mm;
      margin-bottom: 0;
      vertical-align: bottom;
      background-image: linear-gradient(to bottom, transparent 15.8mm, #E2E8F0 15.8mm, #E2E8F0 16.0mm, transparent 16.0mm);
      background-size: 100% 100%;
      background-repeat: no-repeat;
    }
    @bottom-left {
      content: "Direktorat Pengendalian Operasi Armada, Ditjen PSDKP";
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 7.8pt;
      color: #64748B;
      border-top: 0.45pt solid #E2E8F0;
      padding-top: 3mm;
      vertical-align: top;
    }
    @bottom-right {
      content: counter(page);
      font-family: 'Public Sans', 'Noto Sans', sans-serif;
      font-size: 8.6pt;
      font-weight: 700;
      color: #0B2239;
      border-top: 1.6pt solid #B4761F;
      padding-top: 2.5mm;
      vertical-align: top;
      min-width: 14mm;
      text-align: right;
    }
  }

  @page backcover {
    size: A4 portrait;
    margin: 0;
    @top-left-corner { content: none; background: none; }
    @left-top { content: none; background: none; }
    @top-left { content: none; border: none; background: none; }
    @top-right { content: none; border: none; }
    @bottom-left { content: none; border: none; }
    @bottom-right { content: none; border: none; }
  }

  .page-corner-feather {
    position: fixed;
    top: 0;
    left: 0;
    width: 76mm;
    height: 74mm;
    background-image: url("${cornerPatternUri}");
    background-size: 96mm 96mm;
    background-position: -20mm -22mm;
    background-repeat: no-repeat;
    pointer-events: none;
    z-index: -1;
  }

  body {
    font-size: 9.5pt;
    line-height: 1.65;
    color: var(--ink);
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

  /* SINGLE-LINE CHAPTER HEADING — Clean, effortless, zero multi-column widget clutter */
  .ch-heading {
    margin: 0 0 2.8mm 0;
    display: flex;
    align-items: baseline;
    gap: 3mm;
    font-size: 15.5pt;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: var(--heading);
    break-after: avoid;
    page-break-after: avoid;
  }
  .ch-num {
    color: var(--brass);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .ch-tick {
    display: inline-block;
    width: 1.6pt;
    height: 12pt;
    background: var(--brass);
    align-self: center;
    flex-shrink: 0;
  }
  .ch-rule {
    height: 0.6pt;
    background: var(--line);
    margin-bottom: 5.5mm;
    break-after: avoid;
    page-break-after: avoid;
  }

  /* PROSE */
  .chapter-body p {
    margin: 0 0 3.8mm 0;
    orphans: 3;
    widows: 3;
  }
  .chapter-body strong {
    font-weight: 600;
    color: var(--heading);
  }

  /* SUBSECTION H3 — Single clean line flush with prose */
  .sub-h3 {
    margin: 7mm 0 2.8mm 0;
    font-size: 10.8pt;
    font-weight: 600;
    line-height: 1.32;
    color: var(--heading);
    break-after: avoid;
    page-break-after: avoid;
  }
  .sub-code {
    color: var(--brass);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin-right: 1.8mm;
  }

  /* STEP LIST — Clean numbered list */
  .step-list {
    margin: 0 0 4.5mm 0;
    padding-left: 5.5mm;
  }
  .step-list li {
    margin-bottom: 2mm;
    padding-left: 1mm;
    break-inside: avoid;
  }
  .step-list li::marker {
    color: var(--brass);
    font-weight: 600;
  }

  /* QUIET NOTE BOX — Single subtle accent left border, generous padding */
  .note-box {
    margin: 4.5mm 0 5mm 0;
    padding: 3.4mm 4.5mm;
    background: var(--soft-bg);
    border-left: 2pt solid var(--navy);
    font-size: 8.9pt;
    line-height: 1.58;
    color: #334155;
    break-inside: avoid;
  }
  .note-box.is-warn {
    border-left-color: var(--brass);
  }
  .note-box p {
    margin: 0;
  }

  /* OPEN-SIDED BOOKTABS TABLES — Distinct from PATRA (solid green) & Nakhoda (solid charcoal) */
  .table-block {
    margin: 5mm 0 6mm 0;
    break-inside: avoid;
  }
  .ed-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.5pt;
    line-height: 1.5;
    border-top: 1.2pt solid var(--navy);
    border-bottom: 1.2pt solid var(--navy);
  }
  .ed-table thead { display: table-header-group; }
  .ed-table thead th {
    background: var(--tint);
    color: var(--navy);
    font-weight: 600;
    font-size: 8.3pt;
    text-align: left;
    padding: 2.4mm 2.8mm;
    border-bottom: 0.7pt solid var(--navy);
  }
  .ed-table tbody td {
    padding: 2.2mm 2.8mm;
    border-bottom: 0.45pt solid var(--line);
    vertical-align: top;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .ed-table tbody tr { break-inside: avoid; }
  .ed-table tbody tr:last-child td { border-bottom: none; }
  .t-ctr { text-align: center !important; }

  .tbl-cap {
    margin-top: 2.2mm;
    text-align: center;
    font-size: 8.2pt;
    font-style: italic;
    color: var(--muted);
  }
  .tbl-code {
    font-style: normal;
    font-weight: 700;
    color: var(--brass);
    margin-right: 1mm;
  }

  /* CRISP FULL-WIDTH SCREENSHOTS — Zero padding mat, zero drop shadow */
  .figure-block {
    margin: 5mm 0 6mm 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .shot {
    display: block;
    width: 100%;
    max-height: 112mm;
    object-fit: contain;
    margin: 0 auto;
    border: 0.65pt solid var(--line);
    border-radius: 5px;
    background: #FFFFFF;
  }
  .shot.is-popover {
    width: auto;
    max-width: 78mm;
    max-height: 70mm;
  }
  .shot.is-portrait {
    width: auto;
    max-width: 100mm;
    max-height: 98mm;
  }
  .fig-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5mm;
    align-items: start;
  }
  .fig-pair .shot {
    width: auto;
    max-width: 100%;
    max-height: 96mm;
  }

  .fig-cap {
    margin-top: 2.4mm;
    text-align: center;
    font-size: 8.2pt;
    font-style: italic;
    color: var(--muted);
  }
  .fig-code {
    font-style: normal;
    font-weight: 700;
    color: var(--brass);
    margin-right: 1mm;
  }

  /* CONTACT CARD (clean single left bar like PATRA/Nakhoda) */
  .contact-card {
    margin: 4mm 0 5.5mm 0;
    background: var(--soft-bg);
    border-left: 2.2pt solid var(--brass);
    padding: 3.5mm 4.8mm;
    break-inside: avoid;
  }
  .cc-row {
    display: grid;
    grid-template-columns: 32mm 1fr;
    gap: 3mm;
    padding: 1.3mm 0;
    font-size: 8.8pt;
    line-height: 1.48;
  }
  .cc-k { font-weight: 600; color: var(--heading); }
  .cc-v { color: var(--ink); }

  /* BACK COVER — Centered Deep Admiralty + Full-Height Left Vertical Brass Line */
  .backcover {
    page: backcover;
    page-break-before: always;
    break-before: page;
    position: relative;
    z-index: 10;
    width: 210mm;
    height: 297mm;
    background: var(--navy);
    color: #FFFFFF;
    overflow: hidden;
  }
  .bc-vline {
    position: absolute;
    left: 16mm;
    top: 0;
    bottom: 0;
    width: 3pt;
    background: var(--brass);
    z-index: 3;
  }
  .bc-pattern {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 1;
  }
  .bc-inner {
    position: relative;
    z-index: 2;
    height: 297mm;
    padding: 24mm 24mm 20mm 32mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
  }
  .bc-center {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .bc-crest {
    width: 18mm;
    height: 20.4mm;
    object-fit: contain;
    margin-bottom: 6mm;
  }
  .bc-brand {
    font-size: 27pt;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    line-height: 1.05;
  }
  .bc-sub {
    font-size: 11pt;
    font-weight: 400;
    color: #CBD5E1;
    margin-top: 2.5mm;
  }
  .bc-dash {
    width: 30mm;
    height: 1.8pt;
    background: var(--brass);
    margin: 6.5mm auto;
  }
  .bc-desc {
    max-width: 116mm;
    font-size: 8.8pt;
    line-height: 1.65;
    color: #94A3B8;
    margin: 0;
  }
  .bc-foot {
    border-top: 0.5pt solid rgba(255, 255, 255, 0.16);
    padding-top: 4.5mm;
  }
  .bc-foot-unit {
    font-size: 8.8pt;
    font-weight: 600;
    color: #FFFFFF;
    margin-bottom: 1.2mm;
  }
  .bc-foot-addr {
    font-size: 7.8pt;
    color: #94A3B8;
  }
</style>
</head>
<body>
  <div class="page-corner-feather" aria-hidden="true"></div>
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
  console.log('[BUILD] Mempersiapkan buku panduan Radar POA v1.0...');
  const crestUri = extractPsdkpCrestDataUri();
  const rawPhotoUri = extractAuthPhotoDataUri();
  const backShotUri = imgDataUri('03_overview_top.png');
  const frontShotUri = imgDataUri('08_overview_map_fleet.png');

  const { processed, tocChapters, tablesList, figuresList } = prepareSections(sections);
  console.log(`[BUILD] Terindeks: ${tocChapters.length} Bab, ${tablesList.length} Tabel, ${figuresList.length} Gambar.`);

  const executablePath = resolveChromiumPath();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

  const tmpCover = path.join(MANUAL_DIR, '.tmp_cover.pdf');
  const tmpFront = path.join(MANUAL_DIR, '.tmp_front.pdf');
  const tmpBodyPass1 = path.join(MANUAL_DIR, '.tmp_body_pass1.pdf');
  const tmpBodyPass2 = path.join(MANUAL_DIR, '.tmp_body_pass2.pdf');

  try {
    const bakedPhotoUri = await prebakeCoverPhoto(browser, rawPhotoUri);
    const cornerPatternUri = await prebakeInteriorCornerPattern(browser);

    const pass1Html = buildBodyAndBackCoverHtml(crestUri, processed, true, cornerPatternUri);
    await renderHtmlToPdf(browser, pass1Html, tmpBodyPass1);
    const { map: pageMap, totalPages: bodyPages } = extractAnchorPages(tmpBodyPass1);

    const unresolved = [];
    for (const ch of tocChapters) {
      if (!pageMap[ch.anchor]) unresolved.push(ch.anchor);
      for (const s of ch.subs) if (!pageMap[s.anchor]) unresolved.push(s.anchor);
    }
    for (const t of tablesList) if (!pageMap[t.anchor]) unresolved.push(t.anchor);
    for (const f of figuresList) if (!pageMap[f.anchor]) unresolved.push(f.anchor);
    if (unresolved.length > 0) {
      throw new Error('Anchor tidak ditemukan di Pass 1: ' + unresolved.join(', '));
    }
    console.log(`[BUILD] Pass 1 selesai: ${bodyPages} halaman isi, 0 anchor hilang.`);

    const coverHtml = buildCoverHtml(crestUri, bakedPhotoUri, backShotUri, frontShotUri);
    const frontHtml = buildFrontMatterHtml(tocChapters, tablesList, figuresList, pageMap, cornerPatternUri);
    const pass2Html = buildBodyAndBackCoverHtml(crestUri, processed, false, cornerPatternUri);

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
    if (hasUnresolvedMarkers) throw new Error('Anchor @@ masih muncul pada PDF final!');
  } finally {
    await browser.close();
    for (const f of [tmpCover, tmpFront, tmpBodyPass1, tmpBodyPass2]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
})();
