const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/realisasi_2026.json'), 'utf8'));
const { buildRincianSheets } = require('./fixtures/rincian_fixtures');

function matrixToObjs(matrix) {
  const hdr = matrix[0];
  return matrix.slice(1).map((r) => {
    const o = {};
    hdr.forEach((h, i) => { o[h] = r[i]; });
    return o;
  });
}

function createRealisasiSandbox(opts = {}) {
  const fixedNowMs = new Date('2026-12-11T09:00:00+07:00').getTime();
  const RealDate = Date;
  function FakeDate(...args) {
    if (args.length === 0) return new RealDate(fixedNowMs);
    return new RealDate(...args);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => fixedNowMs;
  FakeDate.parse = (s) => RealDate.parse(s);
  FakeDate.UTC = (...args) => RealDate.UTC(...args);
  Object.setPrototypeOf(FakeDate, RealDate);

  const sheets = buildRincianSheets(new RealDate(fixedNowMs));
  sheets.TX_TataUsaha = matrixToObjs(FIXTURE.TX_TataUsaha);
  if (!opts.withoutRO) {
    sheets.TX_Anggaran_RO = matrixToObjs(FIXTURE.TX_Anggaran_RO);
  }

  const cacheMap = new Map();
  const propsMap = new Map([
    ['MASTER_SS_ID', 'SS-MASTER'],
    ['PUSAT_SS_ID', 'SS-PUSAT'],
    ['SIKAP_SS_ID', 'SS-SIKAP'],
    ['NAKHODA_SS_ID', 'SS-NAKHODA']
  ]);

  const ctx = {
    console,
    Date: FakeDate,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    Logger: { log: () => {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propsMap.has(k) ? propsMap.get(k) : null)
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cacheMap.has(k) ? cacheMap.get(k) : null),
        getAll: (ks) => {
          const out = {};
          ks.forEach((k) => { if (cacheMap.has(k)) out[k] = cacheMap.get(k); });
          return out;
        },
        put: (k, v) => cacheMap.set(k, String(v)),
        putAll: (obj) => Object.keys(obj).forEach((k) => cacheMap.set(k, String(obj[k]))),
        remove: (k) => cacheMap.delete(k)
      })
    },
    Utilities: {
      formatDate: (d, tz) => {
        const dt = new RealDate(d.getTime() + (tz === 'GMT+7' ? 7 * 3600000 : 0));
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const day = String(dt.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    },
    _requireSession: () => ({ userId: 'USR-DIR', role: 'DIREKTUR', status: 'APPROVED', divisiId: '' }),
    _getSession: () => ({ userId: 'USR-DIR', role: 'DIREKTUR', status: 'APPROVED', divisiId: '' }),
    openMasterSheet: (sheetName) => ({ __sheetName: sheetName }),
    openTransaksiSheet: (sheetName) => ({ __sheetName: sheetName }),
    sheetToObjects: (sheet) => (sheets[sheet.__sheetName] || []).map((r) => ({ ...r })),
    readSatelliteRows: (propKeys, sheetName, activeOnly) => {
      const pk = Array.isArray(propKeys) ? propKeys[0] : propKeys;
      const ssId = propsMap.get(pk) || null;
      let rows = (sheets[sheetName] || []).map((r) => ({ ...r }));
      if (activeOnly) {
        rows = rows.filter((r) => String(r.Status || '').toUpperCase() === 'ACTIVE');
      }
      return { connected: true, ssId, rows, error: null };
    }
  };

  vm.createContext(ctx);
  ['utils/Constants.js', 'utils/DateUtil.js', 'services/AggregatorService.js', 'services/DashboardService.js', 'services/RincianService.js']
    .forEach((rel) => {
      vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
    });

  return { ctx };
}

test('1. _aggIngestSikap: Pagu per bulan tepat, penyesuaian akrual Sept negatif, & ringkasan Kegiatan Des eksak', () => {
  const { ctx } = createRealisasiSandbox();

  // Oktober 2026: Pagu 392.671.146.000
  const ytdOct = { startDate: new Date(2026, 0, 1), endDate: new Date(2026, 9, 31, 23, 59, 59, 999) };
  const aggOct = ctx._aggIngestSikap(ytdOct, ytdOct, null, ['2026-08', '2026-09', '2026-10']);
  assert.equal(aggOct.anggaran.paguTotal, 392671146000);
  assert.equal(aggOct.anggaran.realisasiSP2D, 319686728973);
  assert.equal(aggOct.anggaran.realisasiAkrual, 363365288257);
  assert.equal(aggOct.anggaran.roLatestBulan, '2026-10');

  // Desember 2026: Cocok eksak PDF 11 Des
  const ytdDec = { startDate: new Date(2026, 0, 1), endDate: new Date(2026, 11, 31, 23, 59, 59, 999) };
  const aggDec = ctx._aggIngestSikap(ytdDec, ytdDec, null, ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.equal(aggDec.anggaran.paguTotal, 422642402000);
  assert.equal(aggDec.anggaran.realisasiSP2D, 378592995733);
  assert.equal(aggDec.anggaran.sp2dPct, 89.58);
  assert.equal(aggDec.anggaran.realisasiAkrual, 415457285564);
  assert.equal(aggDec.anggaran.akrualPct, 98.3);
  assert.equal(aggDec.anggaran.ketersediaanDana, 7185116436);
  assert.equal(aggDec.anggaran.akrualMonthly[1], -30286699692);
  assert.equal(aggDec.anggaran.kegiatanSummary.length, 3);
  assert.equal(aggDec.anggaran.kegiatanSummary[0].kode, '2350');
  assert.equal(aggDec.anggaran.kegiatanSummary[0].pagu, 417458565000);
});

test('2. _rcAnggaran: section rincian_ro, chart ang-output, & summary Ketersediaan Dana akurat', () => {
  const { ctx } = createRealisasiSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'anggaran', { mode: 'monthly', month: 12, year: 2026 });
  assert.equal(res.success, true);
  const d = res.data;

  const kd = d.summary.find((s) => s.label === 'Ketersediaan Dana');
  assert.ok(kd);
  assert.equal(kd.value, 7185116436);

  const roSec = d.sections.find((s) => s.id === 'rincian_ro');
  assert.ok(roSec);
  assert.equal(roSec.rows.length, 24);
  assert.ok(roSec.rows.every((r) => !/^[A-Z0-9]+_[A-Z0-9_]+$/.test(r.sumber)));

  const outChart = d.charts.find((c) => c.id === 'ang-output');
  assert.ok(outChart);
  assert.equal(outChart.labels.length, 8);
  assert.equal(outChart.datasets[0].data[0], 292262901000);

  const bulananSec = d.sections.find((s) => s.id === 'bulanan');
  const decRow = bulananSec.rows.find((r) => r._id === '2026-12');
  assert.equal(decRow.kumSp2d, 378592995733);
});

test('3. _rcAnggaran tanpa TX_Anggaran_RO tetap kompatibel dengan baseline', () => {
  const { ctx } = createRealisasiSandbox({ withoutRO: true });
  const res = ctx.rincian_get('TOK_DIR', 'anggaran', { mode: 'monthly', month: 12, year: 2026 });
  assert.equal(res.success, true);
  assert.equal(res.data.sections.some((s) => s.id === 'rincian_ro'), false);
  assert.equal(res.data.sections.some((s) => s.id === 'bulanan'), true);
});
