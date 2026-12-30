/**
 * services/AggregatorService.js
 * Engine Konsolidasi Lintas Spreadsheet (Federated Ingestion) & In-Memory Cache.
 *
 * Sumber data aktif:
 *   1. SIKAP   (RadarPOA_SIKAP_DB   via SIKAP_SS_ID / TU_SS_ID)
 *   2. NAKHODA (RadarPOA_Nakhoda_DB via NAKHODA_SS_ID / AWAK_SS_ID)
 *   3. PUSAT   (RadarPOA_Pusat_DB   — TX_KegiatanDirektorat)
 *
 * Sumber data masa depan (degradasi aman jika belum dikonfigurasi):
 *   4. SISTIK  (SISTIK_SS_ID)
 *   5. SIAGA   (SIAGA_SS_ID)
 *   6. SUBDIT OPERASI KAPAL PENGAWAS DAN PESAWAT PATROLI (OPERASI_SS_ID)
 *
 * Cache: CacheService.getScriptCache() TTL 900 detik (15 menit), dapat di-invalidate
 * paksa melalui radar_triggerSyncNow(token).
 */

var _AGG_CACHE_TTL_SEC       = 900; // 15 menit (ARCHITECTURE.md §4)
var _AGG_VER_KEY             = 'RADAR_AGG_VERSION';
var _AGG_CACHE_CHUNK_LEN     = 85000;
var _AGG_SNAPSHOT_CHUNK_LEN  = 45000;
var _AGG_SNAPSHOT_MAX_AGE_MS = 30 * 60 * 1000;

// ===========================================================================
// 3-TIER CACHING (CHUNKED RAM + SHEET SNAPSHOT + PRE-WARMER)
// ===========================================================================

function _aggCachePutChunked(key, obj, ttlSec) {
  try {
    var cache = CacheService.getScriptCache();
    var json = JSON.stringify(obj);
    var chunkLen = _AGG_CACHE_CHUNK_LEN;
    var chunks = Math.ceil(json.length / chunkLen) || 1;
    var map = {};
    map[key + '_n'] = String(chunks);
    for (var i = 0; i < chunks; i++) {
      map[key + '_' + i] = json.substring(i * chunkLen, (i + 1) * chunkLen);
    }
    var ttl = ttlSec || _AGG_CACHE_TTL_SEC;
    if (typeof cache.putAll === 'function') {
      cache.putAll(map, ttl);
    } else {
      Object.keys(map).forEach(function (k) { cache.put(k, map[k], ttl); });
    }
    return chunks;
  } catch (e) {
    Logger.log('[_aggCachePutChunked] Cache put skipped: ' + e.message);
    return 0;
  }
}

function _aggCacheGetChunked(key) {
  try {
    var cache = CacheService.getScriptCache();
    var nRaw = cache.get(key + '_n');
    if (!nRaw) {
      var legacy = cache.get(key);
      if (legacy) {
        try { return JSON.parse(legacy); } catch (eLeg) { return null; }
      }
      return null;
    }
    var n = parseInt(nRaw, 10);
    if (!n || n < 1) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(key + '_' + i);
    var got = (typeof cache.getAll === 'function')
      ? cache.getAll(keys)
      : keys.reduce(function (acc, k) { acc[k] = cache.get(k); return acc; }, {});
    var parts = [];
    for (var j = 0; j < n; j++) {
      var part = got[key + '_' + j];
      if (part === null || part === undefined) return null;
      parts.push(part);
    }
    return JSON.parse(parts.join(''));
  } catch (e) {
    return null;
  }
}

function _aggIsDefaultMonthlyFilter(f) {
  if (!f || f.mode !== 'monthly') return false;
  var now = new Date();
  return Number(f.month) === (now.getMonth() + 1) && Number(f.year) === now.getFullYear();
}

function _aggSnapshotKey(f) {
  return 'AGG_DEFAULT_' + (f && f.year ? f.year : '') + '_' + (f && f.month ? f.month : '');
}

function _aggSnapshotRead(snapshotKey, expectedVer, maxAgeMs) {
  try {
    if (typeof openTransaksiSheet !== 'function' || typeof SHEET_PUSAT === 'undefined' || !SHEET_PUSAT.CACHE_SNAPSHOT) {
      return null;
    }
    var sheet = openTransaksiSheet(SHEET_PUSAT.CACHE_SNAPSHOT);
    if (!sheet) return null;
    var rows = sheetToObjects(sheet);
    if (!rows || rows.length === 0) return null;

    var matched = rows.filter(function (r) {
      return String(r['SnapshotKey'] || '') === String(snapshotKey);
    });
    if (!matched.length) return null;

    var first = matched[0];
    if (expectedVer && String(first['AggVersion'] || '') !== String(expectedVer)) {
      return null;
    }
    var limitAge = maxAgeMs || _AGG_SNAPSHOT_MAX_AGE_MS;
    var upd = new Date(first['UpdatedAt']);
    if (isNaN(upd.getTime()) || (Date.now() - upd.getTime()) > limitAge) {
      return null;
    }

    var totalChunks = parseInt(first['TotalChunks'], 10) || 0;
    if (!totalChunks || matched.length !== totalChunks) return null;

    matched.sort(function (a, b) {
      return (parseInt(a['ChunkIndex'], 10) || 0) - (parseInt(b['ChunkIndex'], 10) || 0);
    });
    var joined = matched.map(function (r) { return String(r['PayloadChunk'] || ''); }).join('');
    return JSON.parse(joined);
  } catch (e) {
    Logger.log('[_aggSnapshotRead] ' + e.message);
    return null;
  }
}

function _aggSnapshotWrite(snapshotKey, obj, ver) {
  try {
    if (typeof openTransaksiSheet !== 'function' || typeof SHEET_PUSAT === 'undefined' || !SHEET_PUSAT.CACHE_SNAPSHOT) {
      return false;
    }
    var sheet = openTransaksiSheet(SHEET_PUSAT.CACHE_SNAPSHOT);
    if (!sheet) return false;

    var json = JSON.stringify(obj);
    var chunkLen = _AGG_SNAPSHOT_CHUNK_LEN;
    var total = Math.ceil(json.length / chunkLen) || 1;
    var nowIso = new Date().toISOString();

    var data = sheet.getDataRange().getValues();
    var headers = (data && data.length > 0 && data[0].length >= 6)
      ? data[0]
      : ['SnapshotKey', 'ChunkIndex', 'TotalChunks', 'PayloadChunk', 'AggVersion', 'UpdatedAt'];
    var kept = [];
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][0] || '') !== String(snapshotKey)) {
        kept.push(data[r]);
      }
    }
    for (var i = 0; i < total; i++) {
      kept.push([
        snapshotKey,
        i,
        total,
        json.substring(i * chunkLen, (i + 1) * chunkLen),
        String(ver || '0'),
        nowIso
      ]);
    }
    var out = [headers].concat(kept);
    var oldLastRow = sheet.getLastRow();
    sheet.getRange(1, 1, out.length, headers.length).setValues(out);
    if (oldLastRow > out.length) {
      sheet.getRange(out.length + 1, 1, oldLastRow - out.length, headers.length).clearContent();
    }
    return true;
  } catch (e) {
    Logger.log('[_aggSnapshotWrite] ' + e.message);
    return false;
  }
}

function _aggSnapshotClear(snapshotKey) {
  try {
    if (typeof openTransaksiSheet !== 'function' || typeof SHEET_PUSAT === 'undefined' || !SHEET_PUSAT.CACHE_SNAPSHOT) {
      return false;
    }
    var sheet = openTransaksiSheet(SHEET_PUSAT.CACHE_SNAPSHOT);
    if (!sheet) return false;
    var data = sheet.getDataRange().getValues();
    if (!data || data.length <= 1) return true;
    var headers = data[0];
    var kept = [];
    if (snapshotKey) {
      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0] || '') !== String(snapshotKey)) kept.push(data[r]);
      }
    }
    var out = [headers].concat(kept);
    var oldLastRow = sheet.getLastRow();
    sheet.getRange(1, 1, out.length, headers.length).setValues(out);
    if (oldLastRow > out.length) {
      sheet.getRange(out.length + 1, 1, oldLastRow - out.length, headers.length).clearContent();
    }
    return true;
  } catch (e) {
    Logger.log('[_aggSnapshotClear] ' + e.message);
    return false;
  }
}

// ===========================================================================
// CACHE VERSIONING & SYNC ENDPOINTS
// ===========================================================================

function _aggGetVersion() {
  try {
    return String(CacheService.getScriptCache().get(_AGG_VER_KEY) || '0');
  } catch (e) {
    return '0';
  }
}

function _aggBumpVersion() {
  try {
    var cache = CacheService.getScriptCache();
    var next = (Number(cache.get(_AGG_VER_KEY)) || 0) + 1;
    cache.put(_AGG_VER_KEY, String(next), 21600);
    return String(next);
  } catch (e) {
    return String(Date.now());
  }
}

/**
 * Trigger sinkronisasi manual — invalidate cache 15 menit & tarik ulang data segar
 * dari seluruh spreadsheet satelit (Nakhoda, SIKAP, Pusat, dst.).
 *
 * @param {string} token
 * @param {Object} [filter]
 */
function radar_triggerSyncNow(token, filter) {
  try {
    var session = _requireSession(token);
    assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR, ROLE.KADIV], null);

    _aggBumpVersion();
    try { bumpTxVersion('SYNC_MANUAL'); } catch (ignore) {}
    _aggSnapshotClear();

    var payload = agg_collectAll(filter, true);
    logAudit(session.userId, 'SYNC_MANUAL', 'ALL_SATELLITES', 'AGGREGATOR',
      'Sinkronisasi paksa lintas spreadsheet selesai (' + payload.meta.syncedAt + ').');

    return { success: true, data: payload };
  } catch (e) {
    Logger.log('[radar_triggerSyncNow] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Status konektivitas satelit (SIKAP, NAKHODA, SISTIK, SIAGA, OPERASI, PUSAT).
 * @param {string} token
 */
function radar_getSatelliteStatus(token) {
  try {
    var session = _requireSession(token);
    if (session.status !== USER_STATUS.APPROVED) {
      throw new Error('UNAUTHORIZED: Akun belum aktif.');
    }
    var payload = agg_collectAll(null, false);
    return { success: true, data: payload.satellites };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// MAIN AGGREGATOR ENGINE
// ===========================================================================

/**
 * Kumpulkan dan hitung seluruh metrik dari SIKAP, NAKHODA, dan PUSAT.
 * Memakai CacheService 15 menit kecuali forceRefresh = true.
 *
 * @param {Object} [filter]
 * @param {boolean} [forceRefresh]
 * @returns {Object}
 */
function agg_collectAll(filter, forceRefresh) {
  var f = filter || {
    mode: 'monthly',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  };
  var range = filterToDateRange(f);
  var filterKey = (f.mode === 'range')
    ? ('range_' + (f.dateFrom || '') + '_' + (f.dateTo || ''))
    : ('monthly_' + (f.year || '') + '_' + (f.month || ''));

  var aggVer = _aggGetVersion();
  var txVer = _dashTxVer();
  var verToken = aggVer + '_' + txVer;
  var cacheKey = 'RADAR_AGG_V' + verToken + '_' + filterKey;

  if (!forceRefresh) {
    var cached = _aggCacheGetChunked(cacheKey);
    if (cached && cached.meta) {
      cached.meta.fromCache = true;
      cached.meta.cacheTier = 1;
      return cached;
    }
    if (_aggIsDefaultMonthlyFilter(f)) {
      var snap = _aggSnapshotRead(_aggSnapshotKey(f), verToken, _AGG_SNAPSHOT_MAX_AGE_MS);
      if (snap && snap.meta) {
        snap.meta.fromCache = true;
        snap.meta.cacheTier = 2;
        _aggCachePutChunked(cacheKey, snap, _AGG_CACHE_TTL_SEC);
        return snap;
      }
    }
  }

  var year = (f.mode === 'range' && f.dateTo)
    ? new Date(f.dateTo).getFullYear()
    : (Number(f.year) || new Date().getFullYear());
  var ytdStart = new Date(year, 0, 1);
  var ytdRange = { startDate: ytdStart, endDate: range.endDate };
  var weekRange = periodeToDateRange(getCurrentPeriode());
  var months = utils_getTrendMonths(f);

  // ── 1. INGEST SIKAP (RadarPOA_SIKAP_DB) ─────────────────────────────────
  var sikap = _aggIngestSikap(range, ytdRange, weekRange, months);

  // ── 2. INGEST NAKHODA (RadarPOA_Nakhoda_DB) ─────────────────────────────
  var nakhoda = _aggIngestNakhoda(range, ytdRange, weekRange);

  // ── 3. INGEST PUSAT (RadarPOA_Pusat_DB — Kegiatan Direktorat) ───────────
  var pusat = _aggIngestPusat(range, ytdRange);

  // ── 4. INGEST OPERASI (DATA_KAPAL, DATA_RUMPON, JADWAL_OPERASI) ────────
  var operasi = _aggIngestOperasi(range, ytdRange, weekRange, months);

  // ── 5. STATUS SATELIT LAIN (Belum Terhubung / Opsional) ─────────────────
  var sistikId  = resolveSatelliteSpreadsheetId([PROP_KEY.SISTIK_SS_ID]);
  var siagaId   = resolveSatelliteSpreadsheetId([PROP_KEY.SIAGA_SS_ID]);

  var result = {
    meta: {
      syncedAt: new Date().toISOString(),
      fromCache: false,
      cacheTier: 3,
      cacheTtlSec: _AGG_CACHE_TTL_SEC,
      periodeAktif: getCurrentPeriode(),
      year: year
    },
    satellites: {
      PUSAT:   { label: 'Pusat (Dit. POA)', connected: true,  ssId: getSpreadsheetIds().pusatId },
      SIKAP:   { label: 'SIKAP (TU)',       connected: sikap.connected,   error: sikap.error },
      NAKHODA: { label: 'Nakhoda (Awak)',   connected: nakhoda.connected, error: nakhoda.error },
      SISTIK:  { label: 'Sistik (Logistik)',connected: !!sistikId,  error: sistikId ? null : 'Belum terhubung' },
      SIAGA:   { label: 'Siaga (Harwat)',   connected: !!siagaId,   error: siagaId ? null : 'Belum terhubung' },
      OPERASI: { label: 'Subdit Operasi Kapal Pengawas dan Pesawat Patroli', connected: operasi.connected, error: operasi.error }
    },
    sikap:   sikap,
    nakhoda: nakhoda,
    pusat:   pusat,
    operasi: operasi
  };

  _aggCachePutChunked(cacheKey, result, _AGG_CACHE_TTL_SEC);
  if (_aggIsDefaultMonthlyFilter(f)) {
    _aggSnapshotWrite(_aggSnapshotKey(f), result, verToken);
  }

  return result;
}

function _dashTxVer() {
  try {
    return String(CacheService.getScriptCache().get('DASH_TX_VERSION') || '0');
  } catch (e) {
    return '0';
  }
}

// ===========================================================================
// INGESTOR 1: SIKAP (RadarPOA_SIKAP_DB)
// ===========================================================================

function _aggIngestSikap(range, ytdRange, weekRange, months) {
  var keys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var tuRes = readSatelliteRows(keys, SHEET_SIKAP.TATA_USAHA, true);
  if (!tuRes.connected && !tuRes.ssId) {
    return {
      connected: false,
      error: tuRes.error,
      anggaran: _aggEmptyAnggaran(months),
      paket: { totalPaket: 0, totalNilaiKontrak: 0, totalRealisasiKeu: 0, avgProgresFisik: 0 },
      bmn: { totalUnit: 0, totalNilaiPerolehan: 0, totalNilaiBuku: 0, kondisi: { BAIK: 0, RUSAK_RINGAN: 0, RUSAK_BERAT: 0 }, dalamPenghapusan: 0 },
      kepegawaian: { totalPegawaiPOA: 0, disparitasNakhoda: 0, headcountTU: {} },
      melaporMingguIni: false
    };
  }

  var tuRows = tuRes.rows || [];
  var tuUpToEnd = tuRows.filter(function (r) {
    var ts = new Date(r['Timestamp']);
    return !isNaN(ts.getTime()) && ts <= ytdRange.endDate;
  });
  var latestTu = _aggLatestByTimestamp(tuUpToEnd.length > 0 ? tuUpToEnd : tuRows);
  var paguReguler = latestTu ? _aggNum(latestTu['PaguReguler']) : 0;
  var paguABT     = latestTu ? _aggNum(latestTu['PaguABT'])     : 0;
  var paguTotal   = paguReguler + paguABT;

  var sp2dReg = 0, sp2dAbt = 0, akruReg = 0, akruAbt = 0;
  var melaporMingguIni = false;

  tuRows.forEach(function (r) {
    var ts = new Date(r['Timestamp']);
    if (!isNaN(ts.getTime()) && ts >= ytdRange.startDate && ts <= ytdRange.endDate) {
      var sReg = _aggNum(r['RealisasiSP2D_Reguler_Minggu']);
      var sAbt = _aggNum(r['RealisasiSP2D_ABT_Minggu']);
      var aReg = _aggNum(r['RealisasiAkrual_Reguler_Minggu']);
      var aAbt = _aggNum(r['RealisasiAkrual_ABT_Minggu']);
      var lSp2d = _aggNum(r['RealisasiSP2D_Minggu']);
      var lAkru = _aggNum(r['RealisasiAkrual_Minggu']);

      if (sReg !== 0 || sAbt !== 0) {
        sp2dReg += sReg;
        sp2dAbt += sAbt;
      } else {
        sp2dReg += lSp2d;
      }

      if (aReg !== 0 || aAbt !== 0) {
        akruReg += aReg;
        akruAbt += aAbt;
      } else {
        akruReg += lAkru;
      }
    }
    if (weekRange && _aggRowInWeek(r, weekRange)) melaporMingguIni = true;
  });

  var realSP2D = sp2dReg + sp2dAbt;
  var realAkrual = akruReg + akruAbt;
  var sp2dPct = paguTotal > 0 ? _aggRound(realSP2D / paguTotal * 100, 2) : 0;
  var akrualPct = paguTotal > 0 ? _aggRound(realAkrual / paguTotal * 100, 2) : 0;

  var sp2dMonthly = months.map(function (m) {
    return tuRows.reduce(function (acc, r) {
      var mk = _aggMonthKey(r['Timestamp']) || (String(r['Periode'] || '').length >= 7 ? String(r['Periode']).substring(0, 7) : '');
      if (mk !== m) return acc;
      var sReg = _aggNum(r['RealisasiSP2D_Reguler_Minggu']);
      var sAbt = _aggNum(r['RealisasiSP2D_ABT_Minggu']);
      var val = (sReg !== 0 || sAbt !== 0) ? (sReg + sAbt) : _aggNum(r['RealisasiSP2D_Minggu']);
      return acc + val;
    }, 0);
  });
  var akrualMonthly = months.map(function (m) {
    return tuRows.reduce(function (acc, r) {
      var mk = _aggMonthKey(r['Timestamp']) || (String(r['Periode'] || '').length >= 7 ? String(r['Periode']).substring(0, 7) : '');
      if (mk !== m) return acc;
      var aReg = _aggNum(r['RealisasiAkrual_Reguler_Minggu']);
      var aAbt = _aggNum(r['RealisasiAkrual_ABT_Minggu']);
      var val = (aReg !== 0 || aAbt !== 0) ? (aReg + aAbt) : _aggNum(r['RealisasiAkrual_Minggu']);
      return acc + val;
    }, 0);
  });

  // ── Rincian RO / Output per Kegiatan (TX_Anggaran_RO) ──
  var roRes = (typeof SHEET_SIKAP !== 'undefined' && SHEET_SIKAP.ANGGARAN_RO)
    ? readSatelliteRows(keys, SHEET_SIKAP.ANGGARAN_RO, true)
    : { rows: [] };
  var roRowsAll = roRes.rows || [];
  var endYm = _aggMonthKey(ytdRange.endDate) || (months.length ? months[months.length - 1] : '');
  var roMonthsSet = {};
  roRowsAll.forEach(function (r) {
    var b = String(r['Bulan'] || '').trim();
    if (/^\d{4}-\d{2}$/.test(b)) roMonthsSet[b] = true;
  });
  var roMonths = Object.keys(roMonthsSet).sort();
  var roMonthsLeq = roMonths.filter(function (m) { return !endYm || m <= endYm; });
  var roLatestBulan = roMonthsLeq.length ? roMonthsLeq[roMonthsLeq.length - 1] : '';

  var kegNames = {
    '2350': 'Pengendalian Operasi Armada Pengawasan',
    '2352': 'Pemantauan Sumber Daya Kelautan dan Perikanan',
    '2355': 'Dukungan Manajemen Direktorat POA'
  };
  var kegBuckets = {};
  var kegOrder = [];
  if (roLatestBulan) {
    roRowsAll.forEach(function (r) {
      if (String(r['Bulan'] || '').trim() !== roLatestBulan) return;
      if (String(r['Level'] || 'OUTPUT').toUpperCase().trim() !== 'OUTPUT') return;
      var keg = String(r['KodeKegiatan'] || '').trim() || 'LAINNYA';
      if (!kegBuckets[keg]) {
        kegBuckets[keg] = { kode: keg, nama: kegNames[keg] || ('Kegiatan ' + keg), pagu: 0, sp2d: 0, akrual: 0 };
        kegOrder.push(keg);
      }
      kegBuckets[keg].pagu += _aggNum(r['PaguAnggaran']);
      kegBuckets[keg].sp2d += _aggNum(r['RealisasiSP2D']);
      kegBuckets[keg].akrual += _aggNum(r['RealisasiAkrual']);
    });
  }
  var kegiatanSummary = kegOrder.map(function (keg) {
    var b = kegBuckets[keg];
    return {
      kode: b.kode,
      nama: b.nama,
      pagu: b.pagu,
      sp2d: b.sp2d,
      akrual: b.akrual,
      sp2dPct: b.pagu > 0 ? _aggRound(b.sp2d / b.pagu * 100, 2) : 0,
      akrualPct: b.pagu > 0 ? _aggRound(b.akrual / b.pagu * 100, 2) : 0,
      ketersediaanDana: b.pagu - b.akrual
    };
  });

  // ── Paket Pengadaan ──
  var pktRes = readSatelliteRows(keys, SHEET_SIKAP.PAKET_PROGRES, true);
  var pktRows = pktRes.rows || [];
  var totalNilaiKontrak = 0, totalRealisasiKeu = 0, sumFisik = 0;
  var selesaiBastCount = 0, terlambatCount = 0, kritisCount = 0, adendumCount = 0;
  var pktToday = new Date();
  var pktTodayMs = new Date(pktToday.getFullYear(), pktToday.getMonth(), pktToday.getDate()).getTime();
  var pktKritisHari = (typeof RC_THRESHOLD !== 'undefined' && RC_THRESHOLD.PAKET_KRITIS_HARI) ? RC_THRESHOLD.PAKET_KRITIS_HARI : 14;

  pktRows.forEach(function (r) {
    totalNilaiKontrak += _aggNum(r['NilaiKontrak']);
    totalRealisasiKeu += _aggNum(r['RealisasiKeuangan']);
    sumFisik += _aggNum(r['ProgresFisikPct']);
    if ((parseInt(r['AdendumKe'], 10) || 0) > 0) adendumCount++;

    var tahap = String(r['TahapPekerjaan'] || '').toUpperCase().trim();
    var noBast = String(r['NomorBAST'] || '').trim();
    if (tahap === 'SELESAI' || (tahap === 'BAST' && noBast)) {
      selesaiBastCount++;
    } else {
      var tgtRaw = r['TglTargetBAST'] || r['TglSelesaiKontrak'];
      if (tgtRaw) {
        var dt = tgtRaw instanceof Date ? tgtRaw : new Date(String(tgtRaw).trim().substring(0, 10) + 'T00:00:00');
        if (!isNaN(dt.getTime())) {
          var tMs = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
          var sisa = Math.round((tMs - pktTodayMs) / 86400000);
          if (sisa < 0) terlambatCount++;
          else if (sisa <= pktKritisHari) kritisCount++;
        }
      }
    }
  });
  var avgProgresFisik = pktRows.length > 0 ? _aggRound(sumFisik / pktRows.length, 1) : 0;

  // ── BMN Aset ──
  var bmnRes = readSatelliteRows(keys, SHEET_SIKAP.BMN_ASET, true);
  var bmnRows = bmnRes.rows || [];
  var totalNilaiPerolehan = 0, totalNilaiBuku = 0, dalamPenghapusan = 0;
  var kondisi = { BAIK: 0, RUSAK_RINGAN: 0, RUSAK_BERAT: 0 };
  bmnRows.forEach(function (r) {
    totalNilaiPerolehan += _aggNum(r['NilaiPerolehan']);
    totalNilaiBuku += _aggNum(r['NilaiBuku']);
    var k = String(r['Kondisi'] || 'BAIK').toUpperCase();
    if (kondisi[k] !== undefined) kondisi[k]++;
    if (String(r['StatusAset'] || '').toUpperCase() === 'DALAM_PENGHAPUSAN') {
      dalamPenghapusan++;
    }
  });

  // ── Kepegawaian TU & Direktori POA ──
  var pegMasterRes = readSatelliteRows(keys, SHEET_SIKAP.PEGAWAI_MASTER, false);
  var pegMasterRows = pegMasterRes.rows || [];
  var totalPegawaiPOA = 0, disparitasNakhoda = 0;
  pegMasterRows.forEach(function (r) {
    var st = String(r['StatusAktif'] || 'AKTIF').toUpperCase();
    if (st === 'AKTIF') totalPegawaiPOA++;
    if (String(r['StatusKelengkapanTU'] || '').toUpperCase() === 'DISPARITAS_NAKHODA') {
      disparitasNakhoda++;
    }
  });

  var tuPegRes = readSatelliteRows(keys, SHEET_SIKAP.PEGAWAI, true);
  var headcountTU = {};
  var latestPegTs = {};
  (tuPegRes.rows || []).forEach(function (r) {
    var kat = String(r['Kategori'] || '').trim();
    if (!kat) return;
    var t = new Date(r['Timestamp']).getTime() || 0;
    if (latestPegTs[kat] === undefined || t >= latestPegTs[kat]) {
      latestPegTs[kat] = t;
      headcountTU[kat] = _aggNum(r['Jumlah']);
    }
  });

  return {
    connected: true,
    error: tuRes.error,
    melaporMingguIni: melaporMingguIni,
    anggaran: {
      paguReguler: paguReguler,
      paguABT: paguABT,
      paguTotal: paguTotal,
      realisasiSP2D_Reguler: sp2dReg,
      realisasiSP2D_ABT: sp2dAbt,
      realisasiSP2D: realSP2D,
      realisasiAkrual_Reguler: akruReg,
      realisasiAkrual_ABT: akruAbt,
      realisasiAkrual: realAkrual,
      sisaSP2D: paguTotal - realSP2D,
      sisaAkrual: paguTotal - realAkrual,
      ketersediaanDana: paguTotal - realAkrual,
      sp2dPct: sp2dPct,
      akrualPct: akrualPct,
      sp2dMonthly: sp2dMonthly,
      akrualMonthly: akrualMonthly,
      roLatestBulan: roLatestBulan,
      kegiatanSummary: kegiatanSummary
    },
    paket: {
      totalPaket: pktRows.length,
      totalNilaiKontrak: totalNilaiKontrak,
      totalRealisasiKeu: totalRealisasiKeu,
      avgProgresFisik: avgProgresFisik,
      selesaiBastCount: selesaiBastCount,
      terlambatCount: terlambatCount,
      kritisCount: kritisCount,
      adendumCount: adendumCount
    },
    bmn: {
      totalUnit: bmnRows.length,
      totalNilaiPerolehan: totalNilaiPerolehan,
      totalNilaiBuku: totalNilaiBuku,
      kondisi: kondisi,
      dalamPenghapusan: dalamPenghapusan
    },
    kepegawaian: {
      totalPegawaiPOA: totalPegawaiPOA,
      disparitasNakhoda: disparitasNakhoda,
      headcountTU: headcountTU
    }
  };
}

function _aggEmptyAnggaran(months) {
  var zeros = (months || []).map(function () { return 0; });
  return {
    paguReguler: 0, paguABT: 0, paguTotal: 0,
    realisasiSP2D_Reguler: 0, realisasiSP2D_ABT: 0, realisasiSP2D: 0,
    realisasiAkrual_Reguler: 0, realisasiAkrual_ABT: 0, realisasiAkrual: 0,
    sisaSP2D: 0, sisaAkrual: 0, ketersediaanDana: 0, sp2dPct: 0, akrualPct: 0,
    sp2dMonthly: zeros, akrualMonthly: zeros,
    roLatestBulan: '', kegiatanSummary: []
  };
}

// ===========================================================================
// INGESTOR 2: NAKHODA (RadarPOA_Nakhoda_DB)
// ===========================================================================

function _aggIngestNakhoda(range, ytdRange, weekRange) {
  var keys = [PROP_KEY.NAKHODA_SS_ID, PROP_KEY.AWAK_SS_ID];
  var aknRes = readSatelliteRows(keys, SHEET_NAKHODA.PENGAWAKAN_AKN, true);
  if (!aknRes.connected && !aknRes.ssId) {
    return {
      connected: false,
      error: aknRes.error,
      melaporMingguIni: false,
      akn: { keseluruhan: 0, poa: 0, byKategori: {} },
      direktori: { totalAktif: 0, dek: 0, mesin: 0, penunjang: 0, pusatPoa: 0, diperbantukanUpt: 0 },
      kompetensi: { totalSertifikat: 0, berlaku: 0, segeraHabis: 0, kedaluwarsa: 0 },
      sijil: { totalKapalEvaluasi: 0, laikAwak: 0, kurangAwak: 0, totalAwakOnBoard: 0 },
      kegiatan: { ytd: 0, periode: 0 }
    };
  }

  var aknRows = aknRes.rows || [];
  var melaporMingguIni = false;

  // Resolusi snapshot terbaru per Scope & 4 Kategori baku (carry-forward)
  var latestPerScopeKat = {};
  aknRows.forEach(function (r) {
    if (weekRange && _aggRowInWeek(r, weekRange)) melaporMingguIni = true;
    var scopeRaw = String(r['Scope'] || '').trim().toUpperCase();
    var scope = (scopeRaw === 'KESELURUHAN' || scopeRaw === 'AKN_KESELURUHAN') ? 'AKN_KESELURUHAN'
      : ((scopeRaw === 'POA' || scopeRaw === 'AKN_POA') ? 'AKN_POA' : scopeRaw);
    var kat = _aggNormAknKategori(r['Kategori']);
    if (!scope || !kat) return;

    var ts = new Date(r['Timestamp']).getTime() || 0;
    if (ts > range.endDate.getTime()) return;
    var k = scope + '|' + kat;
    if (!latestPerScopeKat[k] || ts >= latestPerScopeKat[k].ts) {
      latestPerScopeKat[k] = { ts: ts, val: _aggNum(r['Jumlah']), periode: String(r['Periode'] || '') };
    }
  });

  // Fallback jika tidak ada data <= range.endDate, pakai snapshot paling akhir yang tersedia
  if (Object.keys(latestPerScopeKat).length === 0 && aknRows.length > 0) {
    aknRows.forEach(function (r) {
      var scopeRaw = String(r['Scope'] || '').trim().toUpperCase();
      var scope = (scopeRaw === 'KESELURUHAN' || scopeRaw === 'AKN_KESELURUHAN') ? 'AKN_KESELURUHAN'
        : ((scopeRaw === 'POA' || scopeRaw === 'AKN_POA') ? 'AKN_POA' : scopeRaw);
      var kat = _aggNormAknKategori(r['Kategori']);
      if (!scope || !kat) return;
      var ts = new Date(r['Timestamp']).getTime() || 0;
      var k = scope + '|' + kat;
      if (!latestPerScopeKat[k] || ts >= latestPerScopeKat[k].ts) {
        latestPerScopeKat[k] = { ts: ts, val: _aggNum(r['Jumlah']), periode: String(r['Periode'] || '') };
      }
    });
  }

  var totKes = 0, totPoa = 0;
  var byKategori = {};
  AKN_KATEGORI_LIST.forEach(function (kat) {
    var kVal = (latestPerScopeKat['AKN_KESELURUHAN|' + kat] || {}).val || 0;
    var pVal = (latestPerScopeKat['AKN_POA|' + kat] || {}).val || 0;
    totKes += kVal;
    totPoa += pVal;
    byKategori[kat] = { keseluruhan: kVal, poa: pVal };
  });

  // ── Master_Awak ──
  var dirRes = readSatelliteRows(keys, SHEET_NAKHODA.MASTER_AWAK, false);
  var dirRows = dirRes.rows || [];
  var dirStats = { totalAktif: 0, dek: 0, mesin: 0, penunjang: 0, pusatPoa: 0, diperbantukanUpt: 0 };
  dirRows.forEach(function (a) {
    if (String(a['StatusAktif'] || 'AKTIF').toUpperCase() !== 'AKTIF') return;
    dirStats.totalAktif++;
    var rumpun = String(a['Rumpun'] || '').toUpperCase();
    if (rumpun === 'DEK') dirStats.dek++;
    else if (rumpun === 'MESIN') dirStats.mesin++;
    else dirStats.penunjang++;

    var pen = String(a['StatusPenempatan'] || '').toUpperCase();
    if (pen === 'DIPERBANTUKAN_UPT') dirStats.diperbantukanUpt++;
    else dirStats.pusatPoa++;
  });

  // ── TX_Pelatihan_Awak (Status Sertifikat) ──
  var srtRes = readSatelliteRows(keys, SHEET_NAKHODA.PELATIHAN_AWAK, true);
  var srtRows = srtRes.rows || [];
  var nowMs = Date.now();
  var warnMs = nowMs + 90 * 86400000;
  var berlaku = 0, segeraHabis = 0, kedaluwarsa = 0;
  srtRows.forEach(function (s) {
    var expStr = String(s['BerlakuSampai'] || '').trim();
    if (!expStr) {
      berlaku++;
      return;
    }
    var exp = new Date(expStr).getTime();
    if (isNaN(exp)) {
      berlaku++;
    } else if (exp < nowMs) {
      kedaluwarsa++;
    } else if (exp <= warnMs) {
      segeraHabis++;
      berlaku++;
    } else {
      berlaku++;
    }
  });

  // ── TX_Penugasan_Kapal & Master_SafeManning ──
  var tgsRes = readSatelliteRows(keys, SHEET_NAKHODA.PENUGASAN_KAPAL, true);
  var manRes = readSatelliteRows(keys, SHEET_NAKHODA.MASTER_SAFE_MANNING, false);
  var todayStr = Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd');

  var activeByKapal = {};
  var totalAwakOnBoard = 0;
  (tgsRes.rows || []).forEach(function (t) {
    var tglTurun = String(t['TanggalTurun'] || '').trim();
    if (tglTurun && tglTurun < todayStr) return;
    var kId = String(t['KapalID'] || '').trim();
    if (!kId) return;
    if (!activeByKapal[kId]) activeByKapal[kId] = {};
    var pos = String(t['PosSijil'] || '').trim().toUpperCase();
    activeByKapal[kId][pos] = (activeByKapal[kId][pos] || 0) + 1;
    totalAwakOnBoard++;
  });

  var minPerKelas = {};
  (manRes.rows || []).forEach(function (m) {
    var kls = String(m['KelasKapal'] || '').trim().toUpperCase();
    if (!kls) return;
    if (!minPerKelas[kls]) minPerKelas[kls] = {};
    minPerKelas[kls][String(m['PosSijil'] || '').trim().toUpperCase()] = _aggNum(m['Minimum']);
  });

  var kapalRows = [];
  try {
    kapalRows = sheetToObjects(openMasterSheet(SHEET_MASTER.KAPAL));
  } catch (eK) {}

  var laikAwak = 0, kurangAwak = 0;
  kapalRows.forEach(function (k) {
    if (!k['StatusAktif'] && String(k['StatusAktif']).toUpperCase() !== 'TRUE') return;
    var kId = String(k['KapalID'] || '').trim();
    var kls = String(k['KelasKapal'] || 'KELAS_II').trim().toUpperCase();
    var std = minPerKelas[kls];
    if (!std) return;
    var cur = activeByKapal[kId] || {};
    var ok = Object.keys(std).every(function (pos) {
      return (cur[pos] || 0) >= std[pos];
    });
    if (ok) laikAwak++;
    else kurangAwak++;
  });

  // ── TX_Pengawakan_Kegiatan ──
  var kegRes = readSatelliteRows(keys, SHEET_NAKHODA.PENGAWAKAN_KEGIATAN, true);
  var kegRows = kegRes.rows || [];
  var kegYtd = 0, kegPeriode = 0;
  kegRows.forEach(function (r) {
    var ts = new Date(r['TanggalMulai'] || r['Timestamp']);
    if (isNaN(ts.getTime())) return;
    if (ts >= ytdRange.startDate && ts <= ytdRange.endDate) kegYtd++;
    if (ts >= range.startDate && ts <= range.endDate) kegPeriode++;
    if (weekRange && _aggRowInWeek(r, weekRange)) melaporMingguIni = true;
  });

  return {
    connected: true,
    error: aknRes.error,
    melaporMingguIni: melaporMingguIni,
    akn: {
      keseluruhan: totKes,
      poa: totPoa,
      byKategori: byKategori
    },
    direktori: dirStats,
    kompetensi: {
      totalSertifikat: srtRows.length,
      berlaku: berlaku,
      segeraHabis: segeraHabis,
      kedaluwarsa: kedaluwarsa
    },
    sijil: {
      totalKapalEvaluasi: laikAwak + kurangAwak,
      laikAwak: laikAwak,
      kurangAwak: kurangAwak,
      totalAwakOnBoard: totalAwakOnBoard
    },
    kegiatan: {
      ytd: kegYtd,
      periode: kegPeriode
    }
  };
}

function _aggNormAknKategori(raw) {
  var k = String(raw || '').trim().toUpperCase();
  if (k === 'PPPK_FUNGSIONAL' || k === 'PPPK_PELAKSANA') return 'P3K';
  if (k === 'PPPK_PARUH_WAKTU') return 'P3K_PARUH_WAKTU';
  return k;
}

// ===========================================================================
// INGESTOR 3: PUSAT (RadarPOA_Pusat_DB — TX_KegiatanDirektorat)
// ===========================================================================

function _aggIngestPusat(range, ytdRange) {
  var rows = [];
  try {
    rows = sheetToObjects(openTransaksiSheet(SHEET_PUSAT.KEGIATAN_DIREKTORAT))
      .filter(function (r) { return String(r['Status'] || '') === ROW_STATUS.ACTIVE; });
  } catch (e) {
    Logger.log('[_aggIngestPusat] ' + e.message);
  }

  var ytd = 0, periode = 0;
  var latest = null;
  rows.forEach(function (r) {
    var t = r['Tanggal']
      ? (typeof _parseLocalDate === 'function' ? _parseLocalDate(r['Tanggal'], false) : new Date(r['Tanggal']))
      : new Date(r['Timestamp']);
    if (t && !isNaN(t.getTime())) {
      if (t >= ytdRange.startDate && t <= ytdRange.endDate) ytd++;
      if (t >= range.startDate && t <= range.endDate) periode++;
    }
    if (!latest || new Date(r['Timestamp']) > new Date(latest['Timestamp'])) latest = r;
  });

  return {
    kegiatanYtd: ytd,
    kegiatanPeriode: periode,
    terakhirDicatat: latest ? latest['Timestamp'] : null,
    latestJudul: latest ? String(latest['JudulKegiatan'] || '') : ''
  };
}

// ===========================================================================
// INGESTOR 4: SUBDIT OPERASI KAPAL PENGAWAS & PESAWAT PATROLI (DATA_KAPAL, DATA_RUMPON, JADWAL_OPERASI)
// ===========================================================================

function _aggIngestOperasi(range, ytdRange, weekRange, months) {
  var keys = [PROP_KEY.OPERASI_SS_ID];
  var kapalRes = readSatelliteRows(keys, SHEET_OPERASI.DATA_KAPAL, false);
  if (!kapalRes.connected && !kapalRes.ssId) {
    return {
      connected: false,
      error: kapalRes.error,
      melaporMingguIni: false,
      kapal: {
        total: 0, kii: 0, kia: 0, wppAktif: 0, gtKosong: 0, latestDate: '',
        byWpp: {}, byKategori: {}, byKebangsaan: {}, byAlkap: {},
        topNegaraKia: [], topKategori: [], topWpp: [], topAlkap: [],
        monthly: (months || []).map(function () { return 0; })
      },
      rumpon: { totalRecord: 0, totalObjek: 0, wppKosong: 0, asumsiJumlah: 0, byJenis: {}, byWpp: {}, topWpp: [] },
      jadwal: { total: 0, aktif: 0 },
      points: { kapal: [], rumpon: [] }
    };
  }

  var rumponRes = readSatelliteRows(keys, SHEET_OPERASI.DATA_RUMPON, false);
  var jadwalRes = readSatelliteRows(keys, SHEET_OPERASI.JADWAL_OPERASI, false);

  var kapalRows = kapalRes.rows || [];
  var rumponRows = rumponRes.rows || [];
  var jadwalRows = jadwalRes.rows || [];

  var kii = 0, kia = 0, gtKosong = 0;
  var latestDate = '';
  var melaporMingguIni = false;
  var byWpp = {};
  var byKategori = {};
  var byKebangsaan = {};
  var kiaByNegara = {};
  var byAlkap = {};
  var monthCounts = {};
  (months || []).forEach(function (m) { monthCounts[m] = 0; });
  var kapalPoints = [];

  kapalRows.forEach(function (r) {
    var d = _aggParseOpDate(r['TANGGAL_PEMERIKSAAN']);
    var ymd = d ? _aggYmd(d) : '';
    if (ymd && ymd > latestDate) latestDate = ymd;
    if (d && weekRange && d >= weekRange.startDate && d <= weekRange.endDate) melaporMingguIni = true;
    var mk = ymd ? ymd.substring(0, 7) : '';
    if (mk && monthCounts[mk] !== undefined) monthCounts[mk]++;

    var kebRaw = String(r['KEBANGSAAN_KAPAL'] || r['BENDERA'] || 'Indonesia').trim();
    var isKii = /^indonesia$/i.test(kebRaw) || !kebRaw;
    var keb = isKii ? 'Indonesia' : kebRaw;
    if (isKii) kii++;
    else {
      kia++;
      kiaByNegara[keb] = (kiaByNegara[keb] || 0) + 1;
    }
    byKebangsaan[keb] = (byKebangsaan[keb] || 0) + 1;

    var alkap = String(r['ALKAP'] || r['JENIS_ALKAP'] || '').trim();
    if (alkap && alkap !== '-') byAlkap[alkap] = (byAlkap[alkap] || 0) + 1;

    var gtRaw = r['GT'];
    if (gtRaw === '' || gtRaw === null || gtRaw === undefined || isNaN(Number(gtRaw))) gtKosong++;

    var wpp = _aggNormWpp(r['WPP']);
    if (wpp.code) {
      if (!byWpp[wpp.code]) byWpp[wpp.code] = { kii: 0, kia: 0, total: 0 };
      byWpp[wpp.code].total++;
      if (isKii) byWpp[wpp.code].kii++;
      else byWpp[wpp.code].kia++;
    }

    var kat = _aggNormPelanggaran(r['KATEGORI_PELANGGARAN']);
    if (kat) byKategori[kat] = (byKategori[kat] || 0) + 1;

    var lat = Number(r['LATITUDE']);
    var lng = Number(r['LONGITUDE']);
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      kapalPoints.push({
        id: String(r['ID_DATA'] || ''),
        nama: String(r['NAMA_KAPAL'] || '').trim(),
        klas: isKii ? 'KII' : 'KIA',
        kebangsaan: keb,
        wpp: wpp.label || '',
        kat: kat || '-',
        tgl: ymd,
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000
      });
    }
  });

  var totalObjek = 0, wppKosong = 0, asumsiJumlah = 0;
  var rumponByJenis = {};
  var rumponByWpp = {};
  var rumponPoints = [];

  rumponRows.forEach(function (r) {
    var d = _aggParseOpDate(r['TANGGAL_PEMERIKSAAN']);
    var ymd = d ? _aggYmd(d) : '';
    if (ymd && ymd > latestDate) latestDate = ymd;
    if (d && weekRange && d >= weekRange.startDate && d <= weekRange.endDate) melaporMingguIni = true;

    var jml = _aggNum(r['JUMLAH_OBJEK']) || 1;
    totalObjek += jml;
    if (String(r['FLAG_ASUMSI_JUMLAH'] || '').trim().toUpperCase() === 'YA') asumsiJumlah++;

    var jenis = _aggNormJenisObjek(r['JENIS_OBJEK']);
    rumponByJenis[jenis] = (rumponByJenis[jenis] || 0) + jml;

    var wpp = _aggNormWpp(r['WPPNRI'] || r['WPP']);
    if (!wpp.code) wppKosong++;
    else rumponByWpp[wpp.code] = (rumponByWpp[wpp.code] || 0) + jml;

    var lat = Number(r['LATITUDE']);
    var lng = Number(r['LONGITUDE']);
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      rumponPoints.push({
        id: String(r['ID_DATA'] || ''),
        jenis: jenis,
        jumlah: jml,
        wpp: wpp.label || '',
        tgl: ymd,
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000
      });
    }
  });

  var aktifJadwal = 0;
  jadwalRows.forEach(function (r) {
    var st = String(r['STATUS'] || '').trim().toUpperCase();
    if (!st || st === 'AKTIF' || st === 'OPERASIONAL' || st === 'BERLAYAR' || st === 'ACTIVE') aktifJadwal++;
    var d = _aggParseOpDate(r['TANGGAL_OPERASI'] || r['CREATED_AT']);
    if (d && weekRange && d >= weekRange.startDate && d <= weekRange.endDate) melaporMingguIni = true;
  });

  var totalKapalOp = kapalRows.length;
  var topNegaraKia = Object.keys(kiaByNegara).sort(function (a, b) {
    return (kiaByNegara[b] - kiaByNegara[a]) || a.localeCompare(b);
  }).map(function (negara) {
    var cnt = kiaByNegara[negara];
    return { negara: negara, count: cnt, pct: kia > 0 ? _aggRound(cnt / kia * 100, 1) : 0 };
  });
  var topKategori = Object.keys(byKategori).sort(function (a, b) {
    return (byKategori[b] - byKategori[a]) || a.localeCompare(b);
  }).map(function (kat) {
    var cnt = byKategori[kat];
    return { label: kat, count: cnt, pct: totalKapalOp > 0 ? _aggRound(cnt / totalKapalOp * 100, 1) : 0 };
  });
  var topWpp = Object.keys(byWpp).sort(function (a, b) {
    return (byWpp[b].total - byWpp[a].total) || a.localeCompare(b);
  }).map(function (code) {
    return { code: code, label: 'WPP ' + code, total: byWpp[code].total, kii: byWpp[code].kii, kia: byWpp[code].kia };
  });
  var topAlkap = Object.keys(byAlkap).sort(function (a, b) {
    return (byAlkap[b] - byAlkap[a]) || a.localeCompare(b);
  }).slice(0, 5).map(function (label) {
    return { label: label, count: byAlkap[label] };
  });
  var rumponTopWpp = Object.keys(rumponByWpp).sort(function (a, b) {
    return (rumponByWpp[b] - rumponByWpp[a]) || a.localeCompare(b);
  }).map(function (code) {
    return { code: code, label: 'WPP ' + code, total: rumponByWpp[code] };
  });

  return {
    connected: true,
    error: kapalRes.error || rumponRes.error || jadwalRes.error || null,
    melaporMingguIni: melaporMingguIni,
    kapal: {
      total: totalKapalOp,
      kii: kii,
      kia: kia,
      wppAktif: Object.keys(byWpp).length,
      gtKosong: gtKosong,
      latestDate: latestDate,
      byWpp: byWpp,
      byKategori: byKategori,
      byKebangsaan: byKebangsaan,
      byAlkap: byAlkap,
      topNegaraKia: topNegaraKia,
      topKategori: topKategori,
      topWpp: topWpp,
      topAlkap: topAlkap,
      monthly: (months || []).map(function (m) { return monthCounts[m] || 0; })
    },
    rumpon: {
      totalRecord: rumponRows.length,
      totalObjek: totalObjek,
      wppKosong: wppKosong,
      asumsiJumlah: asumsiJumlah,
      byJenis: rumponByJenis,
      byWpp: rumponByWpp,
      topWpp: rumponTopWpp
    },
    jadwal: {
      total: jadwalRows.length,
      aktif: aktifJadwal
    },
    points: {
      kapal: kapalPoints,
      rumpon: rumponPoints
    }
  };
}

function _aggNormWpp(raw) {
  var s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return { code: '', label: '' };
  var m = s.match(/(\d{3})/);
  if (!m) return { code: '', label: s };
  return { code: m[1], label: 'WPP ' + m[1] };
}

function _aggNormPelanggaran(raw) {
  var s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return 'Lainnya';
  if (/people smuggling/i.test(s) && s.indexOf('(') !== -1 && s.indexOf(')') === -1) {
    s = s + ')';
  }
  return s.replace(/^Lain\s*-\s*Lain\b/i, 'Lain-Lain');
}

function _aggNormJenisObjek(raw) {
  var s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return 'Rumpon';
  var up = s.toUpperCase();
  if (up === 'RUMPON') return 'Rumpon';
  if (up === 'PONTON TIMAH') return 'Ponton Timah';
  if (up === 'RUMPON RAKIT') return 'Rumpon Rakit';
  return s.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
}

function _aggParseOpDate(val) {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === 'number' || /^\d+(?:\.\d+)?$/.test(String(val).trim())) {
    var serial = Number(val);
    if (serial > 30000 && serial < 70000) {
      return new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
    }
  }
  var s = String(val).trim();
  var mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) return new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function _aggYmd(d) {
  if (!d || isNaN(d.getTime())) return '';
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

// ===========================================================================
// HELPERS
// ===========================================================================

function _aggNum(v) {
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function _aggRound(n, dec) {
  var f = Math.pow(10, dec || 0);
  return Math.round(n * f) / f;
}

function _aggLatestByTimestamp(rows) {
  var best = null;
  rows.forEach(function (r) {
    if (!best || new Date(r['Timestamp']) > new Date(best['Timestamp'])) best = r;
  });
  return best;
}

function _aggMonthKey(ts) {
  var t = new Date(ts);
  if (isNaN(t.getTime())) return '';
  return t.getFullYear() + '-' + (t.getMonth() < 9 ? '0' + (t.getMonth() + 1) : (t.getMonth() + 1));
}

function _aggRowInWeek(r, weekRange) {
  var pr = periodeToDateRange(String(r['Periode'] || ''));
  if (pr) return pr.startDate <= weekRange.endDate && pr.endDate >= weekRange.startDate;
  var ts = new Date(r['Timestamp']);
  if (isNaN(ts.getTime())) return false;
  return ts >= weekRange.startDate && ts <= weekRange.endDate;
}

// ===========================================================================
// BACKGROUND PRE-WARMER & TRIGGER MANAGEMENT (FASE 2 — R-3)
// ===========================================================================

/**
 * Entry point trigger terjadwal setiap 15 menit untuk memanaskan Tier-1 RAM Cache,
 * Tier-2 Sheet Snapshot, dan cache satelit/domain Rincian agar loading Ikhtisar < 1,5s.
 */
function radar_scheduledWarmCache() {
  var lock = (typeof LockService !== 'undefined') ? LockService.getScriptLock() : null;
  var acquired = !lock || lock.tryLock(1000);
  if (!acquired) {
    Logger.log('[radar_scheduledWarmCache] Dilewati: proses pemanasan sebelumnya masih berjalan.');
    return { success: true, skipped: true, reason: 'LOCK_BUSY' };
  }
  try {
    var now = new Date();
    var defaultMonthlyFilter = {
      mode: 'monthly',
      month: now.getMonth() + 1,
      year: now.getFullYear()
    };
    var agg = agg_collectAll(defaultMonthlyFilter, true);
    var warmedDomains = [];
    if (typeof rincian_warmCache === 'function') {
      warmedDomains = rincian_warmCache(defaultMonthlyFilter) || [];
    }
    var runAt = new Date().toISOString();
    try {
      PropertiesService.getScriptProperties().setProperty(PROP_KEY.WARM_CACHE_LAST_RUN, runAt);
    } catch (eProp) {}
    return {
      success: true,
      syncedAt: agg && agg.meta ? agg.meta.syncedAt : runAt,
      lastRunAt: runAt,
      warmedDomains: warmedDomains
    };
  } catch (e) {
    Logger.log('[radar_scheduledWarmCache] GAGAL: ' + e.message);
    return { success: false, error: e.message };
  } finally {
    if (lock && acquired) {
      try { lock.releaseLock(); } catch (eRel) {}
    }
  }
}

function _aggWarmTriggerState() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_KEY.WARM_CACHE_TRIGGER_ID);
  var aktif = false;

  if (id && typeof ScriptApp !== 'undefined') {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getUniqueId() === id) {
        aktif = true;
        break;
      }
    }
    if (!aktif) props.deleteProperty(PROP_KEY.WARM_CACHE_TRIGGER_ID);
  }

  return {
    aktif: aktif,
    jadwal: 'Setiap 15 menit',
    lastRunAt: props.getProperty(PROP_KEY.WARM_CACHE_LAST_RUN) || null
  };
}

function _aggInstallWarmTrigger() {
  _aggRemoveWarmTrigger();
  if (typeof ScriptApp === 'undefined') return;
  var trigger = ScriptApp.newTrigger('radar_scheduledWarmCache')
    .timeBased()
    .everyMinutes(15)
    .create();
  PropertiesService.getScriptProperties().setProperty(PROP_KEY.WARM_CACHE_TRIGGER_ID, trigger.getUniqueId());
}

function _aggRemoveWarmTrigger() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_KEY.WARM_CACHE_TRIGGER_ID);
  try {
    if (typeof ScriptApp !== 'undefined') {
      var triggers = ScriptApp.getProjectTriggers();
      for (var i = 0; i < triggers.length; i++) {
        var isTarget = (id && triggers[i].getUniqueId() === id) ||
          (typeof triggers[i].getHandlerFunction === 'function' && triggers[i].getHandlerFunction() === 'radar_scheduledWarmCache');
        if (isTarget) ScriptApp.deleteTrigger(triggers[i]);
      }
    }
  } catch (e) {
    Logger.log('[_aggRemoveWarmTrigger] ' + e.message);
  }
  props.deleteProperty(PROP_KEY.WARM_CACHE_TRIGGER_ID);
}

/**
 * Ambil status Pre-Warmer Cache Otomatis (SUPERADMIN only).
 * @param {string} token
 */
function radar_getWarmCacheSettings(token) {
  try {
    var session = _requireSession(token);
    assertScope(session, [ROLE.SUPERADMIN], null);
    return { success: true, data: _aggWarmTriggerState() };
  } catch (e) {
    Logger.log('[radar_getWarmCacheSettings] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Aktifkan atau nonaktifkan trigger Pre-Warmer setiap 15 menit (SUPERADMIN only).
 * @param {string} token
 * @param {boolean} aktif
 */
function radar_setWarmCacheTrigger(token, aktif) {
  try {
    return withLock(function () {
      var session = _requireSession(token);
      assertScope(session, [ROLE.SUPERADMIN], null);

      if (aktif === true) {
        _aggInstallWarmTrigger();
      } else if (aktif === false) {
        _aggRemoveWarmTrigger();
      } else {
        return { success: false, error: 'Nilai aktif tidak valid.' };
      }

      logAudit(
        session.userId,
        'UPDATE',
        'CACHE_PREWARMER',
        'SYSTEM_WARM_TRIGGER',
        'Pre-Warmer cache otomatis ' + (aktif ? 'diaktifkan (setiap 15 menit)' : 'dinonaktifkan') + ' oleh Superadmin.'
      );

      return { success: true, data: _aggWarmTriggerState() };
    });
  } catch (e) {
    Logger.log('[radar_setWarmCacheTrigger] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Jalankan Pre-Warmer Cache secara langsung (SUPERADMIN only).
 * @param {string} token
 */
function radar_runWarmCacheNow(token) {
  try {
    var session = _requireSession(token);
    assertScope(session, [ROLE.SUPERADMIN], null);

    var res = radar_scheduledWarmCache();
    if (!res || res.success === false) {
      return { success: false, error: (res && res.error) || 'Gagal memanaskan cache.' };
    }

    logAudit(
      session.userId,
      'SYNC_MANUAL',
      'CACHE_PREWARMER',
      'MANUAL_WARM',
      'Pre-Warmer cache dijalankan manual (' + (res.syncedAt || '-') + ').'
    );

    return {
      success: true,
      data: Object.assign({}, _aggWarmTriggerState(), {
        skipped: !!res.skipped,
        syncedAt: res.syncedAt || null,
        warmedDomains: res.warmedDomains || []
      })
    };
  } catch (e) {
    Logger.log('[radar_runWarmCacheNow] ' + e.message);
    return { success: false, error: e.message };
  }
}

