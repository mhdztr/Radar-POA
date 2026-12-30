/**
 * docs/manual/capture_screenshots.js
 * Captures authentic 2x Retina screenshots of Radar POA screens, modals,
 * IKU multi-year panels, Present mode, WPP map layers, and Naskah Dinas print outputs
 * using anonymized, realistic Dit. POA data for Panduan Pengguna Radar POA v1.0 (2026).
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');

let playwrightMod;
for (const p of [
  '/home/pinefeast/node_modules/playwright',
  '/tmp/patra-pw/node_modules/playwright',
  '/usr/lib/node_modules/omniroute/node_modules/playwright',
  'playwright'
]) {
  try { playwrightMod = require(p); break; } catch (_) { }
}
if (!playwrightMod) throw new Error('Playwright tidak ditemukan pada path yang tersedia.');
const { chromium } = playwrightMod;

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const { buildRincianSheets } = require('../../tests/fixtures/rincian_fixtures');

function buildCompiledHtml() {
  let html = fs.readFileSync(path.join(ROOT, 'html/Index.html'), 'utf8');
  html = html.replace(/<\?!=?\s*html_include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, target) => {
    const filePath = path.join(ROOT, target + '.html');
    return fs.readFileSync(filePath, 'utf8');
  });
  return html;
}

function buildIkuSandbox() {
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
          for (let c = 0; c < values[r].length; c++) sheetData[ri][col - 1 + c] = values[r][c];
        }
        return this;
      },
      clearContent() { return this; },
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
      autoResizeColumn() { return this; }
    };
  }

  const ss = {
    _sheets: new Map(),
    getId() { return 'SS-PUSAT-MANUAL'; },
    getName() { return 'RadarPOA_Pusat_DB'; },
    getSheets() { return Array.from(this._sheets.values()); },
    getSheetByName(n) { return this._sheets.get(n) || null; },
    insertSheet(n) { const s = makeSheet(n); this._sheets.set(n, s); return s; },
    deleteSheet(s) { this._sheets.delete(s.getName()); }
  };
  spreadsheets.set('SS-PUSAT-MANUAL', ss);
  propsStore.set('PUSAT_SS_ID', 'SS-PUSAT-MANUAL');
  propsStore.set('MASTER_SS_ID', 'SS-PUSAT-MANUAL');
  propsStore.set('LOG_SS_ID', 'SS-PUSAT-MANUAL');
  propsStore.set('IKU_SS_ID', '__DISABLED__');

  const sb = {
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN,
    Logger: { log() {} },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest() { return [1, 2, 3]; },
      getUuid() { return 'MANUALIKU00' + String(seq++).padStart(4, '0'); },
      formatDate(d) { return new Date(d).toISOString().substring(0, 10); }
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
        get: (k) => cacheStore.get(k) || null,
        put: (k, v) => cacheStore.set(k, String(v)),
        remove: (k) => cacheStore.delete(k)
      })
    },
    SpreadsheetApp: {
      openById: (id) => spreadsheets.get(id) || ss,
      create: () => ss,
      flush() {}
    },
    LockService: {
      getScriptLock: () => ({ waitLock() {}, releaseLock() {} })
    },
    _requireSession: () => ({
      userId: 'USR-DIR-01',
      nama: 'Ir. Haryo Prakoso, M.Si.',
      email: 'direktur.poa@kkp.go.id',
      role: 'DIREKTUR',
      status: 'APPROVED',
      divisiId: ''
    }),
    _getSession: () => ({
      userId: 'USR-DIR-01',
      nama: 'Ir. Haryo Prakoso, M.Si.',
      email: 'direktur.poa@kkp.go.id',
      role: 'DIREKTUR',
      status: 'APPROVED',
      divisiId: ''
    }),
    _dashAssertApproved: () => sb._getSession(),
    assertScope: () => {},
    withLock: (fn) => fn(),
    appendAuditLog: () => {},
    applyFormalSheetFormatting: () => {}
  };
  vm.createContext(sb);
  ['utils/Constants.js', 'utils/DateUtil.js', 'data/SheetAccess.js', 'services/IkuService.js']
    .forEach((rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb));
  return sb;
}

function buildBackendFixture() {
  const ikuSb = buildIkuSandbox();
  // Seed default IKU & populate realistic TW1 + TW2 realisasi so cards/modals look rich and live
  const seedDash = ikuSb.iku_getDashboard('DEMO_DIR_TOKEN', { tahun: 2026 });
  if (seedDash && seedDash.success && seedDash.data && Array.isArray(seedDash.data.items)) {
    const tw1Entries = [];
    const tw2Entries = [];
    seedDash.data.items.forEach((it, idx) => {
      const t1 = Number(it.targetTw1 || it.target || 100);
      const t2 = Number(it.targetTw2 || it.target || 100);
      const r1 = Math.round((t1 * (idx % 3 === 0 ? 1.02 : idx % 3 === 1 ? 0.94 : 0.88)) * 10) / 10;
      const r2 = Math.round((t2 * (idx % 4 === 0 ? 1.04 : idx % 4 === 1 ? 0.96 : idx % 4 === 2 ? 0.84 : 0.78)) * 10) / 10;
      tw1Entries.push({ ikuId: it.ikuId, realisasi: r1, catatan: 'Terverifikasi cut-off TW I 2026' });
      tw2Entries.push({ ikuId: it.ikuId, realisasi: r2, catatan: 'Pemutakhiran capaian TW II 2026' });
    });
    ikuSb.iku_saveCapaian('DEMO_DIR_TOKEN', { tahun: 2026, triwulan: 'TW1', entries: tw1Entries });
    ikuSb.iku_saveCapaian('DEMO_DIR_TOKEN', { tahun: 2026, triwulan: 'TW2', entries: tw2Entries });
  }
  const ikuDash = ikuSb.iku_getDashboard('DEMO_DIR_TOKEN', { tahun: 2026, triwulan: 'TW2' });
  const freshIso = new Date().toISOString();

  const ctx = {
    console, Date, Math, Number, String, Object, Array, JSON,
    Logger: { log: () => {} },
    Utilities: { formatDate: () => '2026-06-15' },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (k === 'DASH_TX_VERSION' ? '14' : null),
        put: () => {}
      })
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    _requireSession: (token) => {
      if (token !== 'DEMO_DIR_TOKEN') throw new Error('UNAUTHORIZED');
      return {
        userId: 'USR-DIR-01',
        nama: 'Ir. Haryo Prakoso, M.Si.',
        email: 'direktur.poa@kkp.go.id',
        role: 'DIREKTUR',
        status: 'APPROVED',
        divisiId: null
      };
    },
    assertScope: () => {},
    getCurrentPeriode: () => '2026-W24',
    utils_getTrendMonths: () => ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'],
    openMasterSheet: () => ({}),
    sheetToObjects: () => [
      {
        KapalID: 'KP-ORCA-01', Nama: 'KP. ORCA 01', Kelas: 'ORCA (60 m)',
        Homebase_UPT: 'Pangkalan Tual', StatusAktif: true,
        KelasKapal: 'KELAS_I', PanjangMeter: 60, LebarMeter: 8.2, TinggiMeter: 4.5,
        TahunPembuatan: 2015, Material: 'Baja (Steel)', KecepatanKnot: 22,
        KapasitasBBMLiter: 120000, KonsumsiBBMLiterJam: 420,
        MerkMesinUtama: 'MTU 16V4000 M73L', JumlahMesin: 2, MerkMesinBantu: 'Caterpillar C7.1'
      },
      { KapalID: 'KP-ORCA-05', Nama: 'KP. ORCA 05', Kelas: 'ORCA (60 m)', Homebase_UPT: 'Pangkalan Bitung', StatusAktif: true }
    ],
    iku_getSummaryForDashboard: () => (ikuDash && ikuDash.success ? ikuDash.data : null),
    readSatelliteRows: (keys, sheetName) => {
      if (sheetName === 'TX_Penugasan_Kapal') {
        return {
          connected: true,
          rows: [
            { KapalID: 'KP-ORCA-01', PegawaiID: 'AWK-001', PosSijil: 'Nakhoda', TanggalNaik: '2026-01-10', TanggalTurun: '' },
            { KapalID: 'KP-ORCA-01', PegawaiID: 'AWK-002', PosSijil: 'KKM / Chief Engineer', TanggalNaik: '2026-01-10', TanggalTurun: '' },
            { KapalID: 'KP-ORCA-01', PegawaiID: 'AWK-003', PosSijil: 'Mualim I', TanggalNaik: '2026-02-01', TanggalTurun: '' },
            { KapalID: 'KP-ORCA-01', PegawaiID: 'AWK-004', PosSijil: 'Masinis II', TanggalNaik: '2026-02-05', TanggalTurun: '' },
            { KapalID: 'KP-ORCA-01', PegawaiID: 'AWK-005', PosSijil: 'Juru Mudi', TanggalNaik: '2026-03-01', TanggalTurun: '' }
          ]
        };
      }
      if (sheetName === 'Master_Awak') {
        return {
          connected: true,
          rows: [
            { PegawaiID: 'AWK-001', Nama: 'Capt. M. Ridwan, S.St.Pi.', KategoriKepegawaian: 'PNS' },
            { PegawaiID: 'AWK-002', Nama: 'Hendra Wijaya, A.Md.', KategoriKepegawaian: 'PNS' },
            { PegawaiID: 'AWK-003', Nama: 'Budi Santoso, S.Pi.', KategoriKepegawaian: 'P3K' },
            { PegawaiID: 'AWK-004', Nama: 'Rahmat Hidayat', KategoriKepegawaian: 'P3K_PARUH_WAKTU' },
            { PegawaiID: 'AWK-005', Nama: 'Dedi Kurniawan', KategoriKepegawaian: 'PJLP' }
          ]
        };
      }
      if (sheetName === 'TX_BMN_Aset') {
        return {
          connected: true,
          rows: [
            { KapalID: 'KP-ORCA-01', KodeBarang: '3.09.01.01.002-11', NamaBarang: 'Radar Navigasi X-Band Furuno', Kondisi: 'BAIK', NilaiBuku: 840000000 },
            { KapalID: 'KP-ORCA-01', KodeBarang: '3.09.01.04.008-04', NamaBarang: 'Rigid Inflatable Boat (RIB) Patroli', Kondisi: 'BAIK', NilaiBuku: 425000000 },
            { KapalID: 'KP-ORCA-01', KodeBarang: '3.06.03.11.003-09', NamaBarang: 'Perangkat Komunikasi Satelit VSAT', Kondisi: 'RUSAK_RINGAN', NilaiBuku: 190000000 }
          ]
        };
      }
      return { connected: false, rows: [] };
    },
    agg_collectAll: () => ({
      meta: {
        syncedAt: freshIso,
        fromCache: false,
        cacheTtlSec: 900,
        periodeAktif: 'Juni 2026',
        year: 2026
      },
      satellites: {
        PUSAT: { label: 'Pusat (Dit. POA)', connected: true },
        SIKAP: { label: 'SIKAP (TU)', connected: true },
        NAKHODA: { label: 'Nakhoda (Awak)', connected: true },
        SISTIK: { label: 'Sistik (Logistik)', connected: false, error: 'Menunggu integrasi' },
        SIAGA: { label: 'Siaga (Harwat)', connected: false, error: 'Menunggu integrasi' },
        OPERASI: { label: 'Operasi & Pantau', connected: true, error: null }
      },
      sikap: {
        connected: true,
        melaporMingguIni: true,
        anggaran: {
          paguTotal: 128400000000,
          paguReguler: 108400000000,
          paguABT: 20000000000,
          realisasiSP2D: 83200000000,
          realisasiAkrual: 89600000000,
          sp2dPct: 64.8,
          akrualPct: 69.8,
          sisaSP2D: 45200000000,
          sp2dMonthly: [8200000000, 12400000000, 14900000000, 15100000000, 16200000000, 16400000000],
          akrualMonthly: [9100000000, 13600000000, 15800000000, 16400000000, 17100000000, 17600000000]
        },
        paket: { totalPaket: 42, totalNilaiKontrak: 64500000000, totalRealisasiKeu: 41800000000, avgProgresFisik: 71.4 },
        bmn: {
          totalUnit: 1248,
          totalNilaiPerolehan: 1420000000000,
          totalNilaiBuku: 985000000000,
          kondisi: { BAIK: 1126, RUSAK_RINGAN: 94, RUSAK_BERAT: 28 },
          dalamPenghapusan: 12
        },
        kepegawaian: { totalPegawaiPOA: 514, disparitasNakhoda: 2 }
      },
      nakhoda: {
        connected: true,
        melaporMingguIni: true,
        akn: {
          keseluruhan: 512,
          poa: 396,
          byKategori: {
            PNS: { keseluruhan: 248, poa: 196 },
            P3K: { keseluruhan: 132, poa: 104 },
            P3K_PARUH_WAKTU: { keseluruhan: 64, poa: 48 },
            PJLP: { keseluruhan: 68, poa: 48 }
          }
        },
        kompetensi: { totalSertifikat: 432, berlaku: 388, segeraHabis: 28, kedaluwarsa: 16 },
        sijil: { totalKapalEvaluasi: 34, laikAwak: 31, kurangAwak: 3, totalAwakOnBoard: 374 }
      },
      pusat: {
        kegiatanYtd: 19,
        kegiatanPeriode: 4,
        terakhirDicatat: '2026-06-14T14:20:00+07:00'
      },
      operasi: {
        connected: true,
        error: null,
        melaporMingguIni: true,
        kapal: {
          total: 102, kii: 97, kia: 5, wppAktif: 10, gtKosong: 3, latestDate: '2026-06-14',
          byWpp: {
            '571': { kii: 17, kia: 4, total: 21 },
            '712': { kii: 18, kia: 0, total: 18 },
            '711': { kii: 15, kia: 0, total: 15 },
            '573': { kii: 14, kia: 0, total: 14 },
            '715': { kii: 12, kia: 0, total: 12 },
            '713': { kii: 12, kia: 0, total: 12 },
            '716': { kii: 5, kia: 0, total: 5 },
            '718': { kii: 2, kia: 1, total: 3 },
            '572': { kii: 1, kia: 0, total: 1 },
            '717': { kii: 1, kia: 0, total: 1 }
          },
          byKategori: { 'Tanpa Dokumen': 51, 'Pelanggaran DPI': 28, 'Pelanggaran Jalur': 11, Transhipment: 7, 'Lain-Lain': 5 },
          byKebangsaan: { Indonesia: 97, Malaysia: 4, 'Vietnam': 1 },
          topNegaraKia: [
            { negara: 'Malaysia', count: 4, pct: 80.0 },
            { negara: 'Vietnam', count: 1, pct: 20.0 }
          ],
          topKategori: [
            { label: 'Tanpa Dokumen', count: 51, pct: 50.0 },
            { label: 'Pelanggaran DPI', count: 28, pct: 27.5 },
            { label: 'Pelanggaran Jalur', count: 11, pct: 10.8 },
            { label: 'Transhipment', count: 7, pct: 6.9 }
          ],
          topWpp: [
            { code: '571', label: 'WPP 571', total: 21, kii: 17, kia: 4 },
            { code: '712', label: 'WPP 712', total: 18, kii: 18, kia: 0 },
            { code: '711', label: 'WPP 711', total: 15, kii: 15, kia: 0 },
            { code: '573', label: 'WPP 573', total: 14, kii: 14, kia: 0 },
            { code: '715', label: 'WPP 715', total: 12, kii: 12, kia: 0 }
          ],
          monthly: [8, 14, 18, 19, 21, 22]
        },
        rumpon: {
          totalRecord: 23, totalObjek: 25, wppKosong: 6, asumsiJumlah: 1,
          byJenis: { Rumpon: 20, 'Ponton Timah': 4, 'Rumpon Rakit': 1 },
          byWpp: { '713': 10, '711': 6, '572': 5, '573': 4 }
        },
        jadwal: { total: 12, aktif: 10 },
        points: {
          kapal: [
            { id: 'KPL-001', nama: 'KM. BAHARI JAYA 07', klas: 'KII', kebangsaan: 'Indonesia', wpp: 'WPP 715', kat: 'Pelanggaran DPI', tgl: '2026-06-10', lat: -1.678, lng: 130.819 },
            { id: 'KPL-002', nama: 'KF. SLFA 4922', klas: 'KIA', kebangsaan: 'Malaysia', wpp: 'WPP 571', kat: 'Tanpa Dokumen', tgl: '2026-06-12', lat: 3.812, lng: 99.642 }
          ],
          rumpon: [
            { id: 'RMP-001', jenis: 'Ponton Timah', jumlah: 4, wpp: 'WPP 711', tgl: '2026-06-11', lat: -2.074, lng: 105.081 }
          ]
        }
      }
    })
  };

  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'utils/Constants.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'services/DashboardService.js'), 'utf8'), ctx);

  function buildRincianMap() {
    const fixedNow = new Date('2026-06-14T09:00:00+07:00').getTime();
    const RealDate = Date;
    function FixedDate(...args) { return args.length === 0 ? new RealDate(fixedNow) : new RealDate(...args); }
    FixedDate.prototype = RealDate.prototype;
    FixedDate.now = () => fixedNow;
    FixedDate.parse = (s) => RealDate.parse(s);
    FixedDate.UTC = (...args) => RealDate.UTC(...args);
    Object.setPrototypeOf(FixedDate, RealDate);

    const sheets = buildRincianSheets(new RealDate(fixedNow));
    const cacheMap = new Map();
    const rcCtx = {
      console, Date: FixedDate, Math, Number, String, Boolean, Array, Object, JSON, RegExp, Error, parseInt, parseFloat, isNaN,
      Logger: { log: () => {} },
      PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'SS-DEMO' }) },
      CacheService: {
        getScriptCache: () => ({
          get: (k) => cacheMap.get(k) || null,
          getAll: (ks) => { const r = {}; ks.forEach((k) => { if (cacheMap.has(k)) r[k] = cacheMap.get(k); }); return r; },
          put: (k, v) => cacheMap.set(k, String(v)),
          putAll: (m) => Object.keys(m).forEach((k) => cacheMap.set(k, String(m[k]))),
          remove: (k) => cacheMap.delete(k)
        })
      },
      Utilities: {
        formatDate: (d, tz) => {
          const dt = new RealDate(d.getTime() + (tz === 'GMT+7' ? 7 * 3600000 : 0));
          return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
        }
      },
      _requireSession: () => ({ userId: 'USR-DIR-01', role: 'DIREKTUR', status: 'APPROVED', divisiId: '' }),
      _getSession: () => ({ userId: 'USR-DIR-01', role: 'DIREKTUR', status: 'APPROVED', divisiId: '' }),
      openMasterSheet: (n) => ({ __n: n }),
      openTransaksiSheet: (n) => ({ __n: n }),
      sheetToObjects: (s) => (s && s.__n && sheets[s.__n] ? sheets[s.__n].map((r) => ({ ...r })) : []),
      readSatelliteRows: (keys, sheetName, activeOnly) => {
        let rows = (sheets[sheetName] || []).map((r) => ({ ...r }));
        if (activeOnly) rows = rows.filter((r) => String(r.Status || '').toUpperCase() === 'ACTIVE');
        return { connected: true, ssId: 'SS-DEMO', rows, error: null };
      }
    };
    vm.createContext(rcCtx);
    ['utils/Constants.js', 'utils/DateUtil.js', 'services/AggregatorService.js', 'services/DashboardService.js', 'services/RincianService.js']
      .forEach((rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), rcCtx));
    const fJun = { mode: 'monthly', month: 6, year: 2026 };
    const out = {};
    ['anggaran', 'pengadaan', 'bmn', 'awak', 'armada', 'operasi', 'kegiatan', 'kepatuhan'].forEach((d) => {
      out[d] = rcCtx.rincian_get('DEMO', d, fJun);
    });
    return out;
  }

  const token = 'DEMO_DIR_TOKEN';
  const overviewRes = ctx.dashboard_getOverview(token, { mode: 'monthly', month: 6, year: 2026 });
  if (overviewRes && overviewRes.success && overviewRes.data && ikuDash && ikuDash.success) {
    overviewRes.data.ikuSummary = ikuDash.data;
  }

  const profilRes = ctx.dashboard_profilKapal(token, { kapalId: 'KP-ORCA-01' });
  if (profilRes && profilRes.success && profilRes.data) {
    profilRes.data.dataOverhaul = {
      unitMesin: [
        { unit: 'Mesin Induk Kanan (ME-1)', merk: 'MTU 16V4000 M73L', seri: '527105421', jamKerja: 8420, overhaulTerakhir: 6000, statusOverhaul: 'NORMAL' },
        { unit: 'Mesin Induk Kiri (ME-2)', merk: 'MTU 16V4000 M73L', seri: '527105422', jamKerja: 9680, overhaulTerakhir: 6000, statusOverhaul: 'MENDEKATI_OVERHAUL' },
        { unit: 'Mesin Bantu 1 (AE-1)', merk: 'Caterpillar C7.1', seri: 'CAT710891', jamKerja: 5120, overhaulTerakhir: 3000, statusOverhaul: 'NORMAL' }
      ],
      anomaliCatatan: ''
    };
  }

  return {
    overview: overviewRes,
    ikuDash,
    kapalTerbaik: ctx.dashboard_getScoringKapalTerbaik(token, { year: 2026, triwulan: 2 }),
    profilOrca01: profilRes,
    syncNow: { success: true, data: ctx.agg_collectAll(null, true) },
    rincian: buildRincianMap()
  };
}

function buildMockInitScript(fixtures) {
  return `
    (function () {
      const F = ${JSON.stringify(fixtures)};
      const CURRENT_USER = {
        userId: 'USR-DIR-01',
        nama: 'Ir. Haryo Prakoso, M.Si.',
        email: 'direktur.poa@kkp.go.id',
        role: 'DIREKTUR',
        status: 'APPROVED',
        divisiId: null
      };
      window.__manualSetUser = function (patch) {
        Object.assign(CURRENT_USER, patch || {});
      };
      const DIVISI_LIST = [
        { divisiId: 'DIV-TU',     namaDashboard: 'Sub Bagian Tata Usaha (SIKAP)',                                     namaResmi: 'Sub Bagian Tata Usaha' },
        { divisiId: 'DIV-AWAK',   namaDashboard: 'Tim Kerja Pengawakan Armada Pengawasan (Nakhoda)',                 namaResmi: 'Tim Kerja Pengawakan Armada Pengawasan' },
        { divisiId: 'DIV-LOG',    namaDashboard: 'Tim Kerja Penyediaan Logistik Armada Pengawasan (Sistik)',         namaResmi: 'Tim Kerja Penyediaan Logistik Armada Pengawasan' },
        { divisiId: 'DIV-RAWAT',  namaDashboard: 'Tim Kerja Pemeliharaan dan Perawatan Armada Pengawasan (Siaga)',   namaResmi: 'Tim Kerja Pemeliharaan dan Perawatan Armada Pengawasan' },
        { divisiId: 'DIV-INTEL',  namaDashboard: 'Tim Kerja Pengendalian Sistem Informasi Intelijen Kapal Pengawas', namaResmi: 'Tim Kerja Pengendalian Sistem Informasi Intelijen Kapal Pengawas' },
        { divisiId: 'DIV-PANTAU', namaDashboard: 'Tim Kerja Pelayanan Sistem Pemantauan Kapal Perikanan',            namaResmi: 'Tim Kerja Pelayanan Sistem Pemantauan Kapal Perikanan' },
        { divisiId: 'DIV-OPS',    namaDashboard: 'Subdirektorat Operasi Kapal Pengawas dan Pesawat Patroli',         namaResmi: 'Subdirektorat Operasi Kapal Pengawas dan Pesawat Patroli' }
      ];
      const MASTER_KAPAL = [
        { kapalId: 'KP-ORCA-01',      nama: 'KP. ORCA 01',      kelas: 'ORCA (60 m)',      kelasKapal: 'KELAS_I',   kelasRomawi: 'I',   kelasLabel: 'Kelas I',   panjangMeter: 60, lebarMeter: 8.2, kapasitasBbmLiter: 120000, tahunPembuatan: 2015, merkMesinUtama: 'MTU 16V4000', homebaseUpt: 'Pangkalan Tual',    jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-ORCA-02',      nama: 'KP. ORCA 02',      kelas: 'ORCA (60 m)',      kelasKapal: 'KELAS_I',   kelasRomawi: 'I',   kelasLabel: 'Kelas I',   panjangMeter: 60, lebarMeter: 8.2, kapasitasBbmLiter: 120000, tahunPembuatan: 2015, merkMesinUtama: 'MTU 16V4000', homebaseUpt: 'Pangkalan Belawan', jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-ORCA-05',      nama: 'KP. ORCA 05',      kelas: 'ORCA (60 m)',      kelasKapal: 'KELAS_I',   kelasRomawi: 'I',   kelasLabel: 'Kelas I',   panjangMeter: 60, lebarMeter: 8.2, kapasitasBbmLiter: 120000, tahunPembuatan: 2017, merkMesinUtama: 'MTU 16V4000', homebaseUpt: 'Pangkalan Bitung',  jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-HM-TUTUL-01',  nama: 'KP. H.M. TUTUL 01',kelas: 'TUTUL (40 m)',     kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  panjangMeter: 40, lebarMeter: 7.4, kapasitasBbmLiter: 65000,  tahunPembuatan: 2016, merkMesinUtama: 'Caterpillar', homebaseUpt: 'Pangkalan Kupang',  jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-BARAKUDA-01',  nama: 'KP. BARAKUDA 01',  kelas: 'BARAKUDA (42 m)',  kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  panjangMeter: 42, lebarMeter: 7.6, kapasitasBbmLiter: 72000,  tahunPembuatan: 2018, merkMesinUtama: 'MTU 12V4000', homebaseUpt: 'Pangkalan Jakarta', jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-BARAKUDA-02',  nama: 'KP. BARAKUDA 02',  kelas: 'BARAKUDA (42 m)',  kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  panjangMeter: 42, lebarMeter: 7.6, kapasitasBbmLiter: 72000,  tahunPembuatan: 2018, merkMesinUtama: 'MTU 12V4000', homebaseUpt: 'Galangan Jakarta',  jenisKapal: 'KAPAL_PUSAT', statusAktif: false },
        { kapalId: 'KP-PAUS-01',      nama: 'KP. PAUS 01',      kelas: 'PAUS (42 m)',      kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  panjangMeter: 42, lebarMeter: 7.6, kapasitasBbmLiter: 70000,  tahunPembuatan: 2014, merkMesinUtama: 'MTU 12V4000', homebaseUpt: 'Pangkalan Ambon',   jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-HIU-MACAN-01', nama: 'KP. HIU MACAN 01', kelas: 'HIU MACAN (36 m)', kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  panjangMeter: 36, lebarMeter: 6.8, kapasitasBbmLiter: 48000,  tahunPembuatan: 2013, merkMesinUtama: 'Caterpillar', homebaseUpt: 'Pangkalan Batam',   jenisKapal: 'KAPAL_PUSAT', statusAktif: true },
        { kapalId: 'KP-HIU-01',       nama: 'KP. HIU 01',       kelas: 'HIU (32 m)',       kelasKapal: 'KELAS_III', kelasRomawi: 'III', kelasLabel: 'Kelas III', panjangMeter: 32, lebarMeter: 6.2, kapasitasBbmLiter: 32000,  tahunPembuatan: 2012, merkMesinUtama: 'MAN D2842',   homebaseUpt: 'Pangkalan Belawan', jenisKapal: 'KAPAL_UPT',   statusAktif: true },
        { kapalId: 'KP-HIU-11',       nama: 'KP. HIU 11',       kelas: 'HIU (32 m)',       kelasKapal: 'KELAS_III', kelasRomawi: 'III', kelasLabel: 'Kelas III', panjangMeter: 32, lebarMeter: 6.2, kapasitasBbmLiter: 32000,  tahunPembuatan: 2015, merkMesinUtama: 'MAN D2842',   homebaseUpt: 'Pangkalan Batam',   jenisKapal: 'KAPAL_UPT',   statusAktif: true },
        { kapalId: 'KP-AKAR-BAHAR-01',nama: 'KP. AKAR BAHAR 01',kelas: 'AKAR BAHAR (22 m)',kelasKapal: 'KELAS_IV',  kelasRomawi: 'IV',  kelasLabel: 'Kelas IV',  panjangMeter: 22, lebarMeter: 5.0, kapasitasBbmLiter: 18000,  tahunPembuatan: 2019, merkMesinUtama: 'Yanmar',      homebaseUpt: 'Pangkalan Jakarta', jenisKapal: 'KAPAL_UPT',   statusAktif: true }
      ];
      const MASTER_KAWASAN = [
        { kawasanId: 'TN-WAKATOBI',    nama: 'Taman Nasional Wakatobi',          provinsi: 'Sulawesi Tenggara',   latitude: -5.52, longitude: 123.75 },
        { kawasanId: 'KKPD-RAJAAMPAT', nama: 'KKPD Kepulauan Raja Ampat',        provinsi: 'Papua Barat Daya',    latitude: -0.52, longitude: 130.52 },
        { kawasanId: 'TNP-LAUTSAWU',   nama: 'Taman Nasional Perairan Laut Sawu', provinsi: 'Nusa Tenggara Timur', latitude: -9.85, longitude: 121.85 }
      ];
      const MASTER_WPP = [
        { WPPCode: '571', NamaWilayah: 'Selat Malaka dan Laut Andaman' },
        { WPPCode: '572', NamaWilayah: 'Samudera Hindia Barat Sumatera dan Selat Sunda' },
        { WPPCode: '573', NamaWilayah: 'Samudera Hindia Selatan Jawa hingga Laut Timor' },
        { WPPCode: '711', NamaWilayah: 'Selat Karimata, Laut Natuna, dan Laut Natuna Utara' },
        { WPPCode: '712', NamaWilayah: 'Laut Jawa' },
        { WPPCode: '713', NamaWilayah: 'Selat Makassar, Teluk Bone, Laut Flores, dan Laut Bali' },
        { WPPCode: '714', NamaWilayah: 'Teluk Tolo dan Laut Banda' },
        { WPPCode: '715', NamaWilayah: 'Teluk Tomini, Laut Maluku, Laut Halmahera, Laut Seram' },
        { WPPCode: '716', NamaWilayah: 'Laut Sulawesi dan Sebelah Utara Pulau Halmahera' },
        { WPPCode: '717', NamaWilayah: 'Teluk Cenderawasih dan Samudera Pasifik' },
        { WPPCode: '718', NamaWilayah: 'Laut Aru, Laut Arafuru, dan Laut Timor Bagian Timur' }
      ];
      const KEGIATAN_ROWS = [
        { RowID: 'KGD-2026-001', Periode: '2026-W24', Tanggal: '2026-06-14', JudulKegiatan: 'Rapat Evaluasi Operasi Terpadu TW II', Deskripsi: 'Penyelarasan sektor pengawasan WPP 715 dan 718 bersama komandan kapal.', PihakHadir: 'Direktur POA, Timja Operasi, Timja Pengawakan', DivisiID: 'PUSAT', divisiNama: 'Direktorat POA', SubmittedBy: 'USR-DIR-01', submittedByName: 'Ir. Haryo Prakoso, M.Si.', Timestamp: '2026-06-14T14:20:00+07:00', Status: 'ACTIVE', VoidReason: '', VoidedBy: '', voidedByName: '' },
        { RowID: 'KGD-2026-002', Periode: '2026-W24', Tanggal: '2026-06-11', JudulKegiatan: 'Koordinasi Kelaiklautan & Sijil Awak KP. Orca 01', Deskripsi: 'Verifikasi sijil 5 pos utama dan kelengkapan navigasi radar.', PihakHadir: 'Timja Pengawakan, Nakhoda KP. Orca 01', DivisiID: 'DIV-AWAK', divisiNama: 'Pengawakan (Nakhoda)', SubmittedBy: 'USR-KADIV-01', submittedByName: 'Andi Wijaya, S.Pi.', Timestamp: '2026-06-11T10:15:00+07:00', Status: 'ACTIVE', VoidReason: '', VoidedBy: '', voidedByName: '' },
        { RowID: 'KGD-2026-003', Periode: '2026-W23', Tanggal: '2026-06-05', JudulKegiatan: 'Sinkronisasi Jadwal Docking Galangan Lamongan', Deskripsi: 'Penjadwalan ulang pemeliharaan berkala KP. Hiu Macan 03.', PihakHadir: 'Timja Pemeliharaan, Galangan Lamongan', DivisiID: 'DIV-RAWAT', divisiNama: 'Pemeliharaan (Siaga)', SubmittedBy: 'USR-KADIV-02', submittedByName: 'Bambang Sutrisno, S.T.', Timestamp: '2026-06-05T16:00:00+07:00', Status: 'SUPERSEDED', VoidReason: 'Jadwal diperbarui setelah inspeksi lambung', VoidedBy: 'USR-DIR-01', voidedByName: 'Ir. Haryo Prakoso, M.Si.' },
        { RowID: 'KGD-2026-004', Periode: '2026-W23', Tanggal: '2026-06-03', JudulKegiatan: 'Rapat Teknis Pengisian BBM Darurat Zona Timur', Deskripsi: 'Koordinasi penyaluran BBM cadangan di Pangkalan Tual.', PihakHadir: 'Timja Logistik, Pangkalan Tual', DivisiID: 'DIV-LOG', divisiNama: 'Logistik (Sistik)', SubmittedBy: 'USR-STAF-02', submittedByName: 'Dewi Anggraini, M.M.', Timestamp: '2026-06-03T09:30:00+07:00', Status: 'VOID', VoidReason: 'Digabung dengan agenda koordinasi wilayah timur minggu ke-24', VoidedBy: 'USR-DIR-01', voidedByName: 'Ir. Haryo Prakoso, M.Si.' }
      ];
      const NOTIF_ITEMS = [
        { notifId: 'NTF-01', jenis: 'APPROVAL_REQUEST', pesan: 'Capt. Ahmad Fauzi (Timja Pengawakan) mengajukan aktivasi akun pengguna baru.', isRead: false, createdAt: '2026-06-15T09:10:00+07:00' },
        { notifId: 'NTF-02', jenis: 'APPROVAL_REQUEST', pesan: 'Rina Kusuma, S.Kom. (Sub Bagian Tata Usaha) menunggu persetujuan akun.', isRead: false, createdAt: '2026-06-15T08:15:00+07:00' },
        { notifId: 'NTF-03', jenis: 'DATA_VOIDED', pesan: 'Kegiatan Direktorat (Rapat Teknis Pengisian BBM Darurat Zona Timur) dibatalkan oleh Ir. Haryo Prakoso, M.Si.', isRead: false, createdAt: '2026-06-14T17:05:00+07:00' },
        { notifId: 'NTF-04', jenis: 'SYNC_SUCCESS', pesan: 'Pembaruan data unit SIKAP, Nakhoda, dan Operasi selesai diverifikasi untuk periode Minggu 2 Juni 2026.', isRead: true, createdAt: '2026-06-12T16:00:00+07:00' },
        { notifId: 'NTF-05', jenis: 'LOOKER_SYNC', pesan: 'Sinkronisasi Data Mart Looker Studio selesai (1 baris ikhtisar nasional diperbarui).', isRead: true, createdAt: '2026-06-08T11:30:00+07:00' }
      ];
      const ADMIN_USERS = [
        { userId: 'USR-DIR-01', nama: 'Ir. Haryo Prakoso, M.Si.', email: 'direktur.poa@kkp.go.id', nip: '197204111998031002', role: 'DIREKTUR', divisiId: '', namaDivisi: 'Direktorat POA', status: 'APPROVED', registeredAt: '2026-01-05T08:00:00+07:00' },
        { userId: 'USR-SA-01', nama: 'Surya Pratama, S.Kom.', email: 'admin.poa@kkp.go.id', nip: '198609182010121004', role: 'SUPERADMIN', divisiId: '', namaDivisi: 'Direktorat POA', status: 'APPROVED', registeredAt: '2026-01-04T08:00:00+07:00' },
        { userId: 'USR-KADIV-01', nama: 'Andi Wijaya, S.Pi.', email: 'andi.wijaya@kkp.go.id', nip: '198103222006041007', role: 'KADIV', divisiId: 'DIV-AWAK', namaDivisi: 'Tim Kerja Pengawakan Armada Pengawasan', status: 'APPROVED', registeredAt: '2026-01-12T09:30:00+07:00' },
        { userId: 'USR-STAF-02', nama: 'Rina Kusuma, S.Kom.', email: 'rina.kusuma@kkp.go.id', nip: '199311082019022003', role: 'STAF', divisiId: 'DIV-TU', namaDivisi: 'Sub Bagian Tata Usaha', status: 'PENDING', registeredAt: '2026-06-15T08:15:00+07:00' }
      ];
      const ADMIN_AUDIT = [
        { logId: 'LOG-01', aksi: 'CREATE', sheetTarget: 'TX_KegiatanDirektorat', rowIdTarget: 'KGD-2026-001', alasan: 'Tambah kegiatan: Rapat Evaluasi Operasi Terpadu TW II', timestamp: '2026-06-14T14:20:00+07:00', userId: 'USR-DIR-01', userName: 'Ir. Haryo Prakoso, M.Si.', userRole: 'DIREKTUR' },
        { logId: 'LOG-02', aksi: 'VOID', sheetTarget: 'TX_KegiatanDirektorat', rowIdTarget: 'KGD-2026-004', alasan: 'Digabung dengan agenda koordinasi wilayah timur minggu ke-24', timestamp: '2026-06-14T13:10:00+07:00', userId: 'USR-DIR-01', userName: 'Ir. Haryo Prakoso, M.Si.', userRole: 'DIREKTUR' },
        { logId: 'LOG-03', aksi: 'UPDATE', sheetTarget: 'Users', rowIdTarget: 'USR-KADIV-01', alasan: 'Pembaruan jabatan Ketua Tim Kerja Pengawakan', timestamp: '2026-06-12T10:05:00+07:00', userId: 'USR-SA-01', userName: 'Surya Pratama, S.Kom.', userRole: 'SUPERADMIN' },
        { logId: 'LOG-04', aksi: 'SYNC', sheetTarget: 'WPP', rowIdTarget: '', alasan: 'Sinkronisasi 11 Wilayah Pengelolaan Perikanan NRI', timestamp: '2026-06-10T09:00:00+07:00', userId: 'USR-SA-01', userName: 'Surya Pratama, S.Kom.', userRole: 'SUPERADMIN' }
      ];
      const RIWAYAT_ROWS = [
        { rowId: 'KGD-2026-001', sheet: 'TX_KegiatanDirektorat', sheetLabel: 'Kegiatan Direktorat', periode: '2026-W24', divisiId: 'PUSAT', divisiNama: 'Direktorat POA', submittedBy: 'USR-DIR-01', submittedByName: 'Ir. Haryo Prakoso, M.Si.', timestamp: '2026-06-14T14:20:00+07:00', status: 'ACTIVE', ringkasan: 'Rapat Evaluasi Operasi Terpadu TW II', detail: [['Tanggal', '14 Jun 2026'], ['Pihak Hadir', 'Direktur POA, Timja Operasi']] },
        { rowId: 'TU-2026-W24', sheet: 'TX_TataUsaha', sheetLabel: 'SIKAP — Tata Usaha', periode: '2026-W24', divisiId: 'DIV-TU', divisiNama: 'Sub Bagian Tata Usaha', submittedBy: 'USR-STAF-02', submittedByName: 'Rina Kusuma, S.Kom.', timestamp: '2026-06-14T11:45:00+07:00', status: 'ACTIVE', ringkasan: 'SP2D Rp 83,2 M · Akrual Rp 89,6 M', detail: [['Pagu Total', 'Rp 128.400.000.000'], ['Realisasi SP2D', '64,8%']] },
        { rowId: 'AWK-2026-W24', sheet: 'TX_Pengawakan_AKN', sheetLabel: 'Nakhoda — Komposisi AKN', periode: '2026-W24', divisiId: 'DIV-AWAK', divisiNama: 'Timja Pengawakan', submittedBy: 'USR-KADIV-01', submittedByName: 'Andi Wijaya, S.Pi.', timestamp: '2026-06-13T15:10:00+07:00', status: 'ACTIVE', ringkasan: '396 awak POA dari total 512 personel', detail: [['PNS', '196 POA / 248 total'], ['PPPK', '104 POA / 132 total']] },
        { rowId: 'PKT-2026-W23', sheet: 'TX_Paket_Progres', sheetLabel: 'SIKAP — Paket Pengadaan', periode: '2026-W23', divisiId: 'DIV-TU', divisiNama: 'Sub Bagian Tata Usaha', submittedBy: 'USR-STAF-02', submittedByName: 'Rina Kusuma, S.Kom.', timestamp: '2026-06-08T16:40:00+07:00', status: 'SUPERSEDED', ringkasan: '42 paket aktif (progres fisik 68,2%)', detail: [['Status', 'Digantikan pembaruan Minggu 2 Juni 2026']] },
        { rowId: 'KGD-2026-003', sheet: 'TX_KegiatanDirektorat', sheetLabel: 'Kegiatan Direktorat', periode: '2026-W23', divisiId: 'DIV-RAWAT', divisiNama: 'Timja Pemeliharaan', submittedBy: 'USR-KADIV-02', submittedByName: 'Bambang Sutrisno, S.T.', timestamp: '2026-06-05T16:00:00+07:00', status: 'SUPERSEDED', ringkasan: 'Sinkronisasi Jadwal Docking Galangan Lamongan', detail: [['Tanggal', '5 Jun 2026']] },
        { rowId: 'TU-2026-W23-V', sheet: 'TX_TataUsaha', sheetLabel: 'SIKAP — Tata Usaha', periode: '2026-W23', divisiId: 'DIV-TU', divisiNama: 'Sub Bagian Tata Usaha', submittedBy: 'USR-STAF-02', submittedByName: 'Rina Kusuma, S.Kom.', timestamp: '2026-06-04T10:20:00+07:00', status: 'VOID', voidReason: 'Koreksi nilai pagu revisi anggaran Juni', voidedBy: 'USR-DIR-01', voidedByName: 'Ir. Haryo Prakoso, M.Si.', ringkasan: 'Draf realisasi minggu ke-23', detail: [['Catatan', 'Entri koreksi sebelum revisi DIPA']] }
      ];
      const EVIDENCE_BY_ROW = {
        'KGD-2026-001': [{
          evidenceId: 'EV-DEMO-001', fileName: 'Risalah-Rapat-Operasi-TW2.pdf', fileType: 'application/pdf',
          driveFileId: 'DEMO_DRIVE_FILE_001', viewUrl: 'https://drive.google.com/file/d/DEMO_DRIVE_FILE_001/view',
          sourceMode: 'UPLOAD', uploadedBy: 'USR-DIR-01', uploadedAt: '2026-06-14T14:25:00+07:00'
        }]
      };

      const runObj = {};
      function cloneWith(base, patch) { const next = Object.create(base); Object.assign(next, patch); return next; }
      function respond(runner, payload) {
        const ok = runner._ok;
        setTimeout(() => { if (typeof ok === 'function') ok(payload); }, 15);
      }
      Object.assign(runObj, {
        _ok: null, _err: null,
        withSuccessHandler(fn) { return cloneWith(this, { _ok: fn }); },
        withFailureHandler(fn) { return cloneWith(this, { _err: fn }); },
        auth_getDivisiList() { respond(this, { success: true, data: DIVISI_LIST }); },
        auth_getSessionInfo(token) {
          if (token === 'DEMO_DIR_TOKEN') respond(this, { success: true, data: CURRENT_USER });
          else respond(this, { success: false, error: 'No session' });
        },
        auth_login() { respond(this, { success: true, data: { token: 'DEMO_DIR_TOKEN', user: CURRENT_USER } }); },
        auth_logout() { respond(this, { success: true }); },
        app_getSyncState() {
          const nowIso = new Date().toISOString();
          respond(this, {
            success: true,
            data: { txVersion: 14, unreadNotif: 3, queueCount: 2, lastTxMetadata: { timestamp: nowIso, sheet: 'Data Terpadu' }, serverTime: nowIso }
          });
        },
        auth_getPendingApprovals() {
          respond(this, {
            success: true,
            data: [
              { queueId: 'Q-01', nama: 'Capt. Ahmad Fauzi', email: 'ahmad.fauzi@kkp.go.id', namaDivisi: 'Tim Kerja Pengawakan Armada Pengawasan', roleDilamar: 'STAF', registeredAt: '2026-06-14T10:00:00Z' },
              { queueId: 'Q-02', nama: 'Rina Kusuma, S.Kom.', email: 'rina.kusuma@kkp.go.id', namaDivisi: 'Sub Bagian Tata Usaha', roleDilamar: 'STAF', registeredAt: '2026-06-15T08:15:00Z' }
            ]
          });
        },
        notifikasi_getRingkasan() { respond(this, { success: true, data: { unreadCount: 3, divisiBelumMelapor: null } }); },
        notifikasi_getList() { respond(this, { success: true, data: { unreadCount: 3, items: NOTIF_ITEMS } }); },
        notifikasi_markRead() { respond(this, { success: true, data: {} }); },
        notifikasi_markAllRead() { respond(this, { success: true, data: { marked: 3 } }); },
        dashboard_getOverview() { respond(this, F.overview); },
        radar_getExecutiveDashboard() { respond(this, F.overview); },
        radar_triggerSyncNow() { respond(this, F.syncNow); },
        iku_getDashboard() { respond(this, F.ikuDash); },
        iku_getSummaryForDashboard() { respond(this, F.ikuDash); },
        rincian_get(token, domain) { respond(this, F.rincian[domain] || { success: false, error: 'Domain tidak dikenal' }); },
        dashboard_getScoringKapalTerbaik() { respond(this, F.kapalTerbaik); },
        dashboard_profilKapal() { respond(this, F.profilOrca01); },
        master_getKapalList() { respond(this, { success: true, data: MASTER_KAPAL }); },
        master_getOpsiJenis() { respond(this, { success: true, data: ['KELAS_I', 'KELAS_II', 'KELAS_III', 'KELAS_IV', 'KELAS_V'] }); },
        master_getKawasanList() { respond(this, { success: true, data: MASTER_KAWASAN }); },
        master_getWppList() { respond(this, { success: true, data: MASTER_WPP, fromFallback: false }); },
        utils_getCartoKey() { respond(this, ''); },
        riwayat_getAll() { respond(this, { success: true, data: RIWAYAT_ROWS }); },
        kegiatanDirektorat_getKPI() {
          respond(this, { success: true, data: { kegiatanPeriode: 2, kegiatanYtd: 19, terakhirDicatat: '2026-06-14T14:20:00+07:00' } });
        },
        kegiatanDirektorat_getHistory() { respond(this, { success: true, data: KEGIATAN_ROWS.slice() }); },
        evidence_list(token, refSheet, rowId) { respond(this, { success: true, data: (EVIDENCE_BY_ROW[rowId] || []).slice() }); },
        admin_getUsers() { respond(this, { success: true, data: ADMIN_USERS }); },
        admin_getAuditLog() { respond(this, { success: true, data: ADMIN_AUDIT }); },
        admin_getSatelliteConfig() {
          respond(this, {
            success: true,
            data: {
              pusatId: 'DEMO_PUSAT_SS_ID',
              items: [
                { key: 'SIKAP_SS_ID', label: 'SIKAP — Tata Usaha & BMN', category: 'SATELLITE', ssId: '1AbC_SIKAP_DEMO_SS_ID_2026', connected: true, spreadsheetName: 'RadarPOA_SIKAP_DB', error: null },
                { key: 'NAKHODA_SS_ID', label: 'Nakhoda — Pengawakan & Sijil', category: 'SATELLITE', ssId: '1XyZ_NAKHODA_DEMO_SS_ID_2026', connected: true, spreadsheetName: 'RadarPOA_Nakhoda_DB', error: null },
                { key: 'OPERASI_SS_ID', label: 'Operasi & Pemantauan Armada', category: 'SATELLITE', ssId: '1OpS_OPERASI_DEMO_SS_ID_2026', connected: true, spreadsheetName: 'RadarPOA_Operasi_DB', error: null },
                { key: 'SISTIK_SS_ID', label: 'Sistik — Logistik & BBM', category: 'SATELLITE', ssId: '', connected: false, spreadsheetName: '', error: 'Menunggu integrasi' },
                { key: 'SIAGA_SS_ID', label: 'Siaga — Pemeliharaan & Galangan', category: 'SATELLITE', ssId: '', connected: false, spreadsheetName: '', error: 'Menunggu integrasi' },
                { key: 'LOOKER_MART_SS_ID', label: 'Looker Studio — Data Mart Nasional', category: 'MART', ssId: '1LmN_LOOKER_MART_SS_ID_2026', connected: true, spreadsheetName: 'RadarPOA_Looker_Mart', error: null }
              ],
              lookerTrigger: { aktif: true, jadwal: 'Setiap hari 06:00 WIB', lookerMartId: '1LmN_LOOKER_MART_SS_ID_2026', lastSyncedAt: '2026-06-15T06:00:00Z' },
              warmTrigger: { aktif: true, jadwal: 'Setiap 15 menit', lastWarmedAt: '2026-06-15T09:15:00Z' }
            }
          });
        }
      });
      window.google = { script: { run: runObj } };
    })();
  `;
}

async function shot(page, filename, opts = {}) {
  const dest = path.join(OUT_DIR, filename);
  await page.waitForTimeout(opts.waitMs || 350);
  if (opts.clip) {
    await page.screenshot({ path: dest, clip: opts.clip });
  } else {
    await page.screenshot({ path: dest, fullPage: !!opts.fullPage });
  }
  console.log('[CAPTURED]', filename);
}

(async () => {
  const compiledHtml = buildCompiledHtml();
  const fixtures = buildBackendFixture();
  const mockScript = buildMockInitScript(fixtures);

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(compiledHtml);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/`;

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

  const executablePath = resolveChromiumPath();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    await page.addInitScript(mockScript);

    // Stub out external map tiles cleanly so offline/sandbox renders crisp pale ocean grid without errors
    await page.route('**/*tile.openstreetmap.org/**', (route) => route.abort());
    await page.route('**/*basemaps.cartocdn.com/**', (route) => route.abort());

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('#auth-wrapper:not(.n-hidden)', { timeout: 10000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(450);

    // 1. Login Desktop
    await shot(page, '01_login_desktop.png');

    // 2. Register Form (toggle to Daftar Akun view)
    await page.evaluate(() => {
      if (typeof showAuthView === 'function') showAuthView('register');
      else {
        const btn = document.querySelector('#v-login [onclick*="register"], #v-login .auth-switch-link, #v-login a');
        if (btn) btn.click();
      }
    });
    await shot(page, '02_register_modal.png', { waitMs: 350 });

    // Switch back to login & sign in as DIREKTUR
    await page.evaluate(() => {
      if (typeof showAuthView === 'function') showAuthView('login');
      else {
        const btn = document.querySelector('#v-register [onclick*="login"], #v-register .auth-switch-link, #v-register a');
        if (btn) btn.click();
      }
    });
    await page.waitForSelector('#login-email', { timeout: 6000 });
    await page.fill('#login-email', 'direktur.poa@kkp.go.id');
    await page.fill('#login-password', 'RadarPOA2026!');
    await page.click('#btn-login');
    await page.waitForSelector('#app-wrapper:not(.n-hidden)', { timeout: 10000 });
    await page.waitForSelector('#ov-map .ship-svg-wrap', { timeout: 10000 });
    await page.waitForTimeout(900);

    // 3. Overview Top (Header + 4 KPI + IKU Panel)
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, '03_overview_top.png', { waitMs: 400 });

    // 4. Sync Popover
    await page.click('#sync-indicator');
    await shot(page, '04_sync_popover.png', { waitMs: 300, clip: { x: 860, y: 0, width: 580, height: 500 } });
    await page.click('#sync-indicator');

    // 5. IKU Detail Modal
    await page.evaluate(() => { if (typeof _ikuOpenDetailModal === 'function') _ikuOpenDetailModal(); });
    await page.waitForSelector('#modal-iku-detail:not(.n-hidden)', { timeout: 6000 });
    await shot(page, '05_iku_detail_modal.png', { waitMs: 350 });
    await page.evaluate(() => { if (typeof _ikuCloseDetailModal === 'function') _ikuCloseDetailModal(); });

    // 6. IKU Manage Modal
    await page.evaluate(() => { if (typeof _ikuOpenModal === 'function') _ikuOpenModal(2026); });
    await page.waitForSelector('#modal-iku:not(.n-hidden)', { timeout: 6000 });
    await shot(page, '06_iku_manage_modal.png', { waitMs: 350 });
    await page.evaluate(() => { if (typeof _ikuCloseModal === 'function') _ikuCloseModal(); });

    // 7. Present Mode (TV)
    await page.evaluate(() => _routeTo('tv'));
    await page.waitForSelector('body.tv-mode', { timeout: 8000 });
    await shot(page, '07_present_mode.png', { waitMs: 600 });
    await page.evaluate(() => { if (typeof _exitTvMode === 'function') _exitTvMode(); else _routeTo('overview'); });
    await page.waitForSelector('#ov-map .ship-svg-wrap', { timeout: 10000 });
    await page.waitForTimeout(600);

    // 8. Overview Map 34 Fleet + WPP Panel
    await page.evaluate(() => {
      const m = document.querySelector('.ov-map-split') || document.getElementById('ov-map');
      if (m) m.scrollIntoView({ block: 'center' });
    });
    await shot(page, '08_overview_map_fleet.png', { waitMs: 450 });

    // 9. Overview Map with 20 Pangkalan PSDKP layer active + Popup open
    await page.click('#ov-upt-toggle');
    await page.waitForSelector('#ov-map .upt-pangkalan-wrap', { timeout: 6000 });
    await page.waitForTimeout(350);
    await page.click('#ov-map .upt-pangkalan-wrap >> nth=0');
    await page.waitForSelector('#ov-map .leaflet-popup-content', { timeout: 5000 }).catch(() => {});
    await shot(page, '09_overview_map_pangkalan.png', { waitMs: 400 });
    await page.click('#ov-upt-toggle');

    // 10. Overview Analytics 65/35 + Executive Grid Table
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await shot(page, '10_overview_analytics_grid.png', { waitMs: 450 });

    // 11. Mobile Overview & Sheet Lainnya (390x844 @ 2x)
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const mPage = await mCtx.newPage();
    await mPage.addInitScript(mockScript);
    await mPage.route('**/*tile.openstreetmap.org/**', (route) => route.abort());
    await mPage.route('**/*basemaps.cartocdn.com/**', (route) => route.abort());
    await mPage.goto(url, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('#login-email', { timeout: 10000 });
    await mPage.fill('#login-email', 'direktur.poa@kkp.go.id');
    await mPage.fill('#login-password', 'RadarPOA2026!');
    await mPage.click('#btn-login');
    await mPage.waitForSelector('#app-wrapper:not(.n-hidden)', { timeout: 10000 });
    await mPage.waitForSelector('#ov-map .ship-svg-wrap', { timeout: 10000 });
    await shot(mPage, '11a_overview_mobile.png', { waitMs: 600 });
    await mPage.evaluate(() => {
      const moreBtn = document.querySelector('#dock-more-btn, #app-dock [onclick*="_openDockMore"], #app-dock button:last-child');
      if (moreBtn) moreBtn.click();
    });
    await shot(mPage, '11b_mobile_sheet.png', { waitMs: 350 });
    await mCtx.close();

    // 12. Rincian — Anggaran
    await page.evaluate(() => { window.scrollTo(0, 0); _openRincian('anggaran'); });
    await page.waitForSelector('#rc-root .rc-findings', { timeout: 10000 });
    await shot(page, '12_rincian_anggaran.png', { waitMs: 550 });

    // 13. Rincian — Pengadaan
    await page.evaluate(() => { window.scrollTo(0, 0); _openRincian('pengadaan'); });
    await page.waitForSelector('#rc-tb-paket tr', { timeout: 10000 });
    await shot(page, '13_rincian_pengadaan.png', { waitMs: 500 });

    // 16. Modal Detail Baris (#modal-hd) from Pengadaan
    await page.click('#rc-tb-paket tr >> nth=0');
    await page.waitForSelector('#modal-hd:not(.n-hidden)', { timeout: 6000 });
    await shot(page, '16_modal_detail_baris.png', { waitMs: 350 });
    await page.evaluate(() => { if (typeof _hdClose === 'function') _hdClose(); });

    // 14. Rincian — Operasi
    await page.evaluate(() => { window.scrollTo(0, 0); _openRincian('operasi'); });
    await page.waitForSelector('#rc-tb-kapal tr', { timeout: 10000 });
    await shot(page, '14_rincian_operasi.png', { waitMs: 550 });

    // 15. Rincian — Kepatuhan Lapor
    await page.evaluate(() => { window.scrollTo(0, 0); _openRincian('kepatuhan'); });
    await page.waitForSelector('.rc-matrix', { timeout: 10000 });
    await shot(page, '15_rincian_kepatuhan.png', { waitMs: 500 });

    // 17. Kapal Terbaik
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('kapal-terbaik'); });
    await page.waitForSelector('#kt-podium-container .kt-podium-slot, #kt-table-body tr', { timeout: 10000 });
    await shot(page, '17_kapal_terbaik.png', { waitMs: 500 });

    // 18. Profil Kapal (KP. ORCA 01)
    await page.evaluate(() => { window.scrollTo(0, 0); _openProfilKapal('KP-ORCA-01'); });
    await page.waitForSelector('#pk-kpi .pk-spec-strip', { timeout: 10000 });
    await shot(page, '18_profil_kapal.png', { waitMs: 500 });

    // 19. Kegiatan Direktorat
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('kegiatan'); });
    await page.waitForSelector('#kgd-history-wrap tr', { timeout: 10000 });
    await shot(page, '19_kegiatan_list.png', { waitMs: 450 });

    // 20. Modal Catat Kegiatan Direktorat
    await page.click('#kgd-btn-open-form');
    await page.waitForSelector('#modal-kgd-form:not(.n-hidden)', { timeout: 6000 });
    await shot(page, '20_kegiatan_form_modal.png', { waitMs: 350 });
    await page.evaluate(() => { if (typeof closeModal === 'function') closeModal('modal-kgd-form'); });

    // 21a. Riwayat Laporan Masuk
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('riwayat'); });
    await page.waitForSelector('#riw-history-wrap tr', { timeout: 10000 });
    await shot(page, '21_riwayat.png', { waitMs: 450 });

    // 21b. Notifikasi
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('notifikasi'); });
    await page.waitForSelector('#ntf-list .ntf-item, #ntf-list tr, #ntf-list', { timeout: 10000 });
    await shot(page, '21b_notifikasi.png', { waitMs: 450 });

    // 22. Dialog Cetak Laporan (with Pengaturan Lanjutan open)
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('overview'); });
    await page.waitForSelector('#ov-exec-body tr', { timeout: 10000 });
    await page.waitForTimeout(450);
    await page.evaluate(() => { window.__origPrint = window.print; window.print = () => {}; NDPrint.open('overview'); });
    await page.waitForSelector('#modal-nd-print:not(.n-hidden)', { timeout: 6000 });
    await page.click('#nd-adv-box > summary');
    await page.waitForTimeout(200);
    await shot(page, '22_cetak_modal.png', { waitMs: 300 });

    // 23a. Render Cetak Nota Dinas (Page 1 — Internal Tanpa Logo) + 23c Lampiran (Page 2)
    await page.selectOption('#nd-f-type', 'nota_dinas');
    await page.fill('#nd-f-nomor', 'B.042/DJPSDKP.3/TU.210/VI/2026');
    await page.fill('#nd-f-tgl', '2026-06-15');
    await page.click('#nd-btn-execute');
    await page.waitForSelector('#nd-print-root .nd-doc', { state: 'attached', timeout: 6000 });
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      // Isolate Page 1 visually on a single A4 canvas
      const apps = document.querySelectorAll('#nd-print-root .nd-appendix');
      apps.forEach((a) => { a.style.display = 'none'; });
      document.body.style.padding = '14mm 14mm 20mm 14mm';
      document.body.style.boxSizing = 'border-box';
    });
    await shot(page, '23a_cetak_nota_dinas.png', { waitMs: 250 });

    await page.evaluate(() => {
      const mp = document.querySelector('#nd-print-root .nd-main-page');
      if (mp) mp.style.display = 'none';
      const apps = document.querySelectorAll('#nd-print-root .nd-appendix');
      if (apps[0]) apps[0].style.display = 'block';
      window.scrollTo(0, 0);
    });
    await shot(page, '23c_cetak_lampiran.png', { waitMs: 250 });

    // Reset & 23b. Render Cetak Surat Dinas (Page 1 — Berlogo KKP 36mm)
    await page.evaluate(() => {
      document.body.style.padding = '';
      window.dispatchEvent(new Event('afterprint'));
    });
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => { NDPrint.open('overview'); });
    await page.waitForSelector('#modal-nd-print:not(.n-hidden)', { timeout: 6000 });
    await page.selectOption('#nd-f-type', 'surat_dinas');
    await page.click('#nd-adv-box > summary');
    await page.fill('#nd-f-nomor', 'B.043/DJPSDKP.3/PW.340/VI/2026');
    await page.fill('#nd-f-tgl', '2026-06-15');
    await page.click('#nd-btn-execute');
    await page.waitForSelector('#nd-print-root .nd-doc', { state: 'attached', timeout: 6000 });
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const apps = document.querySelectorAll('#nd-print-root .nd-appendix');
      apps.forEach((a) => { a.style.display = 'none'; });
      document.body.style.padding = '14mm 14mm 20mm 14mm';
      document.body.style.boxSizing = 'border-box';
    });
    await shot(page, '23b_cetak_surat_dinas.png', { waitMs: 250 });
    await page.evaluate(() => {
      document.body.style.padding = '';
      window.dispatchEvent(new Event('afterprint'));
      if (window.__origPrint) window.print = window.__origPrint;
    });
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Switch to SUPERADMIN for Master Data & Admin Panel (all 4 tabs)
    await page.evaluate(() => {
      window.__manualSetUser({ role: 'SUPERADMIN', nama: 'Surya Pratama, S.Kom.' });
      APP.user.role = 'SUPERADMIN';
      APP.user.nama = 'Surya Pratama, S.Kom.';
      if (typeof _renderDock === 'function') _renderDock();
    });

    // 24. Data Acuan (Master Data — Kapal)
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('master-data'); });
    await page.waitForSelector('#md-kapal-wrap .n-table', { timeout: 10000 });
    await shot(page, '24_master_data.png', { waitMs: 450 });

    // 25. Pengaturan & Akses — Manajemen Pengguna
    await page.evaluate(() => { window.scrollTo(0, 0); _routeTo('kelola-akun'); });
    await page.waitForSelector('#ka-approval-table-wrap .n-table', { timeout: 10000 });
    await page.click('#adn-tab-pengguna');
    await page.waitForSelector('#adn-users-wrap .n-table', { timeout: 10000 });
    await shot(page, '25_admin_users.png', { waitMs: 450 });

    // 26. Pengaturan & Akses — Sumber Data Unit, Looker Mart & Pre-Warmer Cache
    await page.click('#adn-tab-satelit');
    await page.waitForSelector('#adn-sat-wrap .n-table', { timeout: 10000 });
    await shot(page, '26_admin_sumber_looker.png', { waitMs: 450 });

    console.log('[DONE] All Radar POA 2x Retina screenshots captured to:', OUT_DIR);
  } finally {
    await browser.close();
    server.close();
  }
})();
