/**
 * tests/iku_external.test.js
 * Verifikasi Integrasi Live Read-Only IKU dari `Capaian Kinerja 2026.xlsx` (`1eC4pYxFfACznqNEsyGT9Br63SnrGrrYp`):
 *   1. Baca file .xlsx asli via mock DriveApp + Utilities.unzip + OOXML parser pure-JS
 *   2. Verifikasi 17 IKU resmi, pembersihan NBSP, angka koma Indonesia, target per TW1..TW4, & nol Date mentah
 *   3. Write RPC (iku_saveCapaian/iku_saveMaster/iku_lockTriwulan) menolak mutasi saat mode read-only aktif
 *   4. Simulasi kolom CAPAIAN terisi: kalkulasi %, warna status, rata-rata, & auto-select TW terbaru terisi
 *   5. AdminService satellite status untuk IKU_SS_ID & NDPrint bebas token ALL_CAPS_UNDERSCORE
 *   6. Playwright E2E: #overview (17 IKU, filter chip, tombol Buka Sumber/Segarkan) & #tv zero-scroll 1920x1080/1366x768
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('/home/pinefeast/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const REAL_IKU_XLSX = '/home/pinefeast/.gemini/antigravity/brain/1845d250-7e3f-43ed-8390-3176cb518add/scratch/capaian_kinerja_2026.xlsx';
const REAL_IKU_ID = '1eC4pYxFfACznqNEsyGT9Br63SnrGrrYp';

function unzipRealIkuEntries(overrideEntriesFn) {
  const py = `
import zipfile, json
out = {}
with zipfile.ZipFile(${JSON.stringify(REAL_IKU_XLSX)}) as z:
    for n in z.namelist():
        if n.endswith('.xml') or n.endswith('.rels'):
            out[n] = z.read(n).decode('utf-8')
print(json.dumps(out))
`;
  const entries = JSON.parse(execFileSync('python3', ['-c', py], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }));
  if (overrideEntriesFn) overrideEntriesFn(entries);
  return entries;
}

function createExternalIkuSandbox(opts = {}) {
  const propsStore = new Map();
  const cacheStore = new Map();
  const spreadsheets = new Map();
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
      setValue(v) {
        const ri = row - 1;
        while (sheetData.length <= ri) sheetData.push([]);
        sheetData[ri][col - 1] = v;
        return this;
      },
      clearContent() { return this; },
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
      getName: () => name,
      getLastRow() {
        for (let r = data.length - 1; r >= 0; r--) {
          if ((data[r] || []).some((v) => v !== '' && v !== undefined && v !== null)) return r + 1;
        }
        return 0;
      },
      getLastColumn() {
        let maxC = 0;
        for (let r = 0; r < data.length; r++) {
          const row = data[r] || [];
          for (let c = row.length - 1; c >= 0; c--) {
            if (row[c] !== '' && row[c] !== undefined && row[c] !== null) {
              maxC = Math.max(maxC, c + 1);
              break;
            }
          }
        }
        return maxC;
      },
      getRange: (r, c, nr, nc) => makeRange(data, r, c, nr, nc),
      getDataRange() { return makeRange(data, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      setFrozenRows() {},
      autoResizeColumns() {},
      appendRow(arr) { data.push(arr.slice()); }
    };
  }

  function makeSpreadsheet(id, name) {
    const sheets = new Map();
    return {
      getId: () => id,
      getName: () => name,
      getSheets: () => Array.from(sheets.values()),
      getSheetByName: (n) => sheets.get(n) || null,
      insertSheet: (n) => { const s = makeSheet(n); sheets.set(n, s); return s; },
      deleteSheet: (s) => sheets.delete(s.getName())
    };
  }

  const masterSs = makeSpreadsheet('SS-MASTER', 'RadarPOA_Master_DB');
  const pusatSs = makeSpreadsheet('SS-PUSAT', 'RadarPOA_Pusat_DB');
  spreadsheets.set('SS-MASTER', masterSs);
  spreadsheets.set('SS-PUSAT', pusatSs);
  propsStore.set('MASTER_SS_ID', 'SS-MASTER');
  propsStore.set('PUSAT_SS_ID', 'SS-PUSAT');

  const entries = opts.entries || unzipRealIkuEntries();
  const fakeZipMarker = { __isIkuZip: true, entries };

  const sandbox = {
    console, Date, Math, Number, String, Boolean, Array, Object, JSON, RegExp, Error, parseFloat, parseInt, isNaN,
    Logger: { log() {} },
    Session: { getScriptTimeZone: () => 'Asia/Jakarta' },
    Utilities: {
      getUuid: () => 'ext-' + (seq++),
      formatDate: (d, tz, fmt) => {
        const dt = d instanceof Date ? d : new Date(d);
        if (fmt === 'yyyy-MM-dd HH:mm:ss') return dt.toISOString().slice(0, 19).replace('T', ' ');
        return dt.toISOString().slice(0, 10);
      },
      unzip: (blob) => {
        const src = (blob && blob.__entries) || entries;
        return Object.keys(src).map((name) => ({
          getName: () => name,
          getDataAsString: () => src[name]
        }));
      }
    },
    DriveApp: {
      getFileById(id) {
        if (id !== REAL_IKU_ID) throw new Error('File not found: ' + id);
        return {
          getName: () => 'Capaian Kinerja 2026.xlsx',
          getLastUpdated: () => new Date('2026-12-07T04:00:00Z'),
          getBlob: () => ({
            __entries: entries,
            copyBlob: () => ({
              __entries: entries,
              setContentType: () => fakeZipMarker
            })
          })
        };
      }
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propsStore.has(k) ? propsStore.get(k) : null),
        setProperty: (k, v) => propsStore.set(k, String(v)),
        deleteProperty: (k) => propsStore.delete(k)
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
        put: (k, v) => cacheStore.set(k, String(v)),
        remove: (k) => cacheStore.delete(k),
        getAll: (keys) => {
          const out = {};
          keys.forEach((k) => { if (cacheStore.has(k)) out[k] = cacheStore.get(k); });
          return out;
        },
        putAll: (map) => Object.keys(map).forEach((k) => cacheStore.set(k, String(map[k])))
      })
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: {
      openById(id) {
        if (id === REAL_IKU_ID) {
          throw new Error('Operation not supported for Office file (.xlsx)');
        }
        const ss = spreadsheets.get(id);
        if (!ss) throw new Error('Spreadsheet not found: ' + id);
        return ss;
      },
      create: (name) => makeSpreadsheet('SS-NEW-' + (seq++), name),
      flush() {}
    },
    _requireSession(token) {
      if (token === 'TOK-SA') return { userId: 'USR-SA', role: 'SUPERADMIN', status: 'APPROVED' };
      if (token === 'TOK-DIR') return { userId: 'USR-DIR', role: 'DIREKTUR', status: 'APPROVED' };
      if (token === 'TOK-KADIV') return { userId: 'USR-KD', role: 'KADIV', status: 'APPROVED', divisiId: 'DIV-OPS' };
      if (token === 'TOK-STAF') return { userId: 'USR-ST', role: 'STAF', status: 'APPROVED', divisiId: 'DIV-OPS' };
      throw new Error('UNAUTHORIZED');
    },
    _dashAssertApproved(token) { return sandbox._requireSession(token); },
    assertScope(session, allowedRoles) {
      if (!session || allowedRoles.indexOf(session.role) === -1) throw new Error('FORBIDDEN');
    },
    withLock: (fn) => fn(),
    logAudit() {},
    _auditLog() {}
  };

  vm.createContext(sandbox);
  [
    'utils/Constants.js',
    'utils/DateUtil.js',
    'data/SheetAccess.js',
    'services/AggregatorService.js',
    'services/IkuService.js',
    'services/DashboardService.js',
    'services/AdminService.js'
  ].forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  });

  // Override fakeZipMarker.entries lookup dynamically so unzip works smoothly
  fakeZipMarker.__entries = entries;

  return { vm: sandbox, propsStore, cacheStore };
}

function assertNoRawDate(val, p = 'root') {
  assert.equal(val instanceof Date, false, 'Raw Date forbidden at ' + p);
  if (Array.isArray(val)) val.forEach((v, i) => assertNoRawDate(v, `${p}[${i}]`));
  else if (val && typeof val === 'object') Object.keys(val).forEach((k) => assertNoRawDate(val[k], `${p}.${k}`));
}

test('1 & 2. Read-only .xlsx parsing: 17 IKU, koma Indonesia, target TW1-TW4, nol Date, & guard write RPC', () => {
  const sb = createExternalIkuSandbox();

  // TW4 check
  const tw4 = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026, triwulan: 'TW4' });
  assert.equal(tw4.success, true, tw4.error);
  assertNoRawDate(tw4.data, 'tw4');
  assert.equal(tw4.data.isReadOnly, true);
  assert.equal(tw4.data.sourceFileId, REAL_IKU_ID);
  assert.equal(tw4.data.sourceSheetName, 'Level 2');
  assert.equal(tw4.data.totalIku, 17);
  assert.equal(tw4.data.ditargetkanCount, 17);
  assert.equal(tw4.data.terisiCount, 0);

  const byKode = Object.fromEntries(tw4.data.items.map((x) => [x.kodeIku, x]));
  assert.equal(byKode['IKU-03'].targetTw4, 92.25);
  assert.equal(byKode['IKU-04'].targetTw4, 95.25);
  assert.equal(byKode['IKU-07'].targetTw4, 77.5);
  assert.equal(byKode['IKU-11'].targetTw4, 81.5);
  assert.equal(byKode['IKU-12'].targetTw4, 88.2);
  // Ensure NBSP \u00A0 cleaned
  assert.equal(byKode['IKU-11'].namaIku.indexOf('\u00A0'), -1);

  // Target counts per TW: TW1=7, TW2=10, TW3=10, TW4=17
  const counts = Object.fromEntries(tw4.data.availableTriwulan.map((t) => [t.triwulan, t.targetCount]));
  assert.deepEqual(counts, { TW1: 7, TW2: 10, TW3: 10, TW4: 17 });

  // TW1 check: non-targeted items have targetTw === null
  const tw1 = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026, triwulan: 'TW1' });
  assert.equal(tw1.data.ditargetkanCount, 7);
  const tw1Map = Object.fromEntries(tw1.data.items.map((x) => [x.kodeIku, x]));
  assert.equal(tw1Map['IKU-06'].hasTarget, false);
  assert.equal(tw1Map['IKU-06'].targetTw, null);
  assert.equal(tw1Map['IKU-07'].targetTw, 77.5);

  // Write RPCs must refuse modification in read-only mode
  const errSaveCap = sb.vm.iku_saveCapaian('TOK-DIR', {
    tahun: 2026, triwulan: 'TW1', entries: [{ ikuId: 'IKU-2026-01', realisasi: 100 }]
  });
  assert.equal(errSaveCap.success, false);
  assert.match(errSaveCap.error, /baca-saja/i);

  const errSaveMaster = sb.vm.iku_saveMaster('TOK-SA', { tahun: 2026, kodeIku: 'IKU-99', namaIku: 'Test' });
  assert.equal(errSaveMaster.success, false);
  assert.match(errSaveMaster.error, /baca-saja/i);

  const errLock = sb.vm.iku_lockTriwulan('TOK-DIR', { tahun: 2026, triwulan: 'TW1', lock: true });
  assert.equal(errLock.success, false);
  assert.match(errLock.error, /baca-saja/i);
});

test('3. Simulasi file .xlsx dengan kolom CAPAIAN TW1 terisi: % capaian, statusWarna, & auto-select TW', () => {
  const filledEntries = unzipRealIkuEntries((entries) => {
    let xml = entries['xl/worksheets/sheet1.xml'];
    // Inject CAPAIAN TW1 on rows 7, 8, 9 (cols I7=100, I8=80, I9=85) inside sheet1.xml
    xml = xml.replace(
      /(<row\b[^>]*r="7"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="I7"><v>100</v></c>$3'
    ).replace(
      /(<row\b[^>]*r="8"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="I8"><v>80</v></c>$3'
    ).replace(
      /(<row\b[^>]*r="9"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="I9"><v>60</v></c>$3'
    );
    entries['xl/worksheets/sheet1.xml'] = xml;
  });

  const sb = createExternalIkuSandbox({ entries: filledEntries });
  const auto = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(auto.success, true);
  assert.equal(auto.data.triwulanAktif, 'TW1'); // auto-picked TW1 since it has filled capaian
  assert.equal(auto.data.terisiCount, 3);
  assert.equal(auto.data.tercapaiCount, 2); // 100/100=100% (ok), 80/83=96.4% (ok)
  assert.equal(auto.data.kritisCount, 1);   // 60/89=67.4% (crit)
  const map = Object.fromEntries(auto.data.items.map((x) => [x.kodeIku, x]));
  assert.equal(map['IKU-01'].persenCapaian, 100);
  assert.equal(map['IKU-01'].statusWarna, 'ok');
  assert.equal(map['IKU-02'].persenCapaian, 96.4);
  assert.equal(map['IKU-03'].persenCapaian, 67.4);
  assert.equal(map['IKU-03'].statusWarna, 'crit');
});

test('4. AdminService satellite status IKU_SS_ID & NDPrint bebas raw token', () => {
  const sb = createExternalIkuSandbox();
  const sat = sb.vm.admin_getSatelliteConfig('TOK-SA');
  assert.equal(sat.success, true);
  const ikuDef = sat.data.items.find((x) => x.key === 'IKU_SS_ID');
  assert.ok(ikuDef);
  assert.equal(ikuDef.connected, true);
  assert.match(ikuDef.spreadsheetName, /Capaian Kinerja 2026\.xlsx.*Excel Read-Only/);

  const ov = sb.vm.dashboard_getOverview('TOK-DIR', { mode: 'monthly', month: 12, year: 2026 });
  assert.equal(ov.success, true);
  assert.equal(ov.data.ikuSummary.totalIku, 17);

  const printHtml = fs.readFileSync(path.join(ROOT, 'html/Script_Print.html'), 'utf8');
  const scriptMatch = printHtml.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  const printVm = {
    console,
    APP_OV: { lastData: ov.data },
    APP: { filter: { mode: 'monthly', month: 12, year: 2026 }, user: { role: 'DIREKTUR', nama: 'Direktur' } },
    _rcCanAccess: () => true
  };
  printVm.globalThis = printVm;
  vm.createContext(printVm);
  vm.runInContext(scriptMatch[1], printVm, { filename: 'html/Script_Print.html' });

  const spec = printVm.NDPrint._helpers.buildOverviewSpec(['ringkasan', 'iku_triwulan'], {});
  const allTables = (spec.inlineTables || []).concat(spec.appendices || []);
  const ikuTbl = allTables.find((t) => /Indikator Kinerja Utama/i.test(t.title));
  assert.ok(ikuTbl);
  assert.equal(ikuTbl.rows.length, 17);
  const htmlOut = printVm.NDPrint.buildHtml(spec, { docType: 'laporan_ringkas', tanggal: '2026-12-07', withLogo: false });
  assert.match(htmlOut, /Capaian Kinerja 2026\.xlsx/);
  assert.equal(/\b[A-Z]{2,}_[A-Z0-9_]+\b/.test(htmlOut.replace(/style="[^"]*"/g, '')), false);
});

test('5. Playwright E2E: #overview 17 IKU (TW1/TW4 switcher + tombol read-only) & #tv zero-scroll', async () => {
  const sb = createExternalIkuSandbox();
  const ov = sb.vm.dashboard_getOverview('TOK-DIR', { mode: 'monthly', month: 12, year: 2026 });
  const tw1 = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026, triwulan: 'TW1' });
  const tw4 = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026, triwulan: 'TW4' });

  let html = fs.readFileSync(path.join(ROOT, 'html/Index.html'), 'utf8');
  html = html.replace(/<\?!=?\s*html_include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, target) => {
    return fs.readFileSync(path.join(ROOT, target + '.html'), 'utf8');
  });

  const mockScript = `<script>
    (function() {
      var OV = ${JSON.stringify(ov)};
      var TW1 = ${JSON.stringify(tw1)};
      var TW4 = ${JSON.stringify(tw4)};
      function makeRunner(cbOk, cbErr) {
        return {
          withSuccessHandler: function(fn) { return makeRunner(fn, cbErr); },
          withFailureHandler: function(fn) { return makeRunner(cbOk, fn); },
          auth_getSessionInfo: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { userId: 'USR-DIR', nama: 'Direktur POA', email: 'direktur@kkp.go.id', role: 'DIREKTUR', status: 'APPROVED' } }); }, 5); },
          auth_getPendingApprovals: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          app_getSyncState: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { txVersion: '1', unreadNotif: 0, queueCount: 0 } }); }, 5); },
          notifikasi_getRingkasan: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { unreadCount: 0, divisiBelumMelapor: null } }); }, 5); },
          master_getKapalList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getKawasanList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getWppList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getOpsiJenis: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          utils_getCartoKey: function() { setTimeout(function(){ cbOk && cbOk(''); }, 5); },
          dashboard_getOverview: function() { setTimeout(function(){ cbOk && cbOk(OV); }, 5); },
          radar_getExecutiveDashboard: function() { setTimeout(function(){ cbOk && cbOk(OV); }, 5); },
          iku_getDashboard: function(tok, params) {
            setTimeout(function() {
              if (params && params.triwulan === 'TW1') cbOk && cbOk(TW1);
              else cbOk && cbOk(TW4);
            }, 5);
          }
        };
      }
      window.google = { script: { run: makeRunner(null, null) } };
      try { sessionStorage.setItem('radarpoa_token', 'TOK-DIR'); } catch (e) {}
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
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => { sessionStorage.setItem('radarpoa_token', 'TOK-DIR'); });

    await page.goto(`http://127.0.0.1:${port}/#overview`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#ov-iku-grid .iku-row', { timeout: 10000 });

    // Default TW4 -> editorial split shows 4-row 4-quarter matrix + "+13 indikator lainnya" row, zero Read-Only English jargon
    assert.equal(await page.locator('#ov-iku-grid .iku-mini-table tbody tr.iku-row').count(), 4);
    assert.match(await page.textContent('#ov-iku-grid .iku-mini-table thead th.is-active-tw'), /TW IV/);
    assert.equal(await page.locator('#ov-iku-grid .iku-row-more').isVisible(), true);
    assert.match(await page.textContent('#ov-iku-grid .iku-row-more'), /\+13 indikator lainnya/);
    assert.equal(await page.locator('#btn-ov-iku-detail').isVisible(), true);
    assert.match(await page.textContent('#btn-ov-iku-detail'), /Lihat semua 17 indikator/i);
    assert.equal(await page.locator('#btn-ov-iku-manage').count(), 0);
    assert.equal(await page.locator('#btn-ov-iku-refresh').isVisible(), true);
    assert.equal(await page.locator('#lnk-ov-iku-source').isVisible(), true);
    assert.match(await page.textContent('#ov-iku-status-badge'), /Sinkron otomatis/i);
    assert.match(await page.textContent('#lnk-ov-iku-source'), /Capaian Kinerja 2026/);
    assert.equal(await page.locator('#ov-iku-summary .iku-qbars .iku-qbar-btn').count(), 4);

    // Click TW I bar inside the 4-quarter bar chart -> updates hero to 7 / 17 & active column to TW I
    await page.click('#ov-iku-summary .iku-qbars .iku-qbar-btn >> nth=0');
    await page.waitForTimeout(150);
    assert.match(await page.textContent('#ov-iku-summary .iku-hero-val'), /7\s*\/\s*17/);
    assert.match(await page.textContent('#ov-iku-grid .iku-mini-table thead th.is-active-tw'), /TW I/);

    // Click "Lihat semua 17 indikator" -> open detail modal with all 17 rows & TW targets
    await page.click('#btn-ov-iku-detail');
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden) #iku-d-tbody tr', { timeout: 5000 });
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 17);

    // Switch to TW1 inside detail modal -> shows all 17 with >= 10 non-targeted rows, filter chip narrows to 7
    await page.click('#iku-d-tw-tabs button[data-tw="TW1"]');
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 17);
    assert.ok((await page.locator('#iku-d-tbody tr.is-na').count()) >= 10);
    await page.click('#iku-d-filter-row button:has-text("Ditargetkan TW I (7)")');
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 7);

    // Search narrows down to IKU-04
    await page.fill('#iku-d-search', 'pesawat');
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 1);
    assert.match(await page.textContent('#iku-d-tbody'), /IKU-04/);

    // Close modal, then click first brief IKU row -> modal re-opens highlighting clicked indicator
    await page.click('#modal-iku-detail .iku-d-foot button:has-text("Tutup")');
    await page.waitForSelector('#modal-iku-detail.n-hidden', { state: 'attached', timeout: 3000 });
    await page.click('#ov-iku-grid .iku-row:not(.iku-row-more) >> nth=0');
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden) #iku-d-tbody tr.is-highlighted', { timeout: 5000 });
    assert.equal(await page.locator('#iku-d-tbody tr.is-highlighted').count(), 1);
    await page.click('#modal-iku-detail .iku-d-foot button:has-text("Tutup")');

    // Enter Mode TV at 1920x1080 & 1366x768 -> zero-scroll
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.click('#btn-enter-tv-mode');
    await page.waitForSelector('#tv-shell', { timeout: 5000 });
    await page.waitForTimeout(200);
    const tv1080 = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      ikuRows: document.querySelectorAll('#tv-iku-list .tv-iku-item').length
    }));
    assert.ok(tv1080.scrollH <= tv1080.innerH, `TV 1920x1080 overflow: ${tv1080.scrollH} > ${tv1080.innerH}`);
    assert.ok(tv1080.scrollW <= tv1080.innerW);
    assert.equal(tv1080.ikuRows, 6);

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(150);
    const tv768 = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight
    }));
    assert.ok(tv768.scrollH <= tv768.innerH, `TV 1366x768 overflow: ${tv768.scrollH} > ${tv768.innerH}`);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
