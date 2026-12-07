/**
 * tests/rincian.test.js
 * Unit & integration test suite Fase 8 (Rincian Data) dalam Node VM sandbox.
 * Mencakup RBAC, 7 builder domain, anti-Date/anti-enum-mentah/anti-PII,
 * satelit terputus, dan cache berpotongan > 90 KB.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { buildRincianSheets } = require('./fixtures/rincian_fixtures');

const FIXED_NOW_MS = new Date('2026-06-14T09:00:00+07:00').getTime();

function makeFixedDateClass(nowMs) {
  const RealDate = Date;
  function FakeDate(...args) {
    if (args.length === 0) return new RealDate(nowMs);
    return new RealDate(...args);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => nowMs;
  FakeDate.parse = (s) => RealDate.parse(s);
  FakeDate.UTC = (...args) => RealDate.UTC(...args);
  Object.setPrototypeOf(FakeDate, RealDate);
  return FakeDate;
}

function createRincianSandbox(opts = {}) {
  const sheets = opts.sheets || buildRincianSheets(new Date(FIXED_NOW_MS));
  const disconnected = !!opts.disconnected;
  const cacheMap = new Map();
  const propsMap = new Map([
    ['MASTER_SS_ID', 'SS-MASTER'],
    ['PUSAT_SS_ID', 'SS-PUSAT'],
    ['SIKAP_SS_ID', disconnected ? '' : 'SS-SIKAP'],
    ['NAKHODA_SS_ID', disconnected ? '' : 'SS-NAKHODA'],
    ['OPERASI_SS_ID', disconnected ? '' : 'SS-OPERASI']
  ]);

  const tokenRoles = {
    TOK_SA:  { userId: 'USR-SA',  role: 'SUPERADMIN', status: 'APPROVED', divisiId: '' },
    TOK_DIR: { userId: 'USR-DIR', role: 'DIREKTUR',   status: 'APPROVED', divisiId: '' },
    TOK_KDV: { userId: 'USR-KDV', role: 'KADIV',      status: 'APPROVED', divisiId: 'DIV-TU' },
    TOK_STF: { userId: 'USR-STF', role: 'STAF',       status: 'APPROVED', divisiId: 'DIV-TU' }
  };

  const FakeDate = makeFixedDateClass(FIXED_NOW_MS);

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
          const res = {};
          ks.forEach((k) => { if (cacheMap.has(k)) res[k] = cacheMap.get(k); });
          return res;
        },
        put: (k, v) => { cacheMap.set(k, String(v)); },
        putAll: (obj) => {
          Object.keys(obj).forEach((k) => cacheMap.set(k, String(obj[k])));
        },
        remove: (k) => { cacheMap.delete(k); }
      })
    },
    Utilities: {
      formatDate: (d, tz, fmt) => {
        const dt = new Date(d.getTime() + (tz === 'GMT+7' ? 7 * 3600000 : 0));
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const day = String(dt.getUTCDate()).padStart(2, '0');
        if (fmt === 'yyyy-MM-dd') return `${y}-${m}-${day}`;
        return `${y}-${m}-${day}`;
      }
    },
    _requireSession: (token) => {
      if (!tokenRoles[token]) throw new Error('UNAUTHORIZED: Token tidak valid');
      return tokenRoles[token];
    },
    _getSession: (token) => tokenRoles[token] || null,
    openMasterSheet: (sheetName) => ({ __sheetName: sheetName }),
    openTransaksiSheet: (sheetName) => ({ __sheetName: sheetName }),
    sheetToObjects: (sheet) => {
      if (!sheet || !sheet.__sheetName) return [];
      return (sheets[sheet.__sheetName] || []).map((r) => ({ ...r }));
    },
    readSatelliteRows: (propKeys, sheetName, activeOnly) => {
      if (disconnected) return { connected: false, ssId: null, rows: [], error: 'Belum terhubung' };
      const pk = Array.isArray(propKeys) ? propKeys[0] : propKeys;
      const ssId = propsMap.get(pk) || null;
      if (!ssId) return { connected: false, ssId: null, rows: [], error: 'Belum terhubung' };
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

  return { ctx, cacheMap, sheets };
}

const FILTER_JUN_2026 = { mode: 'monthly', month: 6, year: 2026 };

test('1. RBAC menolak STAF & domain tak dikenal, mengizinkan pimpinan', () => {
  const { ctx } = createRincianSandbox();

  const stafRes = ctx.rincian_get('TOK_STF', 'anggaran', FILTER_JUN_2026);
  assert.equal(stafRes.success, false);
  assert.match(stafRes.error, /UNAUTHORIZED/i);

  const badDom = ctx.rincian_get('TOK_DIR', 'hantu', FILTER_JUN_2026);
  assert.equal(badDom.success, false);

  for (const tok of ['TOK_SA', 'TOK_DIR', 'TOK_KDV']) {
    const ok = ctx.rincian_get(tok, 'anggaran', FILTER_JUN_2026);
    assert.equal(ok.success, true);
    assert.equal(ok.data.domain, 'anggaran');
  }
});

test('2. Domain Anggaran: kumulatif SP2D, revisi pagu, minggu kosong, dan proyeksi tepat', () => {
  const { ctx, sheets } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'anggaran', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const expectedSp2d = sheets.TX_TataUsaha
    .filter((r) => r.Status === 'ACTIVE')
    .reduce((sum, r) => sum + r.RealisasiSP2D_Reguler_Minggu + r.RealisasiSP2D_ABT_Minggu, 0);
  const bulananSec = d.sections.find((s) => s.id === 'bulanan');
  const junRow = bulananSec.rows.find((r) => r._id === '2026-06');
  assert.equal(junRow.kumSp2d, expectedSp2d);
  assert.equal(junRow.pctPagu, Math.round((expectedSp2d / 128400000000) * 1000) / 10);

  const revSec = d.sections.find((s) => s.id === 'revisi');
  assert.equal(revSec.rows.length, 1);
  assert.equal(revSec.rows[0].catatan, 'Revisi DIPA Ke-2');

  const mingguanSec = d.sections.find((s) => s.id === 'mingguan');
  assert.equal(mingguanSec.rows.length, 26);

  // Proyeksi: bulan berjalan = 6 -> rata = sp2dYtd/6, proyeksi = (sp2dYtd*2)/128.4M*100
  const expectedProj = Math.min(150, Math.round(((expectedSp2d * 2) / 128400000000) * 1000) / 10);
  const projSum = d.summary.find((s) => s.label === 'Proyeksi Akhir Tahun');
  assert.equal(projSum.value, expectedProj);

  assert.ok(d.findings.some((f) => /minggu belum ada laporan/i.test(f.text)));
});

test('3. Domain Pengadaan: baris terbaru, deviasi 18 poin, temuan, riwayat, & SUPERSEDED terabaikan', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'pengadaan', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const pktSec = d.sections.find((s) => s.id === 'paket');
  assert.equal(pktSec.rows.length, 10);

  const pkt01 = pktSec.rows.find((r) => r._id === 'PKT-2026-001');
  assert.equal(pkt01.tahap, 'Pelaksanaan'); // bukan Selesai dari baris SUPERSEDED
  assert.equal(pkt01.deviasiRank, 18);
  assert.equal(pkt01._history.rows.length, 3);

  assert.ok(d.findings.some((f) => /selisih progres fisik dan keuangan/i.test(f.text)));
  // Karena filter bulan = 6 (Juni) belum "setelah Juni", coba filter Juli untuk temuan telat
  const julRes = ctx.rincian_get('TOK_DIR', 'pengadaan', { mode: 'monthly', month: 7, year: 2026 });
  assert.ok(julRes.data.findings.some((f) => /persiapan atau pemilihan setelah Juni/i.test(f.text)));
});

test('4. Domain Aset BMN: kondisi, kendaraan jatuh tempo, rusak berat aktif, verifikasi > 1 tahun', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'bmn', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const sumTotal = d.summary.find((s) => s.label === 'Total Unit BMN');
  assert.equal(sumTotal.value, 60);
  const sumRb = d.summary.find((s) => s.label === 'Rusak Berat');
  assert.equal(sumRb.value, 8);

  const kendSec = d.sections.find((s) => s.id === 'kendaraan');
  assert.equal(kendSec.rows.length, 4);
  assert.equal(kendSec.rows[0].status.text, 'Lewat jatuh tempo');
  assert.equal(kendSec.rows[0].status.tone, 'crit');

  assert.ok(d.findings.some((f) => f.tone === 'crit' && /melewati jatuh tempo pajak/i.test(f.text)));
  assert.ok(d.findings.some((f) => /5 aset rusak berat belum diusulkan penghapusan/i.test(f.text)));
  assert.ok(d.findings.some((f) => /6 aset belum diverifikasi fisik/i.test(f.text)));
});

test('5. Domain Awak Kapal: sertifikat, kekurangan Mualim I, kontrak, disparitas, & nol PII', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'awak', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const sumExp = d.summary.find((s) => s.label === 'Sertifikat Kedaluwarsa');
  assert.equal(sumExp.value, 3);

  const srtSec = d.sections.find((s) => s.id === 'sertifikat');
  const expRows = srtSec.rows.filter((r) => r.sisa < 0);
  const warnRows = srtSec.rows.filter((r) => r.sisa >= 0);
  assert.equal(expRows.length, 3);
  assert.equal(warnRows.length, 4);

  const krgSec = d.sections.find((s) => s.id === 'kekurangan');
  assert.equal(krgSec.rows.length, 1);
  assert.equal(krgSec.rows[0].kurang, 'Mualim I kurang 1');

  const ktrSec = d.sections.find((s) => s.id === 'kontrak');
  assert.equal(ktrSec.rows.length, 2);

  const dispSec = d.sections.find((s) => s.id === 'disparitas');
  assert.equal(dispSec.rows.length, 2);

  // Pastikan zero PII
  const rawStr = JSON.stringify(d);
  assert.ok(!/"(NIP|NomorIdentitas|UkuranBaju|UkuranSepatu)"/.test(rawStr), 'PII keys tidak boleh muncul');
  assert.ok(!rawStr.includes('1985010120101210'), 'NIP tidak boleh muncul');
});

test('6. Domain Armada: 34 kapal, galangan sesuai seed, & aset KP-ORCA-01 terbaca', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'armada', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const kapalSec = d.sections.find((s) => s.id === 'kapal');
  assert.equal(kapalSec.rows.length, 34);

  const orca01 = kapalSec.rows.find((r) => r._id === 'KP-ORCA-01');
  assert.equal(orca01.aset, 3);
  assert.equal(orca01.sijil.text, 'Laik');

  const hiu01 = kapalSec.rows.find((r) => r._id === 'KP-HIU-01');
  assert.equal(hiu01.sijil.text, 'Kurang');

  const sumGal = d.summary.find((s) => s.label === 'Pemeliharaan Galangan');
  assert.equal(sumGal.value, 2);
});

test('7. Domain Kegiatan: baris dalam periode, lampiran, & _ref TX_KegiatanDirektorat', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'kegiatan', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  const kegSec = d.sections.find((s) => s.id === 'kegiatan');
  assert.equal(kegSec.rows.length, 4); // 4 kegiatan di bulan Juni (VOID diabaikan)
  const kgd01 = kegSec.rows.find((r) => r._id === 'KGD-2026-0001');
  assert.equal(kgd01.lampiran, 2);
  assert.deepEqual(Array.from([kgd01._ref.sheet, kgd01._ref.rowId]), ['TX_KegiatanDirektorat', 'KGD-2026-0001']);
  assert.ok(d.findings.some((f) => /2 kegiatan belum memiliki lampiran dokumentasi/i.test(f.text)));
});

test('8. Domain Kepatuhan: matriks 7 divisi x 8 minggu, 4 divisi off, TU, Pengawakan & Operasi terhubung sesuai fixture', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'kepatuhan', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  assert.equal(d.matrix.cols.length, 8);
  assert.equal(d.matrix.rows.length, 7);
  const offRows = d.matrix.rows.filter((r) => r.cells.every((c) => c.state === 'off'));
  assert.equal(offRows.length, 4);

  const tuRow = d.matrix.rows.find((r) => r.label === 'Tata Usaha');
  assert.equal(tuRow.cells[7].state, 'ok'); // 2026-06-W02 melapor
  const awkRow = d.matrix.rows.find((r) => r.label === 'Pengawakan');
  assert.equal(awkRow.cells[7].state, 'ok'); // 2026-06-W02 melapor
  const opsRow = d.matrix.rows.find((r) => r.label === 'Operasi');
  assert.equal(opsRow.cells[7].state, 'ok'); // 2026-06-11 / 2026-06-12 melapor
});

test('9. Global kontrak payload: nol objek Date, nol token mentah ALL_CAPS_UNDERSCORE, findings bersih <= 5', () => {
  const { ctx } = createRincianSandbox();
  const rawEnumRe = /\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/;

  function walkCheck(val, keyPath) {
    assert.ok(!(val instanceof Date) && !(val instanceof ctx.Date), `Objek Date bocor di ${keyPath}`);
    if (typeof val === 'string') {
      const skip = /(?:^|\.)(_id|_navKapalId|_evidenceUrl|exportName)$|_ref\.|url$/i.test(keyPath);
      if (!skip) {
        assert.ok(!rawEnumRe.test(val), `Token enum mentah ditemukan di ${keyPath}: "${val}"`);
      }
      return;
    }
    if (Array.isArray(val) || (val && typeof val === 'object' && Object.prototype.toString.call(val) === '[object Array]')) {
      for (let i = 0; i < val.length; i++) walkCheck(val[i], `${keyPath}[${i}]`);
      return;
    }
    if (val && typeof val === 'object') {
      Object.keys(val).forEach((k) => walkCheck(val[k], keyPath ? `${keyPath}.${k}` : k));
    }
  }

  for (const domain of ['anggaran', 'pengadaan', 'bmn', 'awak', 'armada', 'operasi', 'kegiatan', 'kepatuhan']) {
    const res = ctx.rincian_get('TOK_DIR', domain, FILTER_JUN_2026);
    assert.equal(res.success, true, `Domain ${domain} gagal`);
    const d = res.data;
    assert.ok(d.findings.length <= 5, `Findings ${domain} melebihi 5`);
    d.findings.forEach((f) => {
      assert.ok(!/\.$/.test(f.text), `Finding ${domain} diakhiri titik: ${f.text}`);
    });
    walkCheck(d, domain);
  }
});

test('10. Satelit terputus mengembalikan source.connected === false tanpa error', () => {
  const { ctx } = createRincianSandbox({ disconnected: true });
  for (const domain of ['anggaran', 'pengadaan', 'bmn', 'awak', 'operasi']) {
    const res = ctx.rincian_get('TOK_DIR', domain, FILTER_JUN_2026);
    assert.equal(res.success, true);
    assert.equal(res.data.source.connected, false);
    assert.equal(res.data.sections.length, 0);
  }
});

test('11. Cache berpotongan > 90 KB menyimpan multi-chunk dan mengembalikan payload identik (fromCache: true)', () => {
  const sheets = buildRincianSheets(new Date(FIXED_NOW_MS));
  const baseAset = sheets.TX_BMN_Aset.slice(0, 60);
  const bigAset = [];
  for (let rep = 0; rep < 25; rep++) {
    baseAset.forEach((r, idx) => {
      bigAset.push({
        ...r,
        RowID: `BMN-BIG-${rep}-${idx}`,
        AsetID: `BMN-BIG-A-${rep}-${idx}`,
        NUP: rep * 100 + idx + 1,
        Keterangan: `${r.Keterangan} — verifikasi lapangan berkala batch ${rep} unit inventaris operasional`
      });
    });
  }
  sheets.TX_BMN_Aset = bigAset;

  const { ctx, cacheMap } = createRincianSandbox({ sheets });
  const first = ctx.rincian_get('TOK_DIR', 'bmn', FILTER_JUN_2026);
  assert.equal(first.success, true);
  assert.equal(first.data.fromCache, false);
  assert.equal(first.data.sections[0].totalRows, 1500);

  let nVal = 0;
  for (const [k, v] of cacheMap.entries()) {
    if (k.endsWith('_n') && k.includes('_bmn_')) nVal = parseInt(v, 10);
  }
  assert.ok(nVal > 1, `Harus tersimpan dalam > 1 chunk (aktual: ${nVal})`);

  const second = ctx.rincian_get('TOK_DIR', 'bmn', FILTER_JUN_2026);
  assert.equal(second.success, true);
  assert.equal(second.data.fromCache, true);
  assert.deepEqual(
    JSON.parse(JSON.stringify({ ...second.data, fromCache: false })),
    JSON.parse(JSON.stringify({ ...first.data, fromCache: false }))
  );
});

test('12. Domain Operasi: seluruh DATA_KAPAL, DATA_RUMPON, JADWAL_OPERASI, & QUALITY teragregasi bersih beserta koordinat peta', () => {
  const { ctx } = createRincianSandbox();
  const res = ctx.rincian_get('TOK_DIR', 'operasi', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;

  assert.equal(d.source.connected, true);
  assert.equal(d.sections.length, 4);

  const kapalSec = d.sections.find((s) => s.id === 'kapal');
  assert.equal(kapalSec.rows.length, 5);
  const kpl01 = kapalSec.rows.find((r) => r._id === 'KPL-001');
  assert.equal(kpl01.tanggal, '2026-02-13'); // Excel serial 46066 terkonversi
  const kpl04 = kapalSec.rows.find((r) => r._id === 'KPL-004');
  assert.equal(kpl04.klasifikasi.text, 'KIA');
  assert.equal(kpl04.kategori, 'Lain-Lain (People Smuggling)');

  const rumponSec = d.sections.find((s) => s.id === 'rumpon');
  assert.equal(rumponSec.rows.length, 3);
  assert.equal(rumponSec.rows.find((r) => r._id === 'RMP-001').wpp, 'WPP 713');

  const qualSec = d.sections.find((s) => s.id === 'kualitas');
  assert.equal(qualSec.rows.length, 6);

  assert.equal(d.mapData.kapal.length, 5);
  assert.equal(d.mapData.rumpon.length, 3);
  assert.equal(d.mapData.pangkalan.length, 20);
  assert.ok(!/Stasiun PSDKP/i.test(JSON.stringify(d)), 'Label Stasiun PSDKP tidak boleh tampil di output rincian');
  assert.equal(d.summary.find((s) => s.label === 'Kapal Ditindak').value, 5);
  assert.equal(d.summary.find((s) => s.label === 'Kapal Ikan Asing').value, 2);
  assert.equal(d.summary.find((s) => s.label === 'Objek Rumpon & Ponton').value, 5);
});

test('13. Domain Pengadaan (Fase 1 Kontrak BAST): PPK/PIC, target BAST terlambat/kritis, selesai BAST, & nol token mentah', () => {
  const sheets = buildRincianSheets(new Date(FIXED_NOW_MS));
  const findLatestRow = (pid) => {
    const matches = sheets.TX_Paket_Progres.filter((r) => r.Status === 'ACTIVE' && r.PaketID === pid);
    return matches[matches.length - 1];
  };
  const nowRef = new Date(FIXED_NOW_MS);
  const ymdOffset = (days) => {
    const d = new Date(nowRef.getFullYear(), nowRef.getMonth(), nowRef.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  Object.assign(findLatestRow('PKT-2026-001'), {
    PIC_Kontrak: 'Pak Hamzah',
    PPK: 'Pak Nanang',
    TahapPekerjaan: 'PELAKSANAAN',
    TglTargetBAST: ymdOffset(-5),
    SumberDana: 'RM',
    AdendumKe: 1
  });
  Object.assign(findLatestRow('PKT-2026-002'), {
    PIC_Kontrak: 'Pak Oji',
    PPK: 'Pak Nanang',
    TahapPekerjaan: 'PELAKSANAAN',
    TglTargetBAST: ymdOffset(6),
    SumberDana: 'PNBP'
  });
  Object.assign(findLatestRow('PKT-2026-004'), {
    PIC_Kontrak: 'Pak Hamzah',
    TahapPekerjaan: 'BAST',
    TglTargetBAST: ymdOffset(-2),
    NomorBAST: 'BAST/101/POA/2026',
    TglBAST: ymdOffset(-3)
  });

  const { ctx } = createRincianSandbox({ sheets });
  const res = ctx.rincian_get('TOK_DIR', 'pengadaan', FILTER_JUN_2026);
  assert.equal(res.success, true);
  const d = res.data;
  const rows = d.sections.find((s) => s.id === 'paket').rows;

  const rowLate = rows.find((r) => r._id === 'PKT-2026-001');
  assert.equal(rowLate.pic, 'Pak Hamzah');
  assert.equal(rowLate.tenggat.tone, 'crit');
  assert.match(rowLate.tenggat.text, /Terlambat 5 hr/);

  const rowCrit = rows.find((r) => r._id === 'PKT-2026-002');
  assert.equal(rowCrit.tenggat.tone, 'warn');
  assert.match(rowCrit.tenggat.text, /Kritis H-6/);

  const rowBast = rows.find((r) => r._id === 'PKT-2026-004');
  assert.equal(rowBast.tenggat.tone, 'ok');
  assert.equal(rowBast.tenggat.text, 'Selesai BAST');

  assert.ok(d.findings.some((f) => /melewati target tanggal BAST/i.test(f.text)));
  assert.ok(!/\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/.test(JSON.stringify(d)), 'Tidak boleh ada enum UPPER_SNAKE_CASE di output Rincian Pengadaan');
});
