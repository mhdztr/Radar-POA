/**
 * tests/iku_external.test.js
 * Verifikasi Integrasi Multi-Tahun Read-Write Google Sheet IKU Level 2
 * `RadarPOA — Capaian Kinerja IKU` (`1xftrRTAxTiWCPXMGKkYk-PMFhamoih9BV6Mued9Sf-o`)
 * serta fallback baca-saja file .xlsx (`capaian_kinerja_2026_latest.xlsx`):
 *   1. Native Google Sheet read-write (`IKU 2026`), 17 IKU, auto TW3, tercapaiCount (7,10,7,0), nol Date
 *   2. Tambah & edit IKU baru untuk 2027 (auto-create tab `IKU 2027`, target opsional TW I–IV) + input realisasi langsung ke sheet
 *   3. Fallback .xlsx tetap mode baca-saja (`isReadOnly: true`, menolak write RPC) + simulasi ok/warn/crit
 *   4. AdminService satellite status IKU_SS_ID, NDPrint, & auto-migrasi ScriptProperties ID lama
 *   5. Playwright E2E: tombol Kelola / Input IKU, tambah IKU 2027 & input realisasi, pratinjau %, tanpa "Sinkron otomatis", & #tv zero-scroll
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
const LATEST_IKU_XLSX = '/home/pinefeast/.gemini/antigravity/brain/1845d250-7e3f-43ed-8390-3176cb518add/scratch/capaian_kinerja_2026_latest.xlsx';
const CLEAN_IKU_SS_ID = '1xftrRTAxTiWCPXMGKkYk-PMFhamoih9BV6Mued9Sf-o';
const CLEAN_IKU_GID = 202602;
const CLEAN_IKU_TITLE = 'RadarPOA — Capaian Kinerja IKU';

function buildCleanLevel2Matrix() {
  const header = [
    ['CAPAIAN INDIKATOR KINERJA UTAMA (IKU) — DIREKTORAT POA TAHUN 2026'],
    ['Dikelola melalui Dashboard RADAR POA · Khusus IKU Level 2 (Salinan awal dari Capaian Kinerja 2026.xlsx)'],
    [],
    ['IDENTITAS IKU', '', '', 'TARGET 2026', '', '', '', 'CAPAIAN REALISASI & PERSENTASE (%)', '', '', '', '', '', '', '', 'EVALUASI & TINDAK LANJUT', ''],
    ['NO', 'INDIKATOR KINERJA', 'SATUAN', 'TW1', 'TW2', 'TW3', 'TW4', 'TW1', '%', 'TW2', '%', 'TW3', '%', 'TW4', '%', 'CATATAN', 'TINDAK LANJUT']
  ];
  const rows = [
    [1, 'Persentase cakupan pemantauan SDKP di WPP NRI (%)', '%', 100, 100, 100, 100, 100, '100.0%', 100, '100.0%', 100, '100.0%', '', '', 'Rekapan Excel, Nodin ditambahkan rekap kapal dredger, konservasi, Sebaran kapal', 'Rekapan Excel sudah diupload'],
    [2, 'Indeks Kepuasan Masyarakat pengguna layanan Sistem Pemantauan Kapal Perikanan (indeks)', 'Indeks', 83, 83, 83, 83, 93.71, '112.9%', 94.42, '113.8%', 94.43, '113.8%', '', '', 'Capaian Triwullan II tidak sesuai dengan manual iku, diperbaiki di Triwullan III, perbaikan nodin , capaian nodin 1,2, dan 3', ''],
    [3, 'Indeks operasi kapal pengawas (indeks)', 'Indeks', 89, 90, 91, 92.25, 91.27, '102.6%', 90.09, '100.1%', 95.39, '104.8%', '', '', 'Nota dinas yang sudah di tanda tangan diupload di drive. untuk target riksa kapal yang tidak tercapai ditutup dengan hasil dari pengawasan objek kelautan.', ''],
    [4, 'Indeks operasi pesawat patroli (indeks)', 'Indeks', 70, 85, 90, 95.25, 78.78, '112.5%', 93.22, '109.7%', 93.63, '104.0%', '', '', 'Nota dinas yang sudah di tanda tangan diupload di drive, Duk MKP diganti menjadi Dukungan program kerja MKP.', ''],
    [5, 'Indeks Kepuasan Penyediaan Logistik Armada Pengawasan (indeks)', 'Indeks', '', 80, '', 100, '', '', 100, '125.0%', '', '', '', '', '', ''],
    [6, 'Indeks Kesiapan Awak Kapal Pengawas (indeks)', 'Indeks', '', '', '', 80, '', '', '', '', '', '', '', '', '', ''],
    [7, 'Persentase Ketersediaan Personil Armada Pengawasan (%)', '%', 77.5, 77.5, 77.5, 77.5, 84.2, '108.6%', 85, '109.7%', 88.2, '113.8%', '', '', 'Nota dinas yang sudah di tanda tangan diupload di drive', ''],
    [8, 'Indeks Kualitas Pemeliharaan dan Perawatan Sarana/Armada Pengawasan SDKP (indeks)', 'Indeks', '', '', '', 100, '', '', '', '', '', '', '', '', '', ''],
    [9, 'Persentase Armada Pengawasan SDKP yang Disupervisi perawatannya (%)', '%', '', 35, '', 83, '', '', 43, '122.9%', '', '', '', '', '', ''],
    [10, 'Persentase penyelesaian rancangan NSPK bidang Operasi Armada serta Pengembangan Prasarana dan Sarana PSDKP (%)', '%', '', '', '', 100, '', '', '', '', '', '', '', '', '', ''],
    [11, 'Indeks Profesionalitas ASN Unit Kerja lingkup Direktorat POA (indeks)', 'Indeks', '', 70, '', 81.5, '', '', 85.1, '121.6%', '', '', '', '', '', ''],
    [12, 'Penilaian Mandiri SAKIP Satker lingkup Direktorat POA (nilai)', 'Nilai', '', '', '', 88.2, '', '', '', '', '', '', '', '', '', ''],
    [13, 'Persentase Pelaksanaan Pengendalian Kegiatan berbasis Manajemen Risiko Unit Kerja lingkup Direktorat POA (%)', '%', 100, 100, 100, 100, 100, '100.0%', 100, '100.0%', 100, '100.0%', '', '', 'data dukung', ''],
    [14, 'Persentase jumlah rekomendasi hasil pengawasan Unit Kerja lingkup Direktorat POA yang dokumen tindak lanjutnya telah dilengkapi dan disampaikan (%)', '%', 86, 86, 86, 86, 100, '116.3%', 86, '100.0%', 100, '116.3%', '', '', 'data dukung', ''],
    [15, 'Nilai Pengawasan Kearsipan Internal unit Kerja lingkup Direktorat POA (nilai)', 'Nilai', '', '', '', 81, '', '', '', '', '', '', '', '', '', ''],
    [16, 'Nilai Inovasi pelayanan publik yang diterapkan Direktorat POA (Nilai)', 'Nilai', '', '', '', 78, '', '', '', '', '', '', '', '', '', ''],
    [17, 'Nilai Implementasi Program Budaya Kerja (nilai)', 'Nilai', '', '', '', 71, '', '', '', '', '', '', '', '', '', '']
  ];
  return header.concat(rows);
}

function unzipLatestIkuEntries(overrideEntriesFn) {
  const py = `
import zipfile, json
out = {}
with zipfile.ZipFile(${JSON.stringify(LATEST_IKU_XLSX)}) as z:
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
      merge() { return this; },
      clearContent() { return this; },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setFontColor() { return this; },
      setHorizontalAlignment() { return this; },
      setVerticalAlignment() { return this; },
      setNumberFormat() { return this; }
    };
  }

  function makeSheet(name, initialData = [], sheetId = 0) {
    const data = initialData.map((r) => r.slice());
    return {
      getName: () => name,
      getSheetId: () => sheetId,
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
      setColumnWidth() {},
      autoResizeColumns() {},
      appendRow(arr) { data.push(arr.slice()); },
      _rawData: data
    };
  }

  function makeSpreadsheet(id, name) {
    const sheets = new Map();
    return {
      getId: () => id,
      getName: () => name,
      getSheets: () => Array.from(sheets.values()),
      getSheetByName: (n) => sheets.get(n) || null,
      insertSheet: (n, idx, opts2) => {
        const s = makeSheet(n, [], (opts2 && opts2.gid) || (202600 + sheets.size + 1));
        sheets.set(n, s);
        return s;
      },
      _seedSheet: (n, aoa, gid) => {
        const s = makeSheet(n, aoa, gid);
        sheets.set(n, s);
        return s;
      },
      deleteSheet: (s) => sheets.delete(s.getName())
    };
  }

  const masterSs = makeSpreadsheet('SS-MASTER', 'RadarPOA_Master_DB');
  const pusatSs = makeSpreadsheet('SS-PUSAT', 'RadarPOA_Pusat_DB');
  spreadsheets.set('SS-MASTER', masterSs);
  spreadsheets.set('SS-PUSAT', pusatSs);
  propsStore.set('MASTER_SS_ID', 'SS-MASTER');
  propsStore.set('PUSAT_SS_ID', 'SS-PUSAT');

  const mode = opts.mode || 'gsheet'; // 'gsheet' | 'xlsx'
  if (mode === 'gsheet') {
    const cleanSs = makeSpreadsheet(CLEAN_IKU_SS_ID, CLEAN_IKU_TITLE);
    cleanSs._seedSheet('Ringkasan', [['RINGKASAN']], 0);
    cleanSs._seedSheet('IKU 2026', buildCleanLevel2Matrix(), CLEAN_IKU_GID);
    spreadsheets.set(CLEAN_IKU_SS_ID, cleanSs);
  }

  const entries = mode === 'xlsx' ? (opts.entries || unzipLatestIkuEntries()) : {};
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
        if (mode === 'xlsx' && id === CLEAN_IKU_SS_ID) {
          return {
            getName: () => 'Capaian Kinerja 2026.xlsx',
            getLastUpdated: () => new Date('2026-12-14T01:00:00Z'),
            getBlob: () => ({
              __entries: entries,
              copyBlob: () => ({
                __entries: entries,
                setContentType: () => fakeZipMarker
              })
            })
          };
        }
        throw new Error('File not found: ' + id);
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
      WrapStrategy: { WRAP: 'WRAP' },
      openById(id) {
        if (mode === 'xlsx' && id === CLEAN_IKU_SS_ID) {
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

  fakeZipMarker.__entries = entries;
  return { vm: sandbox, propsStore, cacheStore, spreadsheets };
}

function assertNoRawDate(val, p = 'root') {
  assert.equal(val instanceof Date, false, 'Raw Date forbidden at ' + p);
  if (Array.isArray(val)) val.forEach((v, i) => assertNoRawDate(v, `${p}[${i}]`));
  else if (val && typeof val === 'object') Object.keys(val).forEach((k) => assertNoRawDate(val[k], `${p}.${k}`));
}

test('1. Native Google Sheet IKU 2026 (Level 2): read-write, auto TW3, tercapaiCount (7,10,7,0), availableYears 2026-2027, nol Date', () => {
  const sb = createExternalIkuSandbox({ mode: 'gsheet' });

  const auto = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(auto.success, true, auto.error);
  assertNoRawDate(auto.data, 'auto');
  assert.equal(auto.data.isReadOnly, false);
  assert.equal(auto.data.canEdit, true);
  assert.equal(auto.data.storageMode, 'GSHEET');
  assert.equal(auto.data.sourceFileId, CLEAN_IKU_SS_ID);
  assert.equal(auto.data.sourceSheetName, 'IKU 2026');
  assert.match(auto.data.sourceUrl, new RegExp('gid=' + CLEAN_IKU_GID));
  assert.ok(auto.data.availableYears.includes(2026));
  assert.ok(auto.data.availableYears.includes(2027));
  assert.equal(auto.data.triwulanAktif, 'TW3');
  assert.equal(auto.data.totalIku, 17);
  assert.equal(auto.data.ditargetkanCount, 7);
  assert.equal(auto.data.terisiCount, 7);
  assert.equal(auto.data.tercapaiCount, 7);

  const tgtCounts = Object.fromEntries(auto.data.availableTriwulan.map((t) => [t.triwulan, t.targetCount]));
  const achCounts = Object.fromEntries(auto.data.availableTriwulan.map((t) => [t.triwulan, t.tercapaiCount]));
  assert.deepEqual(tgtCounts, { TW1: 7, TW2: 10, TW3: 7, TW4: 17 });
  assert.deepEqual(achCounts, { TW1: 7, TW2: 10, TW3: 7, TW4: 0 });

  const byKode = Object.fromEntries(auto.data.items.map((x) => [x.kodeIku, x]));
  assert.equal(byKode['IKU-03'].targetTw4, 92.25);
  assert.equal(byKode['IKU-07'].realisasi, 88.2);
  assert.equal(byKode['IKU-11'].namaIku.indexOf('\u00A0'), -1);
  assert.match(byKode['IKU-01'].catatanAnalisis, /Rekapan Excel/);

  const errLock = sb.vm.iku_lockTriwulan('TOK-DIR', { tahun: 2026, triwulan: 'TW1', lock: true });
  assert.equal(errLock.success, false);
  assert.match(errLock.error, /internal/i);
});

test('2. Multi-tahun 2027: tambah IKU baru (target opsional TW I-IV), edit target, & input realisasi langsung ke Spreadsheet', () => {
  const sb = createExternalIkuSandbox({ mode: 'gsheet' });

  // Before any 2027 IKU exists -> empty valid GSHEET summary, NOT falling back to internal or 2026
  const empty2027 = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2027 });
  assert.equal(empty2027.success, true);
  assert.equal(empty2027.data.tahun, 2027);
  assert.equal(empty2027.data.storageMode, 'GSHEET');
  assert.equal(empty2027.data.totalIku, 0);
  assert.equal(empty2027.data.items.length, 0);

  // RBAC: STAF cannot add/edit master IKU
  const staffDenied = sb.vm.iku_saveMaster('TOK-STAF', {
    tahun: 2027, namaIku: 'Tes STAF', satuan: '%', targetTw1: 100
  });
  assert.equal(staffDenied.success, false);
  assert.match(staffDenied.error, /FORBIDDEN/);

  // DIREKTUR adds IKU for 2027 with TW1, TW3, TW4 (TW2 intentionally blank/null)
  const addRes = sb.vm.iku_saveMaster('TOK-DIR', {
    tahun: 2027,
    triwulan: 'TW1',
    namaIku: 'Indeks Operasi Kapal Pengawas Tahun 2027 (indeks)',
    satuan: 'Indeks',
    targetTw1: 90,
    targetTw2: null,
    targetTw3: 92,
    targetTw4: 95
  });
  assert.equal(addRes.success, true, addRes.error);
  assert.equal(addRes.data.tahun, 2027);
  assert.equal(addRes.data.totalIku, 1);
  assert.equal(addRes.data.items[0].kodeIku, 'IKU-01');
  assert.equal(addRes.data.items[0].targetTw1, 90);
  assert.equal(addRes.data.items[0].targetTw2, null);
  assert.equal(addRes.data.items[0].targetTw3, 92);
  assert.equal(addRes.data.items[0].targetTw4, 95);

  // Verify `IKU 2027` sheet was created with live % formulas in cols I, K, M, O
  const sh2027 = sb.spreadsheets.get(CLEAN_IKU_SS_ID).getSheetByName('IKU 2027');
  assert.ok(sh2027);
  assert.match(String(sh2027._rawData[5][8]), /^=IF\(AND\(ISNUMBER\(H6\)/);

  // KADIV edits the 2027 IKU to also add targetTw2 = 91
  const editRes = sb.vm.iku_saveMaster('TOK-KADIV', {
    ikuId: addRes.data.items[0].ikuId,
    tahun: 2027,
    triwulan: 'TW2',
    namaIku: 'Indeks Operasi Kapal Pengawas 2027 (indeks)',
    satuan: 'Indeks',
    targetTw1: 90,
    targetTw2: 91,
    targetTw3: 92,
    targetTw4: 95
  });
  assert.equal(editRes.success, true, editRes.error);
  assert.equal(editRes.data.items[0].targetTw2, 91);
  assert.match(editRes.data.items[0].namaIku, /2027/);

  // Input realisasi for 2027 TW1 (94.5 / 90 = 105%) and 2026 TW4 (100 / 100 = 100%)
  const save2027Cap = sb.vm.iku_saveCapaian('TOK-STAF', {
    tahun: 2027,
    triwulan: 'TW1',
    entries: [{
      ikuId: 'IKU-2027-01',
      realisasi: 94.5,
      catatanAnalisis: 'Realisasi TW I 2027 melampaui target awal'
    }]
  });
  assert.equal(save2027Cap.success, true, save2027Cap.error);
  assert.equal(save2027Cap.data.terisiCount, 1);
  assert.equal(save2027Cap.data.tercapaiCount, 1);
  assert.equal(save2027Cap.data.items[0].persenCapaian, 105);
  assert.match(save2027Cap.data.items[0].catatanAnalisis, /Realisasi TW I 2027/);

  const save2026Tw4 = sb.vm.iku_saveCapaian('TOK-DIR', {
    tahun: 2026,
    triwulan: 'TW4',
    entries: [{ ikuId: 'IKU-2026-01', realisasi: 100, catatanAnalisis: 'Capaian penuh TW4' }]
  });
  assert.equal(save2026Tw4.success, true);
  assert.equal(save2026Tw4.data.terisiCount, 1);
  assert.equal(save2026Tw4.data.tercapaiCount, 1);
});

test('3. Fallback .xlsx tetap mode baca-saja (menolak write RPC) & simulasi status ok/warn/crit pada TW4', () => {
  const realSb = createExternalIkuSandbox({ mode: 'xlsx' });
  const realAuto = realSb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(realAuto.success, true);
  assert.equal(realAuto.data.isReadOnly, true);
  assert.equal(realAuto.data.canEdit, false);
  assert.equal(realAuto.data.storageMode, 'XLSX_READONLY');
  assert.equal(realAuto.data.triwulanAktif, 'TW3');
  assert.equal(realAuto.data.tercapaiCount, 7);

  // .xlsx must still block writes cleanly
  const errCap = realSb.vm.iku_saveCapaian('TOK-DIR', {
    tahun: 2026, triwulan: 'TW4', entries: [{ ikuId: 'IKU-2026-01', realisasi: 100 }]
  });
  assert.equal(errCap.success, false);
  assert.match(errCap.error, /baca-saja/i);

  const errMaster = realSb.vm.iku_saveMaster('TOK-SA', {
    tahun: 2027, namaIku: 'Test', targetTw1: 100
  });
  assert.equal(errMaster.success, false);
  assert.match(errMaster.error, /baca-saja/i);

  // Inject mixed TW4 values into col O (rows 7, 8, 9) to test ok/warn/crit calculation
  const mixedEntries = unzipLatestIkuEntries((entries) => {
    let xml = entries['xl/worksheets/sheet1.xml'];
    xml = xml.replace(
      /(<row\b[^>]*r="7"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="O7"><v>100</v></c>$3'
    ).replace(
      /(<row\b[^>]*r="8"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="O8"><v>68</v></c>$3'
    ).replace(
      /(<row\b[^>]*r="9"[^>]*>)([\s\S]*?)(<\/row>)/,
      '$1$2<c r="O9"><v>50</v></c>$3'
    );
    entries['xl/worksheets/sheet1.xml'] = xml;
  });

  const sb = createExternalIkuSandbox({ mode: 'xlsx', entries: mixedEntries });
  const auto = sb.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(auto.success, true);
  assert.equal(auto.data.triwulanAktif, 'TW4');
  assert.equal(auto.data.tercapaiCount, 1);
  assert.equal(auto.data.perhatianCount, 1);
  assert.equal(auto.data.kritisCount, 1);
  const map = Object.fromEntries(auto.data.items.map((x) => [x.kodeIku, x]));
  assert.equal(map['IKU-01'].statusWarna, 'ok');
  assert.equal(map['IKU-02'].statusWarna, 'warn');
  assert.equal(map['IKU-03'].statusWarna, 'crit');
});

test('4. AdminService satellite status IKU_SS_ID, NDPrint bebas raw token, & auto-migrasi ID lama', () => {
  const sb = createExternalIkuSandbox({ mode: 'gsheet' });
  const sat = sb.vm.admin_getSatelliteConfig('TOK-SA');
  assert.equal(sat.success, true);
  const ikuDef = sat.data.items.find((x) => x.key === 'IKU_SS_ID');
  assert.ok(ikuDef);
  assert.equal(ikuDef.connected, true);
  assert.equal(ikuDef.spreadsheetName, CLEAN_IKU_TITLE);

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
  const htmlOut = printVm.NDPrint.buildHtml(spec, { docType: 'laporan_ringkas', tanggal: '2026-12-14', withLogo: false });
  assert.match(htmlOut, /Indikator Kinerja Utama/);
  assert.match(htmlOut, /IKU-17/);
  assert.equal(/\b[A-Z]{2,}_[A-Z0-9_]+\b/.test(htmlOut.replace(/style="[^"]*"/g, '')), false);

  // Auto-migration from legacy ID
  const LEGACY_ID = '1eC4pYxFfACznqNEsyGT9Br63SnrGrrYp';
  const sbMig = createExternalIkuSandbox({ mode: 'gsheet' });
  sbMig.propsStore.set('IKU_SS_ID', LEGACY_ID);
  sbMig.cacheStore.set('IKU_EXT_V1_' + LEGACY_ID, JSON.stringify({ fileId: LEGACY_ID, rows: [] }));
  const resMig = sbMig.vm.iku_getDashboard('TOK-DIR', { tahun: 2026 });
  assert.equal(resMig.success, true);
  assert.equal(resMig.data.sourceFileId, CLEAN_IKU_SS_ID);
  assert.equal(sbMig.propsStore.get('IKU_SS_ID'), CLEAN_IKU_SS_ID);
  assert.equal(sbMig.cacheStore.has('IKU_EXT_V1_' + LEGACY_ID), false);
});

test('5. Playwright E2E: Kelola IKU 2027 (tambah IKU + input realisasi + pratinjau %), panel TW3/TW4, & #tv zero-scroll', async () => {
  const sb = createExternalIkuSandbox({ mode: 'gsheet' });
  const ov = sb.vm.dashboard_getOverview('TOK-DIR', { mode: 'monthly', month: 12, year: 2026 });

  let html = fs.readFileSync(path.join(ROOT, 'html/Index.html'), 'utf8');
  html = html.replace(/<\?!=?\s*html_include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, target) => {
    return fs.readFileSync(path.join(ROOT, target + '.html'), 'utf8');
  });

  // Expose live VM bridge over localhost RPC endpoints so UI actions persist directly to sandbox sheet
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url.startsWith('/rpc/')) {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const fnName = req.url.slice(5);
        const args = body ? JSON.parse(body) : [];
        let result;
        if (fnName === 'dashboard_getOverview') result = ov;
        else if (fnName === 'iku_getDashboard') result = sb.vm.iku_getDashboard(args[0], args[1]);
        else if (fnName === 'iku_saveMaster') result = sb.vm.iku_saveMaster(args[0], args[1]);
        else if (fnName === 'iku_saveCapaian') result = sb.vm.iku_saveCapaian(args[0], args[1]);
        else result = { success: true, data: [] };
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  const mockScript = `<script>
    (function() {
      function callRpc(name, args, cbOk, cbErr) {
        fetch('/rpc/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || []) })
          .then(function(r) { return r.json(); })
          .then(function(d) { cbOk && cbOk(d); })
          .catch(function(e) { cbErr && cbErr(e); });
      }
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
          dashboard_getOverview: function(tok, params) { callRpc('dashboard_getOverview', [tok, params], cbOk, cbErr); },
          radar_getExecutiveDashboard: function(tok, params) { callRpc('dashboard_getOverview', [tok, params], cbOk, cbErr); },
          iku_getDashboard: function(tok, params) { callRpc('iku_getDashboard', [tok, params], cbOk, cbErr); },
          iku_saveMaster: function(tok, payload) { callRpc('iku_saveMaster', [tok, payload], cbOk, cbErr); },
          iku_saveCapaian: function(tok, payload) { callRpc('iku_saveCapaian', [tok, payload], cbOk, cbErr); }
        };
      }
      window.google = { script: { run: makeRunner(null, null) } };
      try { sessionStorage.setItem('radarpoa_token', 'TOK-DIR'); } catch (e) {}
    })();
  </script>`;
  html = html.replace('</head>', mockScript + '\n</head>');

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => { sessionStorage.setItem('radarpoa_token', 'TOK-DIR'); });

    await page.goto(`http://127.0.0.1:${port}/#overview`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#ov-iku-grid .iku-row', { timeout: 10000 });

    // Panel overview checks: no "Sinkron otomatis", hero "7 / 7 IKU", 4-TW ratios 7/7..0/17, Kelola IKU + Spreadsheet visible
    assert.equal(await page.locator('#ov-iku-status-badge').count(), 0);
    assert.doesNotMatch(await page.textContent('#ov-iku-section'), /Sinkron otomatis/i);
    assert.match(await page.textContent('#ov-iku-summary .iku-lead-lbl'), /IKU tercapai TW III/i);
    assert.match(await page.textContent('#ov-iku-summary .iku-hero-val'), /7\s*\/\s*7 IKU/);
    const qBarNums = await page.locator('#ov-iku-summary .iku-qbars .iku-qbar-num').allTextContents();
    assert.deepEqual(qBarNums.map((s) => s.trim()), ['7/7', '10/10', '7/7', '0/17']);
    assert.deepEqual(
      (await page.locator('#ov-iku-grid .iku-mini-table thead th').allTextContents()).map((s) => s.trim()),
      ['Indikator', 'Target TW III', 'Realisasi', 'Capaian']
    );
    assert.equal(await page.locator('#btn-ov-iku-manage').isVisible(), true);
    assert.match(await page.textContent('#lnk-ov-iku-source'), /^Spreadsheet$/);

    // Verify Detail Modal at TW III defaults to 7 targeted indicators and 5-col table
    await page.click('#btn-ov-iku-detail');
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden) #iku-d-tbody tr', { timeout: 5000 });
    assert.deepEqual(
      (await page.locator('.iku-d-table thead th').allTextContents()).map((s) => s.trim()),
      ['Kode', 'Indikator', 'Target TW III', 'Realisasi', 'Capaian']
    );
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 7);
    await page.click('#modal-iku-detail .iku-d-foot button:has-text("Tutup")');
    await page.waitForSelector('#modal-iku-detail.n-hidden', { state: 'attached', timeout: 3000 });

    // Click TW IV bar -> "0 / 17 IKU" and table switches to single Target TW IV column
    await page.click('#ov-iku-summary .iku-qbars .iku-qbar-btn >> nth=3');
    await page.waitForTimeout(150);
    assert.match(await page.textContent('#ov-iku-summary .iku-hero-val'), /0\s*\/\s*17 IKU/);
    assert.deepEqual(
      (await page.locator('#ov-iku-grid .iku-mini-table thead th').allTextContents()).map((s) => s.trim()),
      ['Indikator', 'Target TW IV', 'Realisasi', 'Capaian']
    );

    // Open Kelola / Input IKU modal -> switch to 2027 -> auto-opens Add IKU form -> create IKU 2027
    await page.click('#btn-ov-iku-manage');
    await page.waitForSelector('#modal-iku:not(.n-hidden) #iku-m-tbody tr[data-iku-id]', { timeout: 5000 });
    assert.equal(await page.locator('#iku-m-cutoff-grp').isVisible(), false);
    await page.selectOption('#iku-m-tahun', '2027');
    await page.waitForSelector('#iku-m-add-box[open]', { timeout: 5000 });

    await page.fill('#iku-new-nama', 'Indeks Pengawasan 2027 (indeks)');
    await page.fill('#iku-new-satuan', 'Indeks');
    await page.fill('#iku-new-t1', '85');
    await page.fill('#iku-new-t2', '88');
    await page.fill('#iku-new-t3', '90');
    await page.fill('#iku-new-t4', '95');
    await page.click('#btn-iku-add-master');
    await page.waitForSelector('#iku-m-tbody tr[data-iku-id="IKU-2027-01"]', { timeout: 5000 });

    // Input realisasi TW I = 85 -> live preview shows 100,0%, then save to spreadsheet
    await page.selectOption('#iku-m-tw', 'TW1');
    await page.waitForTimeout(150);
    await page.fill('#iku-m-tbody tr[data-iku-id="IKU-2027-01"] .iku-in-real', '85');
    assert.match(await page.textContent('#iku-m-tbody tr[data-iku-id="IKU-2027-01"] .iku-m-pct-cell'), /100,0%/);
    await page.fill('#iku-m-tbody tr[data-iku-id="IKU-2027-01"] .iku-in-note', 'Target TW I 2027 tercapai penuh');
    await page.click('#btn-iku-save');
    await page.waitForSelector('#iku-m-msg.n-msg.success', { timeout: 5000 });
    assert.match(await page.textContent('#iku-m-msg'), /berhasil disimpan ke spreadsheet/i);

    await page.click('#modal-iku .nd-modal-foot button:has-text("Tutup")');
    await page.waitForSelector('#modal-iku.n-hidden', { state: 'attached', timeout: 3000 });

    // Detail modal shows Kelola/Input button and allows browsing 2027 data
    await page.click('#btn-ov-iku-detail');
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden) #iku-d-tbody tr', { timeout: 5000 });
    assert.equal(await page.locator('#btn-iku-d-manage').isVisible(), true);
    await page.selectOption('#iku-d-tahun', '2027');
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#iku-d-tbody tr').count(), 1);
    assert.match(await page.textContent('#iku-d-tbody'), /Indeks Pengawasan 2027/);
    await page.click('#modal-iku-detail .iku-d-foot button:has-text("Tutup")');

    // Mode TV zero-scroll check
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.click('#btn-enter-tv-mode');
    await page.waitForSelector('#tv-shell', { timeout: 5000 });
    await page.waitForTimeout(200);
    const tv1080 = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth
    }));
    assert.ok(tv1080.scrollH <= tv1080.innerH, `TV 1920x1080 overflow: ${tv1080.scrollH} > ${tv1080.innerH}`);
    assert.ok(tv1080.scrollW <= tv1080.innerW);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
