/**
 * tests/iku_tv.test.js
 * Priority #3 Verification Suite (Fase 2 R-1 IKU Cut-Off Triwulan & R-2 Mode Layar TV):
 *   1. IkuService auto-seed Master_IKU + TW3 FINAL_LOCKED, & default selection
 *   2. iku_saveCapaian saves DRAFT, calculates %, supersedes prior DRAFT
 *   3. iku_lockTriwulan locks/unlocks, rejects locked edits, enforces DIREKTUR/SUPERADMIN unlock & alasan
 *   4. iku_saveMaster RBAC & adding new IKU
 *   5. dashboard_getOverview attaches ikuSummary without raw Date objects
 *   6. NDPrint._buildOverviewSpec includes Capaian IKU Cut-Off Triwulan table cleanly
 *   7. Playwright visual/layout verification of #overview IKU Panel & #tv Mode TV at 1920x1080 and 1366x768 (zero-scroll)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('/home/pinefeast/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');

function createIkuGasSandbox() {
  const propsStore = new Map();
  const cacheStore = new Map();
  const spreadsheets = new Map();
  const auditLogs = [];
  let seq = 1;

  function makeRange(sheetData, row, col, numRows = 1, numCols = 1) {
    return {
      getValues() {
        const out = [];
        for (let r = 0; r < numRows; r++) {
          const src = sheetData[row - 1 + r] || [];
          const rowOut = [];
          for (let c = 0; c < numCols; c++) {
            const v = src[col - 1 + c];
            rowOut.push(v === undefined ? '' : v);
          }
          out.push(rowOut);
        }
        return out;
      },
      setValues(values) {
        for (let r = 0; r < values.length; r++) {
          const ri = row - 1 + r;
          while (sheetData.length <= ri) sheetData.push([]);
          for (let c = 0; c < values[r].length; c++) {
            sheetData[ri][col - 1 + c] = values[r][c];
          }
        }
        return this;
      },
      clearContent() {
        for (let r = 0; r < numRows; r++) {
          const ri = row - 1 + r;
          if (!sheetData[ri]) continue;
          for (let c = 0; c < numCols; c++) sheetData[ri][col - 1 + c] = '';
        }
        return this;
      },
      setValue(v) {
        const ri = row - 1;
        while (sheetData.length <= ri) sheetData.push([]);
        sheetData[ri][col - 1] = v;
        return this;
      },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setFontColor() { return this; },
      setVerticalAlignment() { return this; },
      setNumberFormat() { return this; }
    };
  }

  function makeSheet(name) {
    const data = [];
    return {
      getName() { return name; },
      getLastRow() {
        let last = 0;
        for (let r = 0; r < data.length; r++) {
          if (data[r] && data[r].some((v) => v !== '' && v !== null && v !== undefined)) last = r + 1;
        }
        return last;
      },
      getLastColumn() { return data[0] ? data[0].length : 0; },
      getDataRange() {
        const lr = Math.max(this.getLastRow(), 1);
        const lc = Math.max(data[0] ? data[0].length : 1, 1);
        return makeRange(data, 1, 1, lr, lc);
      },
      getRange(r, c, nr = 1, nc = 1) { return makeRange(data, r, c, nr, nc); },
      appendRow(arr) { data.push(arr.slice()); },
      setFrozenRows() { return this; },
      setRowHeight() { return this; },
      autoResizeColumn() { return this; },
      _raw: data
    };
  }

  function makeSpreadsheet(id, name) {
    const sheets = new Map();
    const ss = {
      getId() { return id; },
      getName() { return name || id; },
      getSheets() { return Array.from(sheets.values()); },
      getSheetByName(n) { return sheets.get(n) || null; },
      insertSheet(n) {
        const s = makeSheet(n);
        sheets.set(n, s);
        return s;
      },
      deleteSheet(s) { sheets.delete(s.getName()); }
    };
    spreadsheets.set(id, ss);
    return ss;
  }

  makeSpreadsheet('SS-PUSAT-IKU-01', 'RadarPOA_Pusat_DB');
  propsStore.set('PUSAT_SS_ID', 'SS-PUSAT-IKU-01');
  propsStore.set('MASTER_SS_ID', 'SS-PUSAT-IKU-01');
  propsStore.set('LOG_SS_ID', 'SS-PUSAT-IKU-01');

  const sandbox = {
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN,
    Logger: { log() {} },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest() { return [1, 2, 3]; },
      getUuid() { return 'UUIDIKU0000' + String(seq++).padStart(4, '0'); },
      formatDate(d) { return new Date(d).toISOString().substring(0, 10); }
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty: (k) => (propsStore.has(k) ? propsStore.get(k) : null),
          setProperty: (k, v) => propsStore.set(k, String(v)),
          deleteProperty: (k) => propsStore.delete(k)
        };
      }
    },
    CacheService: {
      getScriptCache() {
        return {
          get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
          put: (k, v) => cacheStore.set(k, String(v)),
          getAll: (keys) => {
            const out = {};
            keys.forEach((k) => { if (cacheStore.has(k)) out[k] = cacheStore.get(k); });
            return out;
          },
          putAll: (map) => Object.keys(map).forEach((k) => cacheStore.set(k, String(map[k])))
        };
      }
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} })
    },
    SpreadsheetApp: {
      openById(id) {
        const ss = spreadsheets.get(id);
        if (!ss) throw new Error('Spreadsheet not found: ' + id);
        return ss;
      },
      create(name) { return makeSpreadsheet('SS-NEW-' + (seq++), name); },
      flush() {}
    },
    _requireSession(token) {
      if (token === 'TOK-SA') return { userId: 'USR-SA', role: 'SUPERADMIN', status: 'APPROVED' };
      if (token === 'TOK-DIR') return { userId: 'USR-DIR', role: 'DIREKTUR', status: 'APPROVED' };
      if (token === 'TOK-KADIV') return { userId: 'USR-KD', role: 'KADIV', status: 'APPROVED', divisiId: 'DIV-OPS' };
      if (token === 'TOK-STAF') return { userId: 'USR-ST', role: 'STAF', status: 'APPROVED', divisiId: 'DIV-OPS' };
      throw new Error('UNAUTHORIZED');
    },
    _dashAssertApproved(token) {
      return sandbox._requireSession(token);
    },
    withLock(fn) { return fn(); },
    logAudit(uid, aksi, sheet, rowId, alasan) { auditLogs.push({ uid, aksi, sheet, rowId, alasan }); }
  };

  vm.createContext(sandbox);
  [
    'utils/Constants.js',
    'utils/DateUtil.js',
    'data/SheetAccess.js',
    'services/AggregatorService.js',
    'services/IkuService.js',
    'services/DashboardService.js'
  ].forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  });

  // Override sheetToObjects to inject _rowIndex like SheetAccess normally provides (check if SheetAccess sets _rowIndex)
  const origSheetToObjects = sandbox.sheetToObjects;
  sandbox.sheetToObjects = function (sheet) {
    const arr = origSheetToObjects(sheet);
    arr.forEach((o, idx) => {
      if (!o._rowIndex) o._rowIndex = idx + 2;
    });
    return arr;
  };

  return { vm: sandbox, auditLogs, spreadsheets };
}

function assertNoRawDate(val, pathStr = 'root') {
  assert.equal(val instanceof Date, false, 'Raw Date object forbidden at ' + pathStr);
  if (Array.isArray(val)) {
    val.forEach((v, idx) => assertNoRawDate(v, `${pathStr}[${idx}]`));
  } else if (val && typeof val === 'object') {
    Object.keys(val).forEach((k) => assertNoRawDate(val[k], `${pathStr}.${k}`));
  }
}

test('1. IkuService seeds Master_IKU & TW3 FINAL_LOCKED baseline and defaults to TW3', () => {
  const sb = createIkuGasSandbox();
  const res = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(res.success, true);
  assert.equal(res.data.tahun, 2026);
  assert.equal(res.data.triwulanAktif, 'TW3');
  assert.equal(res.data.statusCutOff, 'FINAL_LOCKED');
  assert.equal(res.data.statusCutOffLabel, 'Terkunci');
  assert.equal(res.data.items.length, 5);
  assert.equal(res.data.items[0].kodeIku, 'IKU-01');
  assertNoRawDate(res.data, 'ikuDashboard');
});

test('2 & 3. iku_saveCapaian, strict lock guard, & iku_lockTriwulan lifecycle', () => {
  const sb = createIkuGasSandbox();

  // Attempting to overwrite already-locked TW3 must fail
  const blockedTw3 = sb.vm.iku_saveCapaian('TOK-KADIV', {
    tahun: 2026,
    triwulan: 'TW3',
    tanggalCutOff: '2026-09-30',
    entries: [{ ikuId: 'IKU-2026-01', realisasi: 88, catatanAnalisis: 'Coba ubah' }]
  });
  assert.equal(blockedTw3.success, false);
  assert.match(blockedTw3.error, /FINAL_LOCKED|dikunci/i);

  // Saving TW4 as DRAFT succeeds & computes PersenCapaian server-side
  const saveTw4 = sb.vm.iku_saveCapaian('TOK-STAF', {
    tahun: 2026,
    triwulan: 'TW4',
    tanggalCutOff: '2026-12-31',
    entries: [
      { ikuId: 'IKU-2026-01', realisasi: 87.3, catatanAnalisis: 'Operasi Desember optimal' },
      { ikuId: 'IKU-2026-02', realisasi: 94.0, catatanAnalisis: 'Kepatuhan tinggi' }
    ]
  });
  assert.equal(saveTw4.success, true);
  assert.equal(saveTw4.data.triwulanAktif, 'TW4');
  assert.equal(saveTw4.data.statusCutOff, 'DRAFT');
  assert.equal(saveTw4.data.items[0].realisasi, 87.3);
  assert.equal(saveTw4.data.items[0].persenCapaian, 97); // 87.3 / 90 * 100 = 97.0

  // Supersede prior DRAFT
  const resavedTw4 = sb.vm.iku_saveCapaian('TOK-STAF', {
    tahun: 2026,
    triwulan: 'TW4',
    tanggalCutOff: '2026-12-31',
    entries: [{ ikuId: 'IKU-2026-01', realisasi: 89.1, catatanAnalisis: 'Revisi akhir TW IV' }]
  });
  assert.equal(resavedTw4.success, true);
  assert.equal(resavedTw4.data.items[0].realisasi, 89.1);
  assert.equal(resavedTw4.data.items[0].persenCapaian, 99);

  // KADIV can lock TW4
  const lockedTw4 = sb.vm.iku_lockTriwulan('TOK-KADIV', { tahun: 2026, triwulan: 'TW4', lock: true });
  assert.equal(lockedTw4.success, true);
  assert.equal(lockedTw4.data.statusCutOff, 'FINAL_LOCKED');

  // Locked TW4 rejects edits
  const blockedTw4 = sb.vm.iku_saveCapaian('TOK-DIR', {
    tahun: 2026,
    triwulan: 'TW4',
    entries: [{ ikuId: 'IKU-2026-01', realisasi: 90 }]
  });
  assert.equal(blockedTw4.success, false);

  // KADIV cannot unlock TW4
  const denyUnlockKadiv = sb.vm.iku_lockTriwulan('TOK-KADIV', {
    tahun: 2026, triwulan: 'TW4', lock: false, alasan: 'Mau revisi angka'
  });
  assert.equal(denyUnlockKadiv.success, false);
  assert.match(denyUnlockKadiv.error, /FORBIDDEN/);

  // DIREKTUR must provide reason >= 5 chars
  const denyNoReason = sb.vm.iku_lockTriwulan('TOK-DIR', {
    tahun: 2026, triwulan: 'TW4', lock: false, alasan: 'abc'
  });
  assert.equal(denyNoReason.success, false);

  // DIREKTUR unlocks with valid reason, allowing edit
  const unlocked = sb.vm.iku_lockTriwulan('TOK-DIR', {
    tahun: 2026, triwulan: 'TW4', lock: false, alasan: 'Koreksi hasil verifikasi inspektorat'
  });
  assert.equal(unlocked.success, true);
  assert.equal(unlocked.data.statusCutOff, 'DRAFT');

  const editedAfter = sb.vm.iku_saveCapaian('TOK-KADIV', {
    tahun: 2026,
    triwulan: 'TW4',
    entries: [{ ikuId: 'IKU-2026-01', realisasi: 90, catatanAnalisis: 'Terkoreksi' }]
  });
  assert.equal(editedAfter.success, true);
  assert.equal(editedAfter.data.items[0].persenCapaian, 100);
});

test('4. iku_saveMaster enforces RBAC and adds new indicator cleanly', () => {
  const sb = createIkuGasSandbox();
  const denied = sb.vm.iku_saveMaster('TOK-STAF', {
    tahun: 2026, kodeIku: 'IKU-06', namaIku: 'Tes', targetTw3: 80
  });
  assert.equal(denied.success, false);
  assert.match(denied.error, /FORBIDDEN/);

  const added = sb.vm.iku_saveMaster('TOK-KADIV', {
    tahun: 2026,
    triwulan: 'TW3',
    kodeIku: 'IKU-06',
    namaIku: 'Cakupan Pemantauan Rumpon Legal',
    satuan: '%',
    targetTw1: 70, targetTw2: 75, targetTw3: 80, targetTw4: 85
  });
  assert.equal(added.success, true);
  assert.equal(added.data.items.length, 6);
  assert.equal(added.data.items[5].kodeIku, 'IKU-06');
});

test('5 & 6. dashboard_getOverview includes ikuSummary and NDPrint renders IKU table without raw tokens', () => {
  const sb = createIkuGasSandbox();
  const ov = sb.vm.dashboard_getOverview('TOK-DIR', { mode: 'monthly', month: 9, year: 2026 });
  assert.equal(ov.success, true);
  assert.ok(ov.data.ikuSummary);
  assert.equal(ov.data.ikuSummary.triwulanAktif, 'TW3');
  assertNoRawDate(ov.data.ikuSummary, 'overview.ikuSummary');

  const printHtml = fs.readFileSync(path.join(ROOT, 'html/Script_Print.html'), 'utf8');
  const scriptMatch = printHtml.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  const printVm = {
    console,
    APP_OV: { lastData: ov.data },
    APP: { filter: { mode: 'monthly', month: 9, year: 2026 }, user: { role: 'DIREKTUR', nama: 'Direktur' } },
    _rcCanAccess: () => true
  };
  printVm.globalThis = printVm;
  vm.createContext(printVm);
  vm.runInContext(scriptMatch[1], printVm, { filename: 'html/Script_Print.html' });

  const spec = printVm.NDPrint._helpers.buildOverviewSpec(['ringkasan', 'iku_triwulan'], {});
  assert.ok(spec);
  const allTables = (spec.inlineTables || []).concat(spec.appendices || []);
  const ikuTable = allTables.find((t) => /Indikator Kinerja Utama/i.test(t.title));
  assert.ok(ikuTable, 'Tabel IKU Cut-Off Triwulan harus ada pada spec cetak');
  assert.equal(ikuTable.rows.length, 5);

  const rendered = printVm.NDPrint.buildHtml(spec, {
    docType: 'laporan_ringkas',
    tanggal: '2026-09-30',
    withLogo: false
  });
  assert.match(rendered, /Indeks Kinerja Operasi Armada \(IKOA\)/);
  assert.equal(/\b[A-Z]{2,}_[A-Z0-9_]+\b/.test(rendered.replace(/style="[^"]*"/g, '')), false);
});

test('7. Playwright: Overview IKU Panel & #tv Mode Layar TV zero-scroll at 1920x1080 and 1366x768', async () => {
  const sb = createIkuGasSandbox();
  const ov = sb.vm.dashboard_getOverview('TOK-DIR', { mode: 'monthly', month: 9, year: 2026 });

  let html = fs.readFileSync(path.join(ROOT, 'html/Index.html'), 'utf8');
  html = html.replace(/<\?!=?\s*html_include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, target) => {
    return fs.readFileSync(path.join(ROOT, target + '.html'), 'utf8');
  });

  const mockScript = `<script>
    (function() {
      var OV = ${JSON.stringify(ov)};
      var IKU_TW4 = ${JSON.stringify(sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026, triwulan: 'TW4' }))};
      function makeRunner(cbOk, cbErr) {
        var r = {
          withSuccessHandler: function(fn) { return makeRunner(fn, cbErr); },
          withFailureHandler: function(fn) { return makeRunner(cbOk, fn); },
          auth_getSessionInfo: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { userId: 'USR-DIR', nama: 'Direktur POA', email: 'direktur.poa@kkp.go.id', role: 'DIREKTUR', status: 'APPROVED' } }); }, 5); },
          auth_getPendingApprovals: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          app_getSyncState: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { txVersion: '1', unreadNotif: 0, queueCount: 0, lastTxMetadata: { timestamp: new Date().toISOString(), sheet: 'Pusat' } } }); }, 5); },
          notifikasi_getRingkasan: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { unreadCount: 0, divisiBelumMelapor: null } }); }, 5); },
          master_getKapalList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getKawasanList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getWppList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getOpsiJenis: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          utils_getCartoKey: function() { setTimeout(function(){ cbOk && cbOk(''); }, 5); },
          dashboard_getOverview: function() { setTimeout(function(){ cbOk && cbOk(OV); }, 10); },
          radar_getExecutiveDashboard: function() { setTimeout(function(){ cbOk && cbOk(OV); }, 10); },
          iku_getDashboard: function(tok, params) {
            setTimeout(function() {
              if (params && params.triwulan === 'TW4') cbOk && cbOk(IKU_TW4);
              else cbOk && cbOk({ success: true, data: OV.data.ikuSummary });
            }, 10);
          }
        };
        return r;
      }
      window.google = { script: { run: makeRunner(null, null) } };
      try { sessionStorage.setItem('radarpoa_token', 'DEMO_DIR_TOKEN'); } catch (e) {}
    })();
  </script>`;
  html = html.replace('</head>', mockScript + '\n</head>');

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();

    await page.addInitScript(() => {
      sessionStorage.setItem('radarpoa_token', 'DEMO_DIR_TOKEN');
      localStorage.setItem('radarpoa_token', 'DEMO_DIR_TOKEN');
    });

    await page.goto(`http://127.0.0.1:${port}/#overview`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#ov-iku-grid .iku-row', { timeout: 10000 });

    const ikuRowsCount = await page.locator('#ov-iku-grid .iku-row:not(.iku-row-more)').count();
    assert.equal(ikuRowsCount, 4);
    const badgeText = await page.textContent('#ov-iku-status-badge');
    assert.match(badgeText, /TW III.*Terkunci/i);

    // Click "Lihat semua 5 indikator" -> detail modal lists all 5 seeded indicators
    await page.click('#btn-ov-iku-detail');
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden) #iku-d-tbody tr', { timeout: 5000 });
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 5);
    await page.click('#modal-iku-detail .iku-d-foot button:has-text("Tutup")');

    // Switch TW III -> TW IV on Overview
    await page.click('#ov-iku-tw-tabs button[data-tw="TW4"]');
    await page.waitForTimeout(150);
    const tw4Badge = await page.textContent('#ov-iku-status-badge');
    assert.match(tw4Badge, /TW IV/i);

    // Enter Mode TV at 1920x1080
    await page.click('#btn-enter-tv-mode');
    await page.waitForSelector('#tv-shell', { timeout: 5000 });
    await page.waitForTimeout(250);

    const check1080 = await page.evaluate(() => ({
      hasTvClass: document.body.classList.contains('tv-mode'),
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      clock: (document.getElementById('tv-clock-wib') || {}).textContent || '',
      kpiCount: document.querySelectorAll('#tv-kpi-row .tv-kpi-card').length,
      ikuCount: document.querySelectorAll('#tv-iku-list .tv-iku-item').length,
      mapRect: document.getElementById('ov-map').getBoundingClientRect()
    }));
    assert.equal(check1080.hasTvClass, true);
    assert.ok(check1080.scrollH <= check1080.innerH, `1920x1080 scrollHeight (${check1080.scrollH}) must fit innerHeight (${check1080.innerH})`);
    assert.ok(check1080.scrollW <= check1080.innerW, `1920x1080 horizontal overflow detected`);
    assert.match(check1080.clock, /WIB$/);
    assert.equal(check1080.kpiCount, 4);
    assert.equal(check1080.ikuCount, 5);
    assert.ok(check1080.mapRect.width > 300 && check1080.mapRect.height > 200);

    // Resize to 1366x768 (standard laptop/HD TV) and verify zero-scroll
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(200);
    const check768 = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth
    }));
    assert.ok(check768.scrollH <= check768.innerH, `1366x768 scrollHeight (${check768.scrollH}) must fit innerHeight (${check768.innerH})`);
    assert.ok(check768.scrollW <= check768.innerW, `1366x768 horizontal overflow detected`);

    // Exit Mode TV cleanly
    await page.click('#btn-exit-tv-mode');
    await page.waitForSelector('#ov-iku-section', { timeout: 5000 });
    const afterExitTv = await page.evaluate(() => document.body.classList.contains('tv-mode'));
    assert.equal(afterExitTv, false);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
