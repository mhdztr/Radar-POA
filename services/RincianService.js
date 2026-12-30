/**
 * services/RincianService.js
 * Endpoint & agregator Rincian Data (Drill-Down Pimpinan — Fase 8).
 *
 * Endpoint publik (google.script.run):
 *   rincian_get(token, domain, filter)
 *
 * Aturan keras (AGENTS.md & implementation_plan.md):
 *   - Read-only aggregator: tidak ada form input / mutasi satelit.
 *   - RBAC ketat: hanya SUPERADMIN, DIREKTUR, KADIV. STAF ditolak server.
 *   - Semua kalkulasi, deviasi, proyeksi, & temuan dihitung server-side.
 *   - Semua tanggal dikirim sebagai string yyyy-MM-dd (tidak boleh objek Date).
 *   - Tanpa data pribadi (NIP, NIK, ukuran baju/sepatu) & tanpa enum mentah di UI.
 *   - CacheService dipecah per chunk <= 90.000 char (batas 100 KB/kunci).
 */

var _RC_CACHE_TTL_SEC = 900;
var _RC_CACHE_CHUNK_LEN = 90000;
var _RC_EXEC_SAT_MEM = {};
var _RC_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var _RC_MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function _rcBuilders() {
  return {
    anggaran: _rcAnggaran,
    pengadaan: _rcPengadaan,
    bmn: _rcBmn,
    awak: _rcAwak,
    armada: _rcArmada,
    operasi: _rcOperasi,
    kegiatan: _rcKegiatan,
    kepatuhan: _rcKepatuhan
  };
}

// ===========================================================================
// ENDPOINT PUBLIK & RBAC
// ===========================================================================

function rincian_get(token, domain, filter) {
  try {
    _RC_EXEC_SAT_MEM = {};
    _rcAssert(token);
    var d = String(domain || '').trim();
    var builders = _rcBuilders();
    if (RC_DOMAINS.indexOf(d) === -1 || !builders[d]) {
      return { success: false, error: 'Domain rincian tidak dikenal' };
    }
    var f = filter || { mode: 'monthly', month: new Date().getMonth() + 1, year: new Date().getFullYear() };
    var key = _rcCacheKey(d, f);
    var hit = _rcCacheGet(key);
    if (hit) {
      hit.fromCache = true;
      return { success: true, data: hit };
    }
    var ctx = _rcContext(f);
    var data = builders[d](ctx);
    data.domain = d;
    data.generatedAt = new Date().toISOString();
    data.periodeLabel = ctx.periodeLabel;
    data.fromCache = false;
    _rcCachePut(key, data);
    return { success: true, data: data };
  } catch (e) {
    Logger.log('[rincian_get] ' + e.message);
    return { success: false, error: e.message };
  }
}

function _rcAssert(token) {
  var s = _dashAssertApproved(token);
  if ([ROLE.SUPERADMIN, ROLE.DIREKTUR, ROLE.KADIV].indexOf(s.role) === -1) {
    throw new Error('UNAUTHORIZED: Rincian hanya untuk pimpinan.');
  }
  return s;
}

// ===========================================================================
// KONTEKS & CACHE BERPOTONGAN
// ===========================================================================

function _rcContext(f) {
  var today = new Date();
  var range = filterToDateRange(f);
  var year = (f.mode === 'range' && f.dateTo)
    ? (_rcDate(f.dateTo) || today).getFullYear()
    : (Number(f.year) || today.getFullYear());
  var ytdRange = { startDate: new Date(year, 0, 1), endDate: range.endDate };
  var months = utils_getTrendMonths(f);

  var periodeLabel = '';
  if (f.mode === 'range' && (f.dateFrom || f.dateTo)) {
    periodeLabel = _rcFmtDateLabel(range.startDate) + ' \u2013 ' + _rcFmtDateLabel(range.endDate);
  } else {
    var mIdx = Math.max(0, Math.min(11, (Number(f.month) || (today.getMonth() + 1)) - 1));
    periodeLabel = _RC_MONTHS_FULL[mIdx] + ' ' + year;
  }

  return {
    filter: f,
    range: range,
    ytdRange: ytdRange,
    year: year,
    months: months,
    today: today,
    todayStr: _rcYmd(today),
    periodeLabel: periodeLabel
  };
}

function _rcCacheKey(domain, f) {
  var aggV = (typeof _aggGetVersion === 'function') ? _aggGetVersion() : '0';
  var txV = (typeof _dashTxVer === 'function') ? _dashTxVer() : '0';
  var fKey = (f.mode === 'range')
    ? ('range_' + (f.dateFrom || '') + '_' + (f.dateTo || ''))
    : ('monthly_' + (f.year || '') + '_' + (f.month || ''));
  return 'RC_' + aggV + '_' + txV + '_' + domain + '_' + fKey;
}

function _rcCachePut(key, obj) {
  try {
    var cache = CacheService.getScriptCache();
    var json = JSON.stringify(obj);
    var chunks = Math.ceil(json.length / _RC_CACHE_CHUNK_LEN) || 1;
    var map = {};
    map[key + '_n'] = String(chunks);
    for (var i = 0; i < chunks; i++) {
      map[key + '_' + i] = json.substring(i * _RC_CACHE_CHUNK_LEN, (i + 1) * _RC_CACHE_CHUNK_LEN);
    }
    if (typeof cache.putAll === 'function') {
      cache.putAll(map, _RC_CACHE_TTL_SEC);
    } else {
      Object.keys(map).forEach(function (k) { cache.put(k, map[k], _RC_CACHE_TTL_SEC); });
    }
  } catch (e) {
    Logger.log('[_rcCachePut] ' + e.message);
  }
}

function _rcCacheGet(key) {
  try {
    var cache = CacheService.getScriptCache();
    var nRaw = cache.get(key + '_n');
    if (!nRaw) return null;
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

/**
 * Pembacaan satelit ter-cache (in-execution memory + CacheService berpotongan)
 * agar domain seperti Armada, Awak, & Operasi tidak membuka ulang spreadsheet yang sama.
 */
function _rcReadSatCached(satKeys, sheetName, activeOnly) {
  var aggV = (typeof _aggGetVersion === 'function') ? _aggGetVersion() : '0';
  var txV = (typeof _dashTxVer === 'function') ? _dashTxVer() : '0';
  var primary = Array.isArray(satKeys) ? satKeys.join('|') : String(satKeys || '');
  var memKey = 'RC_SAT_' + aggV + '_' + txV + '_' + primary + '_' + sheetName + '_' + (activeOnly ? '1' : '0');

  if (_RC_EXEC_SAT_MEM[memKey]) return _RC_EXEC_SAT_MEM[memKey];

  var cached = _rcCacheGet(memKey);
  if (cached && cached.connected) {
    _RC_EXEC_SAT_MEM[memKey] = cached;
    return cached;
  }

  var res = readSatelliteRows(satKeys, sheetName, activeOnly);
  if (res && res.connected) {
    try {
      var safeCopy = JSON.parse(JSON.stringify(res));
      _rcCachePut(memKey, safeCopy);
      _RC_EXEC_SAT_MEM[memKey] = safeCopy;
      return safeCopy;
    } catch (eCopy) {
      _RC_EXEC_SAT_MEM[memKey] = res;
    }
  }
  return res;
}

/**
 * Memanaskan cache Rincian domain populer untuk filter aktif (dipanggil Pre-Warmer).
 */
function rincian_warmCache(filter) {
  _RC_EXEC_SAT_MEM = {};
  var f = filter || { mode: 'monthly', month: new Date().getMonth() + 1, year: new Date().getFullYear() };
  var domains = ['anggaran', 'pengadaan', 'armada', 'awak', 'operasi'];
  var builders = _rcBuilders();
  var ctx = _rcContext(f);
  var warmed = [];
  for (var i = 0; i < domains.length; i++) {
    var d = domains[i];
    if (!builders[d]) continue;
    try {
      var data = builders[d](ctx);
      data.domain = d;
      data.generatedAt = new Date().toISOString();
      data.periodeLabel = ctx.periodeLabel;
      data.fromCache = false;
      _rcCachePut(_rcCacheKey(d, f), data);
      warmed.push(d);
    } catch (eDom) {
      Logger.log('[rincian_warmCache] ' + d + ': ' + eDom.message);
    }
  }
  return warmed;
}

// ===========================================================================
// SHARED HELPERS
// ===========================================================================

function _rcDate(v) {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(v.getTime());
  var s = String(v).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && typeof _parseLocalDate === 'function') {
    var ld = _parseLocalDate(s, false);
    if (ld && !isNaN(ld.getTime())) return ld;
  }
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function _rcYmd(v) {
  var d = _rcDate(v);
  if (!d) return '';
  if (typeof Utilities !== 'undefined' && Utilities && typeof Utilities.formatDate === 'function') {
    return Utilities.formatDate(d, 'GMT+7', 'yyyy-MM-dd');
  }
  var y = d.getFullYear();
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

function _rcFmtDateLabel(v) {
  var d = _rcDate(v);
  if (!d) return '\u2014';
  return d.getDate() + ' ' + _RC_MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear();
}

function _rcMonthLabel(ym) {
  var m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(ym || '\u2014');
  var idx = parseInt(m[2], 10) - 1;
  return (_RC_MONTHS_SHORT[idx] || m[2]) + ' ' + m[1];
}

function _rcPeriodeLabel(pStr) {
  var m = String(pStr || '').match(/^(\d{4})-(\d{2})-W(\d{2})$/);
  if (!m) return String(pStr || '\u2014');
  var idx = parseInt(m[2], 10) - 1;
  return (_RC_MONTHS_SHORT[idx] || m[2]) + ' ' + m[1] + ' \u00B7 Minggu ' + parseInt(m[3], 10);
}

function _rcPeriodeShort(pStr) {
  var m = String(pStr || '').match(/^(\d{4})-(\d{2})-W(\d{2})$/);
  if (!m) return String(pStr || '\u2014');
  var idx = parseInt(m[2], 10) - 1;
  return (_RC_MONTHS_SHORT[idx] || m[2]) + ' \u00B7 M' + parseInt(m[3], 10);
}

function _rcDaysUntil(v, today) {
  var d = _rcDate(v);
  var t = _rcDate(today) || new Date();
  if (!d) return null;
  var dMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  var tMid = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((dMid - tMid) / 86400000);
}

function _rcNum(v) {
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function _rcPct(a, b, dec) {
  if (!b || b <= 0) return 0;
  var f = Math.pow(10, dec === undefined ? 1 : dec);
  return Math.round((a / b) * 100 * f) / f;
}

function _rcRound(n, dec) {
  var f = Math.pow(10, dec === undefined ? 1 : dec);
  return Math.round((Number(n) || 0) * f) / f;
}

function _rcHuman(tok) {
  var s = String(tok === undefined || tok === null ? '' : tok).trim();
  if (!s) return '\u2014';
  var out = s.replace(/_/g, ' ').toLowerCase().replace(/\b([a-z0-9]+)/g, function (w) {
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
  var acr = {
    'Ii': 'II', 'Iii': 'III', 'Iv': 'IV', 'Vi': 'VI', 'Vii': 'VII', 'Viii': 'VIII', 'Ix': 'IX',
    'Pns': 'PNS', 'P3k': 'PPPK', 'Pppk': 'PPPK', 'Pjlp': 'PJLP', 'Upt': 'UPT', 'Poa': 'POA',
    'Bmn': 'BMN', 'Stnk': 'STNK', 'Sp2d': 'SP2D', 'Abt': 'ABT', 'Bst': 'BST', 'Sk': 'SK',
    'Kkm': 'KKM', 'Wpp': 'WPP', 'Sdm': 'SDM', 'Tik': 'TIK', 'Tu': 'TU', 'Bast': 'BAST',
    'Akn': 'AKN', 'Rup': 'RUP'
  };
  return out.replace(/\b[A-Za-z0-9]+\b/g, function (w) {
    return acr[w] || w;
  });
}

function _rcLbl(group, tok) {
  var raw = String(tok === undefined || tok === null ? '' : tok).trim();
  if (!raw) return '\u2014';
  var upper = raw.toUpperCase();
  if (group === 'KATEGORI_PEG' && typeof _aggNormAknKategori === 'function') {
    upper = _aggNormAknKategori(upper);
  }
  var dict = RC_LABEL[group];
  if (dict && dict[upper]) return dict[upper];
  return _rcHuman(raw);
}

function _rcCleanInlineTokens(str) {
  var s = String(str === undefined || str === null ? '' : str);
  if (!s) return '\u2014';
  return s.replace(/\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/g, function (tok) {
    return _rcHuman(tok);
  });
}

function _rcBadge(text, tone) {
  return { text: String(text || '\u2014'), tone: tone || 'neut' };
}

function _rcKapalMap() {
  var map = {};
  (FLEET_34_TACTICAL_SEED || []).forEach(function (k) {
    var cls = _dashResolveShipClass(k.kelasKapal, k.kelas, k.panjangMeter);
    map[k.id] = { id: k.id, nama: k.nama, kelasLabel: cls.kelasLabel };
  });
  try {
    var rows = sheetToObjects(openMasterSheet(SHEET_MASTER.KAPAL));
    (rows || []).forEach(function (r) {
      var id = String(r['KapalID'] || '').trim();
      if (!id) return;
      var cls = _dashResolveShipClass(r['KelasKapal'], r['Kelas'], r['PanjangMeter']);
      map[id] = {
        id: id,
        nama: String(r['Nama'] || (map[id] && map[id].nama) || id),
        kelasLabel: cls.kelasLabel
      };
    });
  } catch (e) { }
  return map;
}

function _rcKapalCell(kapalMap, kapalId) {
  var id = String(kapalId || '').trim();
  if (!id) return null;
  var info = kapalMap[id];
  return { id: id, nama: info ? info.nama : id };
}

function _rcLatestBy(rows, keyFn) {
  var best = {};
  (rows || []).forEach(function (r) {
    var k = String(keyFn(r) || '').trim();
    if (!k) return;
    var ts = (_rcDate(r['Timestamp']) || new Date(0)).getTime();
    if (!best[k] || ts >= best[k].ts) {
      best[k] = { ts: ts, row: r };
    }
  });
  var out = {};
  Object.keys(best).forEach(function (k) { out[k] = best[k].row; });
  return out;
}

function _rcSortFindings(arr) {
  var rank = { crit: 0, warn: 1, info: 2, ok: 3 };
  return (arr || []).map(function (f) {
    return {
      tone: f.tone || 'info',
      text: String(f.text || '').replace(/\.+$/, '').trim()
    };
  }).filter(function (f) { return !!f.text; }).sort(function (a, b) {
    return (rank[a.tone] !== undefined ? rank[a.tone] : 9) - (rank[b.tone] !== undefined ? rank[b.tone] : 9);
  }).slice(0, 5);
}

function _rcDisconnected(label, tone, title) {
  return {
    title: title || ('Rincian ' + label),
    source: { label: label, tone: tone, connected: false, note: '' },
    summary: [],
    findings: [],
    charts: [],
    sections: [],
    matrix: null
  };
}

function _rcLimitRows(rows, sortFn) {
  var arr = (rows || []).slice();
  if (sortFn) arr.sort(sortFn);
  var total = arr.length;
  var max = RC_THRESHOLD.MAX_ROWS;
  if (total > max) {
    return { rows: arr.slice(0, max), truncated: true, totalRows: total };
  }
  return { rows: arr, truncated: false, totalRows: total };
}

function _rcFilterOpts(values) {
  var seen = {};
  var out = [];
  (values || []).forEach(function (v) {
    var s = String(v || '').trim();
    if (!s || s === '\u2014' || seen[s]) return;
    seen[s] = true;
    out.push({ value: s, label: s });
  });
  out.sort(function (a, b) { return a.label.localeCompare(b.label); });
  return out;
}

function _rcReadLookupMap(satKeys, sheetName, idCol, labelCol, fallbackPrefixStrip) {
  var map = {};
  var fill = function (rows) {
    (rows || []).forEach(function (r) {
      var k = String(r[idCol] || '').trim();
      var v = String(r[labelCol] || '').trim();
      if (k && v && !map[k]) map[k] = v;
    });
  };
  try {
    fill(sheetToObjects(openMasterSheet(sheetName)));
  } catch (eM) { }
  if (Object.keys(map).length === 0 && satKeys) {
    try {
      var sRes = _rcReadSatCached(satKeys, sheetName, false);
      fill(sRes.rows);
    } catch (eS) { }
  }
  return function (rawId) {
    var k = String(rawId || '').trim();
    if (!k) return '\u2014';
    if (map[k]) return map[k];
    if (fallbackPrefixStrip) k = k.replace(fallbackPrefixStrip, '');
    return _rcHuman(k);
  };
}

function _rcSafeManningMetrics(kapalMap, todayStr) {
  var nakhodaKeys = [PROP_KEY.NAKHODA_SS_ID, PROP_KEY.AWAK_SS_ID];
  var tgsRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.PENUGASAN_KAPAL, true);
  var manRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.MASTER_SAFE_MANNING, false);
  if ((!tgsRes.connected && !tgsRes.ssId) || !(manRes.rows || []).length) {
    return { available: false, byKapal: {} };
  }

  var minPerKelas = {};
  (manRes.rows || []).forEach(function (m) {
    var kls = String(m['KelasKapal'] || '').trim().toUpperCase();
    var pos = String(m['PosSijil'] || '').trim().toUpperCase();
    if (!kls || !pos) return;
    if (!minPerKelas[kls]) minPerKelas[kls] = {};
    minPerKelas[kls][pos] = _rcNum(m['Minimum']);
  });

  var activeByKapal = {};
  (tgsRes.rows || []).forEach(function (t) {
    var tglTurun = _rcYmd(t['TanggalTurun']);
    if (tglTurun && tglTurun < todayStr) return;
    var kId = String(t['KapalID'] || '').trim();
    var pos = String(t['PosSijil'] || '').trim().toUpperCase();
    if (!kId || !pos) return;
    if (!activeByKapal[kId]) activeByKapal[kId] = { total: 0, pos: {} };
    activeByKapal[kId].total++;
    activeByKapal[kId].pos[pos] = (activeByKapal[kId].pos[pos] || 0) + 1;
  });

  var shipRows = [];
  try {
    shipRows = sheetToObjects(openMasterSheet(SHEET_MASTER.KAPAL)) || [];
  } catch (eK) { }
  if (!shipRows.length) {
    (FLEET_34_TACTICAL_SEED || []).forEach(function (k) {
      shipRows.push({ KapalID: k.id, Nama: k.nama, KelasKapal: k.kelasKapal, Kelas: k.kelas, PanjangMeter: k.panjangMeter, StatusAktif: true });
    });
  }

  var byKapal = {};
  shipRows.forEach(function (k) {
    var aktifFlag = k['StatusAktif'] === true || String(k['StatusAktif'] || '').toUpperCase() === 'TRUE';
    if (!aktifFlag) return;
    var kId = String(k['KapalID'] || '').trim();
    if (!kId) return;
    var cls = _dashResolveShipClass(k['KelasKapal'], k['Kelas'], k['PanjangMeter']);
    var kls = cls.kelasKapal;
    var std = minPerKelas[kls];
    if (!std) return;
    var cur = activeByKapal[kId] || { total: 0, pos: {} };
    var minTot = 0;
    var deficits = [];
    var detailPos = [];
    Object.keys(std).forEach(function (pos) {
      var minN = std[pos] || 0;
      var curN = cur.pos[pos] || 0;
      minTot += minN;
      detailPos.push([_rcHuman(pos), 'Terisi ' + curN + ' dari minimum ' + minN]);
      if (curN < minN) {
        deficits.push({ pos: _rcHuman(pos), kurang: minN - curN, min: minN, terisi: curN });
      }
    });
    byKapal[kId] = {
      kapal: _rcKapalCell(kapalMap, kId),
      kelas: cls.kelasLabel,
      aktif: cur.total,
      minimum: minTot,
      laik: deficits.length === 0,
      deficits: deficits,
      detailPos: detailPos
    };
  });

  return { available: true, byKapal: byKapal };
}

// ===========================================================================
// 1. DOMAIN ANGGARAN (SIKAP: TX_TataUsaha)
// ===========================================================================

function _rcAnggaran(ctx) {
  var keys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var res = _rcReadSatCached(keys, SHEET_SIKAP.TATA_USAHA, true);
  if (!res.connected && !res.ssId) {
    return _rcDisconnected('SIKAP', 'sikap', 'Rincian Anggaran');
  }

  var rows = res.rows || [];
  var endMs = ctx.range.endDate.getTime();
  var ytdStartMs = ctx.ytdRange.startDate.getTime();

  var sortedAsc = rows.slice().map(function (r) {
    return { row: r, ts: _rcDate(r['Timestamp']) };
  }).filter(function (x) {
    return x.ts && x.ts.getTime() <= endMs;
  }).sort(function (a, b) {
    return a.ts.getTime() - b.ts.getTime();
  });

  var latestTu = sortedAsc.length ? sortedAsc[sortedAsc.length - 1].row : null;
  var paguReg = latestTu ? _rcNum(latestTu['PaguReguler']) : 0;
  var paguAbt = latestTu ? _rcNum(latestTu['PaguABT']) : 0;
  var paguTotal = paguReg + paguAbt;

  var monthBuckets = {};
  ctx.months.forEach(function (m) {
    monthBuckets[m] = { sp2dReg: 0, sp2dAbt: 0, akrReg: 0, akrAbt: 0 };
  });

  var sp2dYtd = 0;
  var akrYtd = 0;
  var weeklyRows = [];
  var periodesPresent = {};

  function _splitRow(r) {
    var sReg = _rcNum(r['RealisasiSP2D_Reguler_Minggu']);
    var sAbt = _rcNum(r['RealisasiSP2D_ABT_Minggu']);
    var aReg = _rcNum(r['RealisasiAkrual_Reguler_Minggu']);
    var aAbt = _rcNum(r['RealisasiAkrual_ABT_Minggu']);
    if (sReg === 0 && sAbt === 0) sReg = _rcNum(r['RealisasiSP2D_Minggu']);
    if (aReg === 0 && aAbt === 0) aReg = _rcNum(r['RealisasiAkrual_Minggu']);
    return { sReg: sReg, sAbt: sAbt, aReg: aReg, aAbt: aAbt };
  }

  sortedAsc.forEach(function (item) {
    var r = item.row;
    var tMs = item.ts.getTime();
    var pStr = String(r['Periode'] || '').trim();
    if (pStr) periodesPresent[pStr] = true;

    var vals = _splitRow(r);
    var mk = (typeof _aggMonthKey === 'function' ? _aggMonthKey(item.ts) : '') || (pStr.length >= 7 ? pStr.substring(0, 7) : '');
    if (monthBuckets[mk]) {
      monthBuckets[mk].sp2dReg += vals.sReg;
      monthBuckets[mk].sp2dAbt += vals.sAbt;
      monthBuckets[mk].akrReg += vals.aReg;
      monthBuckets[mk].akrAbt += vals.aAbt;
    }

    if (tMs >= ytdStartMs && tMs <= endMs) {
      sp2dYtd += vals.sReg + vals.sAbt;
      akrYtd += vals.aReg + vals.aAbt;
      var rowPagu = _rcNum(r['PaguReguler']) + _rcNum(r['PaguABT']);
      var dikirimYmd = _rcYmd(item.ts);
      var cat = String(r['CatatanRevisiPagu'] || '').trim();
      weeklyRows.push({
        _id: String(r['RowID'] || pStr || dikirimYmd),
        periode: _rcPeriodeLabel(pStr),
        sp2dReg: vals.sReg,
        sp2dAbt: vals.sAbt,
        akrReg: vals.aReg,
        akrAbt: vals.aAbt,
        pagu: rowPagu,
        catatan: cat || '\u2014',
        dikirim: dikirimYmd,
        _detail: [
          ['Periode', _rcPeriodeLabel(pStr)],
          ['SP2D Reguler', _rcFmtRp(vals.sReg)],
          ['SP2D ABT', _rcFmtRp(vals.sAbt)],
          ['Akrual Reguler', _rcFmtRp(vals.aReg)],
          ['Akrual ABT', _rcFmtRp(vals.aAbt)],
          ['Pagu Berlaku', _rcFmtRp(rowPagu)],
          ['Catatan Revisi Pagu', cat || '\u2014'],
          ['Tanggal Kirim', _rcFmtDateLabel(item.ts)]
        ]
      });
    }
  });

  // Riwayat revisi pagu
  var revisiRows = [];
  var prevPagu = null;
  sortedAsc.forEach(function (item) {
    var r = item.row;
    var pR = _rcNum(r['PaguReguler']);
    var pA = _rcNum(r['PaguABT']);
    if (prevPagu && (pR !== prevPagu.reg || pA !== prevPagu.abt)) {
      var ymd = _rcYmd(item.ts);
      var cat = String(r['CatatanRevisiPagu'] || '').trim() || '\u2014';
      revisiRows.push({
        _id: String(r['RowID'] || ymd),
        tanggal: ymd,
        paguRegLama: prevPagu.reg,
        paguRegBaru: pR,
        paguAbtLama: prevPagu.abt,
        paguAbtBaru: pA,
        catatan: cat,
        _detail: [
          ['Tanggal', _rcFmtDateLabel(item.ts)],
          ['Pagu Reguler Sebelumnya', _rcFmtRp(prevPagu.reg)],
          ['Pagu Reguler Baru', _rcFmtRp(pR)],
          ['Pagu ABT Sebelumnya', _rcFmtRp(prevPagu.abt)],
          ['Pagu ABT Baru', _rcFmtRp(pA)],
          ['Catatan Revisi', cat]
        ]
      });
    }
    prevPagu = { reg: pR, abt: pA };
  });

  var sp2dPct = _rcPct(sp2dYtd, paguTotal, 1);
  var akrualPct = _rcPct(akrYtd, paguTotal, 1);
  var sisaSp2d = paguTotal - sp2dYtd;
  var ketersediaanDana = paguTotal - akrYtd;
  var belumCair = Math.max(0, akrYtd - sp2dYtd);

  // Rincian RO / Output / Komponen (TX_Anggaran_RO)
  var roRes = { rows: [] };
  try {
    if (typeof SHEET_SIKAP !== 'undefined' && SHEET_SIKAP.ANGGARAN_RO) {
      roRes = _rcReadSatCached(keys, SHEET_SIKAP.ANGGARAN_RO, true) || { rows: [] };
    }
  } catch (eRo) {
    roRes = { rows: [] };
  }
  var roAll = roRes.rows || [];
  var endYm = (ctx.months && ctx.months.length)
    ? ctx.months[ctx.months.length - 1]
    : _rcYmd(ctx.range.endDate).substring(0, 7);
  var roMonthsMap = {};
  roAll.forEach(function (r) {
    var b = String(r['Bulan'] || '').trim();
    if (/^\d{4}-\d{2}$/.test(b)) roMonthsMap[b] = true;
  });
  var roMonths = Object.keys(roMonthsMap).sort();
  var roMonthsLeq = roMonths.filter(function (m) { return !endYm || m <= endYm; });
  var targetRoBulan = roMonthsLeq.length ? roMonthsLeq[roMonthsLeq.length - 1] : '';

  var roSectionRows = [];
  var roOutputTop = [];
  var sumberLabels = { REGULER: 'Reguler', ABT: 'ABT', MIXED: 'Reguler & ABT' };
  var kegLabels = {
    '2350': '2350 \u00B7 Pengendalian Operasi',
    '2352': '2352 \u00B7 Pemantauan SDKP',
    '2355': '2355 \u00B7 Dukungan Manajemen'
  };

  if (targetRoBulan) {
    roAll.forEach(function (r, idx) {
      if (String(r['Bulan'] || '').trim() !== targetRoBulan) return;
      var keg = String(r['KodeKegiatan'] || '').trim() || 'Lainnya';
      var kodeRO = String(r['KodeRO'] || '').trim();
      var level = String(r['Level'] || 'OUTPUT').toUpperCase().trim();
      var nama = String(r['NamaUraian'] || '').trim();
      var sumberRaw = String(r['SumberDana'] || 'REGULER').toUpperCase().trim();
      var sumberLabel = sumberLabels[sumberRaw] || 'Reguler';
      var paguR = _rcNum(r['PaguAnggaran']);
      var sp2dR = _rcNum(r['RealisasiSP2D']);
      var akruR = _rcNum(r['RealisasiAkrual']);
      var keterR = (r['KetersediaanDana'] !== '' && r['KetersediaanDana'] !== undefined && r['KetersediaanDana'] !== null)
        ? _rcNum(r['KetersediaanDana'])
        : (paguR - akruR);
      var pctS = _rcPct(sp2dR, paguR, 2);
      var pctA = _rcPct(akruR, paguR, 2);
      var kegDisp = kegLabels[keg] || keg;
      var uraianDisp = level === 'KOMPONEN' ? ('\u00B7 ' + nama) : nama;

      roSectionRows.push({
        _id: String(r['RowID'] || (targetRoBulan + '-' + kodeRO + '-' + idx)),
        _sortIdx: idx,
        kode: kodeRO,
        uraian: uraianDisp,
        kegiatan: kegDisp,
        sumber: sumberLabel,
        pagu: paguR,
        sp2d: sp2dR,
        pctSp2d: pctS,
        akrual: akruR,
        pctAkrual: pctA,
        ketersediaan: keterR,
        _detail: [
          ['Bulan Cut-Off', _rcMonthLabel(targetRoBulan)],
          ['Kode Kegiatan', kegDisp],
          ['Kode Output / Komponen', kodeRO],
          ['Uraian', nama],
          ['Level', level === 'KOMPONEN' ? 'Sub-Komponen' : 'Rincian Output'],
          ['Sumber Dana', sumberLabel],
          ['Pagu Anggaran', _rcFmtRp(paguR)],
          ['Realisasi SP2D', _rcFmtRp(sp2dR) + ' (' + _dashFmtDecId(pctS, 2) + '%)'],
          ['Realisasi Akrual', _rcFmtRp(akruR) + ' (' + _dashFmtDecId(pctA, 2) + '%)'],
          ['Ketersediaan Dana', _rcFmtRp(keterR)]
        ]
      });

      if (level === 'OUTPUT') {
        roOutputTop.push({ kode: kodeRO, nama: nama, pagu: paguR, sp2d: sp2dR, akrual: akruR });
      }
    });
  }

  roOutputTop.sort(function (a, b) { return b.pagu - a.pagu; });
  var top8Outputs = roOutputTop.slice(0, 8);

  var endMonthCount = Math.max(1, ctx.range.endDate.getMonth() + 1);
  var rataBulan = sp2dYtd / endMonthCount;
  var proyeksiVal = sp2dYtd + rataBulan * (12 - endMonthCount);
  var proyeksiPct = paguTotal > 0 ? Math.min(150, Math.max(0, _rcPct(proyeksiVal, paguTotal, 1))) : 0;

  // Kumulatif bulanan + Tabel A
  var kumSp2d = 0;
  var kumAkr = 0;
  var kumSp2dSeries = [];
  var kumAkrSeries = [];
  var paguSeries = [];
  var sp2dRegSeries = [];
  var sp2dAbtSeries = [];
  var bulananRows = [];

  ctx.months.forEach(function (m) {
    var b = monthBuckets[m] || { sp2dReg: 0, sp2dAbt: 0, akrReg: 0, akrAbt: 0 };
    var totS = b.sp2dReg + b.sp2dAbt;
    var totA = b.akrReg + b.akrAbt;
    kumSp2d += totS;
    kumAkr += totA;
    kumSp2dSeries.push(kumSp2d);
    kumAkrSeries.push(kumAkr);
    paguSeries.push(paguTotal);
    sp2dRegSeries.push(b.sp2dReg);
    sp2dAbtSeries.push(b.sp2dAbt);

    var pctPagu = _rcPct(kumSp2d, paguTotal, 1);
    var selisih = totA - totS;
    var mLabel = _rcMonthLabel(m);
    bulananRows.push({
      _id: m,
      _sortIdx: m,
      bulan: mLabel,
      sp2dReg: b.sp2dReg,
      sp2dAbt: b.sp2dAbt,
      akrReg: b.akrReg,
      akrAbt: b.akrAbt,
      kumSp2d: kumSp2d,
      pctPagu: pctPagu,
      selisih: selisih,
      _detail: [
        ['Bulan', mLabel],
        ['SP2D Reguler', _rcFmtRp(b.sp2dReg)],
        ['SP2D ABT', _rcFmtRp(b.sp2dAbt)],
        ['Akrual Reguler', _rcFmtRp(b.akrReg)],
        ['Akrual ABT', _rcFmtRp(b.akrAbt)],
        ['Kumulatif SP2D', _rcFmtRp(kumSp2d)],
        ['Serapan terhadap Pagu', _dashFmtDecId(pctPagu, 1) + '%'],
        ['Selisih Akrual \u2212 SP2D', _rcFmtRp(selisih)]
      ]
    });
  });

  // Cek minggu tanpa laporan pada rentang
  var expectedWeekSet = {};
  var probe = new Date(ctx.range.startDate.getTime());
  var rangeEndMs = ctx.range.endDate.getTime();
  while (probe.getTime() <= rangeEndMs) {
    expectedWeekSet[dateToPeriode(probe)] = true;
    probe.setDate(probe.getDate() + 7);
  }
  expectedWeekSet[dateToPeriode(ctx.range.endDate)] = true;
  var missingWeeks = Object.keys(expectedWeekSet).filter(function (pk) { return !periodesPresent[pk]; }).length;

  var findings = [];
  var gapPoin = _rcRound(akrualPct - sp2dPct, 1);
  if (gapPoin > RC_THRESHOLD.GAP_AKRUAL_POIN) {
    findings.push({
      tone: 'warn',
      text: 'Tagihan senilai Rp ' + _dashCompact(belumCair) + ' belum dicairkan (selisih akrual dan SP2D ' + _dashFmtDecId(gapPoin, 1) + ' poin)'
    });
  }
  if (paguTotal > 0) {
    if (proyeksiPct < RC_THRESHOLD.PROYEKSI_MIN_PCT) {
      findings.push({ tone: 'warn', text: 'Proyeksi serapan akhir tahun ' + _dashFmtDecId(proyeksiPct, 1) + '% dengan laju saat ini' });
    } else {
      findings.push({ tone: 'ok', text: 'Proyeksi serapan akhir tahun ' + _dashFmtDecId(proyeksiPct, 1) + '% melampaui target 95%' });
    }
  }
  if (missingWeeks > 0) {
    findings.push({ tone: 'info', text: missingWeeks + ' minggu belum ada laporan realisasi pada rentang ini' });
  }
  if (revisiRows.length > 0) {
    findings.push({ tone: 'info', text: 'Pagu direvisi ' + revisiRows.length + ' kali tahun ini' });
  }

  var monthLabels = ctx.months.map(_rcMonthLabel);
  var mingguanLim = _rcLimitRows(weeklyRows, function (a, b) { return b.dikirim.localeCompare(a.dikirim); });
  var revisiLim = _rcLimitRows(revisiRows, function (a, b) { return b.tanggal.localeCompare(a.tanggal); });

  var charts = [
    {
      id: 'ang-kum',
      title: 'Kumulatif Realisasi vs Pagu',
      type: 'line',
      fmt: 'rp',
      labels: monthLabels,
      datasets: [
        { label: 'SP2D Kumulatif', data: kumSp2dSeries, tone: 'sikap' },
        { label: 'Akrual Kumulatif', data: kumAkrSeries, tone: 'primary', dashed: true },
        { label: 'Pagu Total', data: paguSeries, tone: 'neut', dashed: true }
      ]
    },
    {
      id: 'ang-sumber',
      title: 'SP2D per Sumber Dana',
      type: 'stack',
      fmt: 'rp',
      labels: monthLabels,
      datasets: [
        { label: 'Reguler', data: sp2dRegSeries, tone: 'sikap' },
        { label: 'ABT', data: sp2dAbtSeries, tone: 'brass' }
      ]
    }
  ];
  if (top8Outputs.length > 0) {
    charts.push({
      id: 'ang-output',
      title: 'Serapan per Output Utama (' + _rcMonthLabel(targetRoBulan) + ')',
      type: 'hbar',
      fmt: 'rp',
      labels: top8Outputs.map(function (o) {
        var lbl = o.kode + ' ' + o.nama;
        return lbl.length > 34 ? lbl.substring(0, 33) + '\u2026' : lbl;
      }),
      datasets: [
        { label: 'Pagu', data: top8Outputs.map(function (o) { return o.pagu; }), tone: 'neut' },
        { label: 'Realisasi SP2D', data: top8Outputs.map(function (o) { return o.sp2d; }), tone: 'sikap' },
        { label: 'Realisasi Akrual', data: top8Outputs.map(function (o) { return o.akrual; }), tone: 'brass' }
      ]
    });
  }

  var sections = [];
  if (roSectionRows.length > 0) {
    var kegOptions = [];
    var kegSeen = {};
    roSectionRows.forEach(function (r) {
      if (!kegSeen[r.kegiatan]) { kegSeen[r.kegiatan] = true; kegOptions.push(r.kegiatan); }
    });
    var sumberOptions = [];
    var sSeen = {};
    roSectionRows.forEach(function (r) {
      if (!sSeen[r.sumber]) { sSeen[r.sumber] = true; sumberOptions.push(r.sumber); }
    });
    sections.push({
      id: 'rincian_ro',
      title: 'Rincian per Kegiatan, Output & Komponen (' + _rcMonthLabel(targetRoBulan) + ')',
      desc: 'Rincian pagu, realisasi SP2D, akrual, dan ketersediaan dana per kegiatan dan output',
      columns: [
        { key: 'kode', label: 'Kode', type: 'text', align: 'left' },
        { key: 'uraian', label: 'Kegiatan / Output / Komponen', type: 'text', align: 'left' },
        { key: 'kegiatan', label: 'Kegiatan', type: 'text', align: 'left' },
        { key: 'sumber', label: 'Sumber Dana', type: 'badge', align: 'center' },
        { key: 'pagu', label: 'Pagu Anggaran', type: 'rp', align: 'right' },
        { key: 'sp2d', label: 'Realisasi SP2D', type: 'rp', align: 'right' },
        { key: 'pctSp2d', label: '% SP2D', type: 'pct', align: 'right' },
        { key: 'akrual', label: 'Realisasi Akrual', type: 'rp', align: 'right' },
        { key: 'pctAkrual', label: '% Akrual', type: 'pct', align: 'right' },
        { key: 'ketersediaan', label: 'Ketersediaan Dana', type: 'rp', align: 'right' }
      ],
      rows: roSectionRows,
      filters: [
        { key: 'kegiatan', label: 'Kegiatan', options: kegOptions },
        { key: 'sumber', label: 'Sumber Dana', options: sumberOptions }
      ],
      defaultSort: { key: '_sortIdx', dir: 'asc' },
      searchKeys: ['kode', 'uraian', 'kegiatan'],
      exportName: 'rincian-anggaran-ro-' + targetRoBulan,
      truncated: false,
      totalRows: roSectionRows.length
    });
  }

  sections.push(
      {
        id: 'bulanan',
        title: 'Rekap Bulanan',
        desc: 'Realisasi SP2D, Akrual, dan kumulatif terhadap pagu per bulan berjalan',
        columns: [
          { key: 'bulan', label: 'Bulan', type: 'text', align: 'left' },
          { key: 'sp2dReg', label: 'SP2D Reguler', type: 'rp', align: 'right' },
          { key: 'sp2dAbt', label: 'SP2D ABT', type: 'rp', align: 'right' },
          { key: 'akrReg', label: 'Akrual Reguler', type: 'rp', align: 'right' },
          { key: 'akrAbt', label: 'Akrual ABT', type: 'rp', align: 'right' },
          { key: 'kumSp2d', label: 'Kumulatif SP2D', type: 'rp', align: 'right' },
          { key: 'pctPagu', label: 'Serapan', type: 'pct', align: 'right' },
          { key: 'selisih', label: 'Akrual \u2212 SP2D', type: 'rp', align: 'right' }
        ],
        rows: bulananRows,
        filters: [],
        defaultSort: { key: '_sortIdx', dir: 'asc' },
        searchKeys: ['bulan'],
        exportName: 'rincian-anggaran-bulanan',
        truncated: false,
        totalRows: bulananRows.length
      },
      {
        id: 'mingguan',
        title: 'Laporan Mingguan',
        desc: 'Seluruh laporan realisasi mingguan Sub Bagian Tata Usaha hingga periode terpilih',
        columns: [
          { key: 'periode', label: 'Periode', type: 'text', align: 'left' },
          { key: 'sp2dReg', label: 'SP2D Reguler', type: 'rp', align: 'right' },
          { key: 'sp2dAbt', label: 'SP2D ABT', type: 'rp', align: 'right' },
          { key: 'akrReg', label: 'Akrual Reguler', type: 'rp', align: 'right' },
          { key: 'akrAbt', label: 'Akrual ABT', type: 'rp', align: 'right' },
          { key: 'pagu', label: 'Pagu Berlaku', type: 'rp', align: 'right' },
          { key: 'catatan', label: 'Catatan Revisi Pagu', type: 'text', align: 'left' },
          { key: 'dikirim', label: 'Dikirim', type: 'date', align: 'left' }
        ],
        rows: mingguanLim.rows,
        filters: [],
        defaultSort: { key: 'dikirim', dir: 'desc' },
        searchKeys: ['periode', 'catatan'],
        exportName: 'rincian-anggaran-mingguan',
        truncated: mingguanLim.truncated,
        totalRows: mingguanLim.totalRows
      },
      {
        id: 'revisi',
        title: 'Riwayat Revisi Pagu',
        desc: 'Perubahan nilai Pagu Reguler maupun ABT beserta catatannya sepanjang tahun berjalan',
        columns: [
          { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
          { key: 'paguRegLama', label: 'Reguler Lama', type: 'rp', align: 'right' },
          { key: 'paguRegBaru', label: 'Reguler Baru', type: 'rp', align: 'right' },
          { key: 'paguAbtLama', label: 'ABT Lama', type: 'rp', align: 'right' },
          { key: 'paguAbtBaru', label: 'ABT Baru', type: 'rp', align: 'right' },
          { key: 'catatan', label: 'Catatan', type: 'text', align: 'left' }
        ],
        rows: revisiLim.rows,
        filters: [],
        defaultSort: { key: 'tanggal', dir: 'desc' },
        searchKeys: ['catatan'],
        exportName: 'rincian-anggaran-revisi-pagu',
        truncated: revisiLim.truncated,
        totalRows: revisiLim.totalRows
      }
  );

  return {
    title: 'Rincian Anggaran',
    source: { label: 'SIKAP', tone: 'sikap', connected: true, note: '' },
    summary: [
      { label: 'Pagu Total', value: paguTotal, fmt: 'rp', sub: 'Reguler Rp ' + _dashCompact(paguReg) + ' \u00B7 ABT Rp ' + _dashCompact(paguAbt), tone: 'sikap' },
      { label: 'Realisasi SP2D', value: sp2dPct, fmt: 'pct', sub: 'Rp ' + _dashCompact(sp2dYtd) + ' \u00B7 Sisa Rp ' + _dashCompact(sisaSp2d), tone: 'sikap' },
      { label: 'Realisasi Akrual', value: akrualPct, fmt: 'pct', sub: 'Rp ' + _dashCompact(akrYtd) + ' s.d. bulan ini', tone: 'info' },
      { label: 'Ketersediaan Dana', value: ketersediaanDana, fmt: 'rp', sub: 'Sisa pagu setelah komitmen akrual', tone: ketersediaanDana < 0 ? 'warn' : 'ok' },
      { label: 'Tagihan Belum Cair', value: belumCair, fmt: 'rp', sub: 'Selisih Akrual dan SP2D', tone: gapPoin > RC_THRESHOLD.GAP_AKRUAL_POIN ? 'warn' : 'neut' },
      { label: 'Proyeksi Akhir Tahun', value: proyeksiPct, fmt: 'pct', sub: 'Laju rata-rata ' + endMonthCount + ' bulan', tone: proyeksiPct < RC_THRESHOLD.PROYEKSI_MIN_PCT ? 'warn' : 'ok' }
    ],
    findings: _rcSortFindings(findings),
    charts: charts,
    sections: sections,
    matrix: null
  };
}

function _rcFmtRp(n) {
  var num = Math.round(Number(n) || 0);
  var neg = num < 0;
  var s = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'Rp ' + s;
}

// ===========================================================================
// 2. DOMAIN PENGADAAN (SIKAP: TX_Paket_Progres + Master_Paket)
// ===========================================================================

function _rcComputePaketTenggat(r, todayDate, kritisHari) {
  var tahap = String(r['TahapPekerjaan'] || '').trim().toUpperCase();
  var noBast = String(r['NomorBAST'] || '').trim();
  var tglBast = _rcYmd(r['TglBAST']);
  if (tahap === 'SELESAI' || (tahap === 'BAST' && noBast)) {
    return {
      label: 'Selesai BAST',
      badge: _rcBadge('Selesai BAST', 'ok'),
      isTerlambat: false,
      isKritis: false,
      isSelesaiBast: true,
      urgencyRank: 0
    };
  }
  var targetStr = _rcYmd(r['TglTargetBAST']) || _rcYmd(r['TglSelesaiKontrak']);
  if (!targetStr) return null;
  var sisa = _rcDaysUntil(targetStr, todayDate);
  if (sisa === null) return null;
  if (sisa < 0) {
    return {
      label: 'Terlambat',
      badge: _rcBadge('Terlambat ' + Math.abs(sisa) + ' hr', 'crit'),
      isTerlambat: true,
      isKritis: false,
      isSelesaiBast: false,
      urgencyRank: 300 + Math.abs(sisa)
    };
  }
  if (sisa <= kritisHari) {
    return {
      label: 'Kritis',
      badge: _rcBadge('Kritis H-' + sisa, 'warn'),
      isTerlambat: false,
      isKritis: true,
      isSelesaiBast: false,
      urgencyRank: 200 - sisa
    };
  }
  return {
    label: 'Sesuai Jadwal',
    badge: _rcBadge('H-' + sisa, 'info'),
    isTerlambat: false,
    isKritis: false,
    isSelesaiBast: false,
    urgencyRank: 10
  };
}

function _rcPengadaan(ctx) {
  var keys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var pktRes = _rcReadSatCached(keys, SHEET_SIKAP.PAKET_PROGRES, true);
  if (!pktRes.connected && !pktRes.ssId) {
    return _rcDisconnected('SIKAP', 'sikap', 'Rincian Pengadaan');
  }

  var mRes = _rcReadSatCached(keys, SHEET_SIKAP.MASTER_PAKET, false);
  var masterMap = {};
  (mRes.rows || []).forEach(function (m) {
    var pid = String(m['PaketID'] || '').trim();
    if (!pid) return;
    var thn = Number(m['TahunAnggaran']);
    if (thn && thn !== ctx.year) return;
    masterMap[pid] = {
      nama: String(m['NamaPaket'] || pid),
      jenis: _rcLbl('JENIS_PENGADAAN', m['JenisPengadaan']),
      pagu: _rcNum(m['PaguAnggaran'])
    };
  });

  var endMs = ctx.range.endDate.getTime();
  var endMonth = ctx.range.endDate.getMonth() + 1;
  var todayDate = new Date();
  var kritisHari = RC_THRESHOLD.PAKET_KRITIS_HARI || 14;
  var allInRange = (pktRes.rows || []).filter(function (r) {
    var d = _rcDate(r['Timestamp']);
    return !d || d.getTime() <= endMs;
  });

  var histByPaket = {};
  allInRange.forEach(function (r) {
    var pid = String(r['PaketID'] || '').trim();
    if (!pid) return;
    if (!histByPaket[pid]) histByPaket[pid] = [];
    histByPaket[pid].push(r);
  });

  var latestByPaket = _rcLatestBy(allInRange, function (r) { return r['PaketID']; });

  var tahapOrder = ['PERSIAPAN', 'PEMILIHAN', 'KONTRAK', 'PELAKSANAAN', 'BAST', 'SELESAI'];
  var tahapCounts = { PERSIAPAN: 0, PEMILIHAN: 0, KONTRAK: 0, PELAKSANAAN: 0, BAST: 0, SELESAI: 0 };

  var totalPagu = 0, totalKontrak = 0, efisiensi = 0, sumFisik = 0;
  var cntDeviasi = 0, cntTelat = 0, cntKritis = 0, cntKendala = 0;
  var cntTerlambatBast = 0, cntKritisBast = 0, cntSelesaiBast = 0;
  var outRows = [];

  Object.keys(latestByPaket).forEach(function (pid) {
    var r = latestByPaket[pid];
    var m = masterMap[pid] || { nama: pid, jenis: '\u2014', pagu: 0 };
    var namaPaket = (m.nama && m.nama !== pid) ? m.nama : (String(r['NamaPaket'] || '').trim() || pid);
    var tahapRaw = String(r['TahapPekerjaan'] || 'PERSIAPAN').trim().toUpperCase();
    var tahapLbl = _rcLbl('TAHAP_PAKET', tahapRaw);
    if (tahapCounts[tahapRaw] !== undefined) tahapCounts[tahapRaw]++;

    var pagu = m.pagu;
    var kontrak = _rcNum(r['NilaiKontrak']);
    var keu = _rcNum(r['RealisasiKeuangan']);
    var fisik = _rcRound(_rcNum(r['ProgresFisikPct']), 1);
    var keuPct = _rcPct(keu, kontrak, 1);
    var dev = _rcRound(fisik - keuPct, 1);
    var devAbs = _rcRound(Math.abs(dev), 1);

    totalPagu += pagu;
    totalKontrak += kontrak;
    if (kontrak > 0 && pagu > 0) efisiensi += (pagu - kontrak);
    sumFisik += fisik;

    var sudahKontrak = ['KONTRAK', 'PELAKSANAAN', 'BAST', 'SELESAI'].indexOf(tahapRaw) !== -1;
    var devBadge;
    if (!sudahKontrak || kontrak <= 0) {
      devBadge = _rcBadge('Belum kontrak', 'neut');
    } else if (devAbs > RC_THRESHOLD.DEVIASI_PAKET_POIN) {
      devBadge = _rcBadge('Selisih ' + _dashFmtDecId(devAbs, 1) + ' poin', 'warn');
    } else {
      devBadge = _rcBadge('Sesuai', 'ok');
    }

    var isDev = sudahKontrak && kontrak > 0 && devAbs > RC_THRESHOLD.DEVIASI_PAKET_POIN;
    var isTelat = (tahapRaw === 'PERSIAPAN' || tahapRaw === 'PEMILIHAN') && endMonth > RC_THRESHOLD.PAKET_TELAT_BULAN;
    var isKritis = endMonth >= RC_THRESHOLD.PAKET_KRITIS_BULAN && fisik < RC_THRESHOLD.PAKET_KRITIS_FISIK && tahapRaw !== 'SELESAI';
    if (isDev) cntDeviasi++;
    if (isTelat) cntTelat++;
    if (isKritis) cntKritis++;

    var tenggatInfo = _rcComputePaketTenggat(r, todayDate, kritisHari);
    if (tenggatInfo) {
      if (tenggatInfo.isSelesaiBast) cntSelesaiBast++;
      if (tenggatInfo.isTerlambat) cntTerlambatBast++;
      if (tenggatInfo.isKritis) cntKritisBast++;
    } else {
      tenggatInfo = {
        label: 'Belum Diisi',
        badge: _rcBadge('Belum diisi', 'neut'),
        isTerlambat: false,
        isKritis: false,
        isSelesaiBast: false,
        urgencyRank: 0
      };
    }

    var kendala = _rcCleanInlineTokens(String(r['KendalaKeterangan'] || '').trim());
    if (kendala && kendala !== '\u2014') cntKendala++;
    var rekanan = String(r['RekananPenyedia'] || '').trim() || '\u2014';
    var noKontrak = String(r['NomorKontrak'] || '').trim() || '\u2014';
    var ppk = String(r['PPK'] || '').trim();
    var picKontrak = String(r['PIC_Kontrak'] || '').trim();
    var pic = picKontrak || ppk || '\u2014';
    var tglKontrak = _rcYmd(r['TglKontrak']);
    var targetBast = _rcYmd(r['TglTargetBAST']) || _rcYmd(r['TglSelesaiKontrak']);
    var noBast = String(r['NomorBAST'] || '').trim() || '\u2014';
    var tglBast = _rcYmd(r['TglBAST']);
    var sumberDana = _rcCleanInlineTokens(String(r['SumberDana'] || '').trim()) || '\u2014';
    var adendumKe = parseInt(r['AdendumKe'], 10) || 0;
    var lapTgl = _rcYmd(r['Timestamp']);

    var histRows = (histByPaket[pid] || []).slice().sort(function (a, b) {
      return (_rcDate(b['Timestamp']) || new Date(0)).getTime() - (_rcDate(a['Timestamp']) || new Date(0)).getTime();
    }).map(function (hr) {
      return {
        tanggal: _rcYmd(hr['Timestamp']),
        tahap: _rcLbl('TAHAP_PAKET', hr['TahapPekerjaan']),
        fisik: _rcRound(_rcNum(hr['ProgresFisikPct']), 1),
        keu: _rcNum(hr['RealisasiKeuangan']),
        kendala: _rcCleanInlineTokens(String(hr['KendalaKeterangan'] || '').trim() || '\u2014')
      };
    });

    var needAttn = isKritis || isDev || isTelat || tenggatInfo.isTerlambat || tenggatInfo.isKritis;
    outRows.push({
      _id: pid,
      _hl: needAttn,
      _flag: needAttn ? 'Ya' : 'Tidak',
      deviasiRank: isDev ? devAbs : (tenggatInfo.urgencyRank > 100 ? tenggatInfo.urgencyRank : -1),
      nama: namaPaket,
      jenis: m.jenis,
      pic: pic,
      pagu: pagu,
      kontrak: kontrak,
      rekanan: rekanan,
      tahap: tahapLbl,
      targetBast: targetBast,
      tenggat: tenggatInfo.badge,
      tenggatLabel: tenggatInfo.label,
      noBast: noBast,
      fisik: fisik,
      keuPct: keuPct,
      deviasi: devBadge,
      kendala: kendala,
      _evidenceUrl: String(r['EvidenceBAST'] || r['EvidenceUrl'] || '').trim(),
      _detail: [
        ['Nama Paket', namaPaket],
        ['ID Paket RUP', pid],
        ['Jenis Pengadaan', m.jenis],
        ['PIC Kontrak', picKontrak || '\u2014'],
        ['PPK', ppk || '\u2014'],
        ['Sumber Dana', sumberDana],
        ['Adendum', adendumKe > 0 ? ('Adendum ke-' + adendumKe) : 'Kontrak awal'],
        ['Pagu Anggaran', _rcFmtRp(pagu)],
        ['Nomor Kontrak', noKontrak],
        ['Tanggal Kontrak', _rcFmtDateLabel(tglKontrak)],
        ['Rekanan Penyedia', rekanan],
        ['Nilai Kontrak', _rcFmtRp(kontrak)],
        ['Tahap Pekerjaan', tahapLbl],
        ['Target BAST', _rcFmtDateLabel(targetBast)],
        ['Status Tenggat', tenggatInfo.badge.text],
        ['Nomor BAST', noBast],
        ['Tanggal BAST', _rcFmtDateLabel(tglBast)],
        ['Progres Fisik', _dashFmtDecId(fisik, 1) + '%'],
        ['Realisasi Keuangan', _rcFmtRp(keu) + ' (' + _dashFmtDecId(keuPct, 1) + '%)'],
        ['Status Kesesuaian', devBadge.text],
        ['Kendala Lapangan', kendala],
        ['Laporan Terakhir', _rcFmtDateLabel(lapTgl)]
      ],
      _history: {
        columns: [
          { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
          { key: 'tahap', label: 'Tahap', type: 'text', align: 'left' },
          { key: 'fisik', label: 'Fisik', type: 'pct', align: 'right' },
          { key: 'keu', label: 'Keuangan', type: 'rp', align: 'right' },
          { key: 'kendala', label: 'Kendala', type: 'text', align: 'left' }
        ],
        rows: histRows
      }
    });
  });

  var avgFisik = outRows.length ? _rcRound(sumFisik / outRows.length, 1) : 0;
  var findings = [];
  if (cntTerlambatBast > 0) findings.push({ tone: 'crit', text: cntTerlambatBast + ' kontrak melewati target tanggal BAST' });
  if (cntKritisBast > 0) findings.push({ tone: 'warn', text: cntKritisBast + ' kontrak mendekati target BAST dalam ' + kritisHari + ' hari' });
  if (cntKritis > 0) findings.push({ tone: 'crit', text: cntKritis + ' paket baru mencapai fisik di bawah 50% menjelang akhir tahun' });
  if (cntDeviasi > 0) findings.push({ tone: 'warn', text: cntDeviasi + ' paket memiliki selisih progres fisik dan keuangan lebih dari 10 poin' });
  if (cntTelat > 0) findings.push({ tone: 'warn', text: cntTelat + ' paket masih di tahap persiapan atau pemilihan setelah Juni' });
  if (cntKendala > 0) findings.push({ tone: 'info', text: cntKendala + ' paket mencatat kendala lapangan' });

  var top10 = outRows.slice().sort(function (a, b) { return b.kontrak - a.kontrak; }).slice(0, 10);
  var lim = _rcLimitRows(outRows, function (a, b) {
    return (b.deviasiRank - a.deviasiRank) || (b.kontrak - a.kontrak);
  });

  var picOpts = _rcFilterOpts(lim.rows.map(function (r) { return r.pic === '\u2014' ? '' : r.pic; }));
  var pkgFilters = [
    { key: 'tahap', label: 'Tahap', options: _rcFilterOpts(lim.rows.map(function (r) { return r.tahap; })) },
    { key: 'tenggatLabel', label: 'Status Tenggat', options: _rcFilterOpts(lim.rows.map(function (r) { return r.tenggatLabel; })) },
    { key: 'jenis', label: 'Jenis', options: _rcFilterOpts(lim.rows.map(function (r) { return r.jenis; })) },
    { key: '_flag', label: 'Perhatian', options: [{ value: 'Ya', label: 'Perlu Perhatian' }, { value: 'Tidak', label: 'Normal' }] }
  ];
  if (picOpts.length > 0) {
    pkgFilters.splice(2, 0, { key: 'pic', label: 'PIC / PPK', options: picOpts });
  }

  return {
    title: 'Rincian Pengadaan',
    source: { label: 'SIKAP', tone: 'sikap', connected: true, note: '' },
    summary: [
      { label: 'Jumlah Paket', value: outRows.length, fmt: 'num', sub: cntSelesaiBast + ' selesai BAST \u00B7 ' + cntTerlambatBast + ' terlambat', tone: cntTerlambatBast > 0 ? 'warn' : 'sikap' },
      { label: 'Total Pagu Paket', value: totalPagu, fmt: 'rp', sub: 'Katalog pengadaan ' + ctx.year, tone: 'info' },
      { label: 'Total Nilai Kontrak', value: totalKontrak, fmt: 'rp', sub: 'Paket berkontrak', tone: 'sikap' },
      { label: 'Efisiensi Pengadaan', value: efisiensi, fmt: 'rp', sub: 'Selisih pagu dan kontrak', tone: efisiensi >= 0 ? 'ok' : 'warn' },
      { label: 'Rata-rata Fisik', value: avgFisik, fmt: 'pct', sub: cntKritisBast > 0 ? (cntKritisBast + ' kontrak kritis BAST') : 'Capaian seluruh paket', tone: cntKritisBast > 0 ? 'warn' : 'sikap' }
    ],
    findings: _rcSortFindings(findings).slice(0, 5),
    charts: [
      {
        id: 'pkt-tahap',
        title: 'Sebaran Paket per Tahap',
        type: 'bar',
        fmt: 'num',
        labels: tahapOrder.map(function (t) { return _rcLbl('TAHAP_PAKET', t); }),
        datasets: [{
          label: 'Paket',
          data: tahapOrder.map(function (t) { return tahapCounts[t] || 0; }),
          tone: 'sikap'
        }]
      },
      {
        id: 'pkt-dev',
        title: 'Fisik vs Keuangan (10 Kontrak Terbesar)',
        type: 'hbar',
        fmt: 'pct',
        labels: top10.map(function (r) { return r.nama.length > 26 ? r.nama.substring(0, 25) + '\u2026' : r.nama; }),
        datasets: [
          { label: 'Fisik %', data: top10.map(function (r) { return r.fisik; }), tone: 'sikap' },
          { label: 'Keuangan %', data: top10.map(function (r) { return r.keuPct; }), tone: 'brass' }
        ]
      }
    ],
    sections: [{
      id: 'paket',
      title: 'Daftar Paket Pengadaan',
      desc: 'Progres terbaru per paket pengadaan beserta target BAST dan deviasi fisik terhadap keuangan',
      columns: [
        { key: 'nama', label: 'Nama Paket', type: 'text', align: 'left' },
        { key: 'pic', label: 'PIC / PPK', type: 'text', align: 'left' },
        { key: 'pagu', label: 'Pagu', type: 'rp', align: 'right' },
        { key: 'kontrak', label: 'Nilai Kontrak', type: 'rp', align: 'right' },
        { key: 'rekanan', label: 'Rekanan', type: 'text', align: 'left' },
        { key: 'tahap', label: 'Tahap', type: 'text', align: 'left' },
        { key: 'targetBast', label: 'Target BAST', type: 'date', align: 'left' },
        { key: 'tenggat', label: 'Tenggat', type: 'badge', align: 'center' },
        { key: 'fisik', label: 'Fisik', type: 'pct', align: 'right' },
        { key: 'keuPct', label: 'Keuangan', type: 'pct', align: 'right' },
        { key: 'deviasi', label: 'Kesesuaian', type: 'badge', align: 'center' },
        { key: 'kendala', label: 'Kendala', type: 'text', align: 'left' }
      ],
      rows: lim.rows,
      filters: pkgFilters,
      defaultSort: { key: 'deviasiRank', dir: 'desc' },
      searchKeys: ['nama', 'pic', 'rekanan', 'noBast', 'kendala'],
      exportName: 'rincian-pengadaan-paket',
      truncated: lim.truncated,
      totalRows: lim.totalRows
    }],
    matrix: null
  };
}

// ===========================================================================
// 3. DOMAIN ASET BMN (SIKAP: TX_BMN_Aset + TX_BMN_Penghapusan)
// ===========================================================================

function _rcBmn(ctx) {
  var keys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var asetRes = _rcReadSatCached(keys, SHEET_SIKAP.BMN_ASET, true);
  if (!asetRes.connected && !asetRes.ssId) {
    return _rcDisconnected('SIKAP', 'sikap', 'Rincian Aset BMN');
  }

  var hpsRes = _rcReadSatCached(keys, SHEET_SIKAP.BMN_PENGHAPUSAN, true);
  var kapalMap = _rcKapalMap();
  var resolveLokasi = _rcReadLookupMap(keys, 'Master_Lokasi_UPT', 'LokasiID', 'NamaLokasi', /^UPT-/i);
  var resolveKategori = _rcReadLookupMap(keys, 'Master_BMN_Kategori', 'KodeKategori', 'NamaKategori', /^KAT-/i);

  var activeRows = asetRes.rows || [];
  var totalUnit = 0, totalPerolehan = 0, totalBuku = 0;
  var rusakBeratCount = 0, rusakBeratBuku = 0, rusakBeratAktif = 0, rusakBeratAktifBuku = 0;
  var dalamHapusCount = 0, belumVerifCount = 0;
  var byLokasi = {};
  var asetOut = [];
  var kendOut = [];
  var pajakLewat = 0, pajakSegera = 0;

  activeRows.forEach(function (r) {
    var asetId = String(r['AsetID'] || r['RowID'] || '').trim();
    var statusRaw = String(r['StatusAset'] || 'AKTIF').trim().toUpperCase();
    var statusLbl = _rcLbl('STATUS_ASET', statusRaw);
    var kondisiRaw = String(r['Kondisi'] || 'BAIK').trim().toUpperCase();
    var kondisiLbl = _rcLbl('KONDISI', kondisiRaw);
    var kondisiTone = kondisiRaw === 'RUSAK_BERAT' ? 'crit' : (kondisiRaw === 'RUSAK_RINGAN' ? 'warn' : 'ok');
    var kondisiRank = kondisiRaw === 'RUSAK_BERAT' ? 2 : (kondisiRaw === 'RUSAK_RINGAN' ? 1 : 0);

    var perolehan = _rcNum(r['NilaiPerolehan']);
    var buku = _rcNum(r['NilaiBuku']);
    var lokasiLbl = resolveLokasi(r['LokasiID']);
    if (typeof utils_normPangkalanLabel === 'function') lokasiLbl = utils_normPangkalanLabel(lokasiLbl) || lokasiLbl;
    var katLbl = resolveKategori(r['KodeKategori']);
    var kId = String(r['KapalID'] || '').trim();
    var kapalCell = kId ? _rcKapalCell(kapalMap, kId) : null;
    var verifYmd = _rcYmd(r['TanggalVerifikasi']);
    var perolehanYmd = _rcYmd(r['TanggalPerolehan']);

    if (statusRaw !== 'DIHAPUS') {
      totalUnit++;
      totalPerolehan += perolehan;
      totalBuku += buku;
      if (kondisiRaw === 'RUSAK_BERAT') {
        rusakBeratCount++;
        rusakBeratBuku += buku;
        if (statusRaw === 'AKTIF') {
          rusakBeratAktif++;
          rusakBeratAktifBuku += buku;
        }
      }
      if (statusRaw === 'DALAM_PENGHAPUSAN') dalamHapusCount++;
      var daysSinceVerif = verifYmd ? _rcDaysUntil(ctx.today, _rcDate(verifYmd)) : 99999;
      if (!verifYmd || daysSinceVerif > RC_THRESHOLD.VERIFIKASI_HARI) belumVerifCount++;

      if (!byLokasi[lokasiLbl]) byLokasi[lokasiLbl] = { total: 0, baik: 0, ringan: 0, berat: 0 };
      byLokasi[lokasiLbl].total++;
      if (kondisiRaw === 'RUSAK_BERAT') byLokasi[lokasiLbl].berat++;
      else if (kondisiRaw === 'RUSAK_RINGAN') byLokasi[lokasiLbl].ringan++;
      else byLokasi[lokasiLbl].baik++;
    }

    var kode = String(r['KodeBarang'] || '').trim() + (r['NUP'] !== undefined && r['NUP'] !== '' ? (' / ' + r['NUP']) : '');
    var nama = String(r['NamaBarang'] || r['NamaAset'] || '\u2014').trim();
    var merek = String(r['MerekTipe'] || '').trim() || '\u2014';
    var ruang = String(r['LokasiDetailRuangan'] || '').trim() || '\u2014';
    var ket = _rcCleanInlineTokens(String(r['Keterangan'] || '').trim() || '\u2014');
    var noDok = String(r['NoDokumenSumber'] || '').trim() || '\u2014';

    asetOut.push({
      _id: asetId || kode,
      _melekatKapal: kId ? 'Ya' : 'Tidak',
      kategori: katLbl,
      kondisiRank: kondisiRank,
      kondisiText: kondisiLbl,
      kode: kode || '\u2014',
      nama: nama,
      merek: merek,
      lokasi: lokasiLbl,
      kapal: kapalCell,
      kondisi: _rcBadge(kondisiLbl, kondisiTone),
      perolehan: perolehan,
      buku: buku,
      verifikasi: verifYmd,
      status: statusLbl,
      _detail: [
        ['Kode Barang / NUP', kode || '\u2014'],
        ['Nama Barang', nama],
        ['Merek / Tipe', merek],
        ['Kategori BMN', katLbl],
        ['Lokasi UPT', lokasiLbl],
        ['Detail Ruangan / Posisi', ruang],
        ['Kapal Penempatan', kapalCell ? kapalCell.nama : '\u2014'],
        ['Kondisi Fisik', kondisiLbl],
        ['Status Aset', statusLbl],
        ['Tanggal Perolehan', _rcFmtDateLabel(perolehanYmd)],
        ['Nilai Perolehan', _rcFmtRp(perolehan)],
        ['Nilai Buku', _rcFmtRp(buku)],
        ['Verifikasi Terakhir', _rcFmtDateLabel(verifYmd)],
        ['Nomor Dokumen Sumber', noDok],
        ['Keterangan', ket]
      ]
    });

    var nopol = String(r['NoPolisi'] || '').trim();
    if (nopol && statusRaw !== 'DIHAPUS') {
      var pjkYmd = _rcYmd(r['TglPajakTahunan']);
      var stnkYmd = _rcYmd(r['TglStnkLimaTahunan']);
      var sisaPajak = pjkYmd ? _rcDaysUntil(pjkYmd, ctx.today) : 999;
      var sisaStnk = stnkYmd ? _rcDaysUntil(stnkYmd, ctx.today) : 999;
      var kBadge;
      if (sisaPajak < 0) {
        pajakLewat++;
        kBadge = _rcBadge('Lewat jatuh tempo', 'crit');
      } else if (sisaPajak <= RC_THRESHOLD.PAJAK_HARI) {
        pajakSegera++;
        kBadge = _rcBadge('Segera jatuh tempo', 'warn');
      } else {
        kBadge = _rcBadge('Aman', 'ok');
      }
      kendOut.push({
        _id: nopol,
        nopol: nopol,
        nama: nama + (merek !== '\u2014' ? (' \u00B7 ' + merek) : ''),
        pajak: pjkYmd,
        sisaPajak: pjkYmd ? sisaPajak : null,
        stnk: stnkYmd,
        sisaStnk: stnkYmd ? sisaStnk : null,
        status: kBadge,
        _detail: [
          ['Nomor Polisi', nopol],
          ['Kendaraan', nama + (merek !== '\u2014' ? (' (' + merek + ')') : '')],
          ['Lokasi UPT', lokasiLbl],
          ['Jatuh Tempo Pajak Tahunan', _rcFmtDateLabel(pjkYmd)],
          ['Jatuh Tempo STNK 5 Tahunan', _rcFmtDateLabel(stnkYmd)],
          ['Status Pajak', kBadge.text]
        ]
      });
    }
  });

  // Berkas penghapusan
  var tahapHpsOrder = ['DRAFT_USULAN', 'SURAT_USULAN', 'PERSETUJUAN_KEMENKEU', 'SK_PENGHAPUSAN', 'BAST_SELESAI', 'DITOLAK'];
  var tahapHpsCounts = { DRAFT_USULAN: 0, SURAT_USULAN: 0, PERSETUJUAN_KEMENKEU: 0, SK_PENGHAPUSAN: 0, BAST_SELESAI: 0, DITOLAK: 0 };
  var hpsOut = (hpsRes.rows || []).map(function (h) {
    var tRaw = String(h['Tahap'] || 'DRAFT_USULAN').trim().toUpperCase();
    if (tahapHpsCounts[tRaw] !== undefined) tahapHpsCounts[tRaw]++;
    var tLbl = _rcLbl('TAHAP_HAPUS', tRaw);
    var alasanLbl = _rcLbl('ALASAN_HAPUS', h['AlasanPenghapusan']);
    var bid = String(h['PenghapusanID'] || h['RowID'] || '\u2014');
    var evUrl = String(h['EvidenceSK'] || h['EvidenceSuratPersetujuan'] || h['EvidenceSuratUsulan'] || '').trim();
    return {
      _id: bid,
      berkas: bid,
      alasan: alasanLbl,
      tahap: tLbl,
      unit: _rcNum(h['TotalUnit']),
      perolehan: _rcNum(h['TotalNilaiPerolehan']),
      buku: _rcNum(h['TotalNilaiBuku']),
      surat: String(h['NomorSuratUsulan'] || '').trim() || '\u2014',
      sk: String(h['NomorSK'] || '').trim() || '\u2014',
      _evidenceUrl: evUrl,
      _detail: [
        ['Nomor Berkas', bid],
        ['Alasan Penghapusan', alasanLbl],
        ['Keterangan Alasan', _rcCleanInlineTokens(String(h['KeteranganAlasan'] || '').trim() || '\u2014')],
        ['Tahap Berkas', tLbl],
        ['Total Unit', String(_rcNum(h['TotalUnit'])) + ' unit'],
        ['Total Nilai Perolehan', _rcFmtRp(h['TotalNilaiPerolehan'])],
        ['Total Nilai Buku', _rcFmtRp(h['TotalNilaiBuku'])],
        ['Surat Usulan', (String(h['NomorSuratUsulan'] || '').trim() || '\u2014') + (h['TanggalSuratUsulan'] ? (' (' + _rcFmtDateLabel(h['TanggalSuratUsulan']) + ')') : '')],
        ['Persetujuan Kemenkeu', (String(h['NomorSuratPersetujuan'] || '').trim() || '\u2014') + (h['InstansiKemenkeu'] ? (' \u00B7 ' + h['InstansiKemenkeu']) : '')],
        ['SK Penghapusan', (String(h['NomorSK'] || '').trim() || '\u2014') + (h['TanggalSK'] ? (' (' + _rcFmtDateLabel(h['TanggalSK']) + ')') : '')]
      ]
    };
  });

  var susutPct = totalPerolehan > 0 ? _rcRound((1 - totalBuku / totalPerolehan) * 100, 1) : 0;
  var findings = [];
  if (pajakLewat > 0) findings.push({ tone: 'crit', text: pajakLewat + ' kendaraan dinas melewati jatuh tempo pajak' });
  if (pajakSegera > 0) findings.push({ tone: 'warn', text: pajakSegera + ' kendaraan jatuh tempo pajak dalam 30 hari' });
  if (rusakBeratAktif > 0) {
    findings.push({
      tone: 'warn',
      text: rusakBeratAktif + ' aset rusak berat belum diusulkan penghapusan (nilai buku Rp ' + _dashCompact(rusakBeratAktifBuku) + ')'
    });
  }
  if (belumVerifCount > 0) findings.push({ tone: 'warn', text: belumVerifCount + ' aset belum diverifikasi fisik lebih dari 12 bulan' });

  var topLok = Object.keys(byLokasi).sort(function (a, b) { return byLokasi[b].total - byLokasi[a].total; }).slice(0, 10);
  var asetLim = _rcLimitRows(asetOut, function (a, b) { return (b.kondisiRank - a.kondisiRank) || (b.buku - a.buku); });
  var hpsLim = _rcLimitRows(hpsOut, function (a, b) { return b.berkas.localeCompare(a.berkas); });
  var kendLim = _rcLimitRows(kendOut, function (a, b) { return (a.sisaPajak === null ? 9999 : a.sisaPajak) - (b.sisaPajak === null ? 9999 : b.sisaPajak); });

  return {
    title: 'Rincian Aset BMN',
    source: { label: 'SIKAP', tone: 'sikap', connected: true, note: '' },
    summary: [
      { label: 'Total Unit BMN', value: totalUnit, fmt: 'num', sub: dalamHapusCount + ' dalam penghapusan', tone: 'sikap' },
      { label: 'Nilai Perolehan', value: totalPerolehan, fmt: 'rp', sub: 'Aset aktif tercatat', tone: 'info' },
      { label: 'Nilai Buku', value: totalBuku, fmt: 'rp', sub: 'Penyusutan ' + _dashFmtDecId(susutPct, 1) + '%', tone: 'sikap' },
      { label: 'Rusak Berat', value: rusakBeratCount, fmt: 'num', sub: 'Nilai buku Rp ' + _dashCompact(rusakBeratBuku), tone: rusakBeratCount > 0 ? 'warn' : 'ok' },
      { label: 'Dalam Penghapusan', value: dalamHapusCount, fmt: 'num', sub: hpsOut.length + ' berkas usulan aktif', tone: 'info' }
    ],
    findings: _rcSortFindings(findings),
    charts: [
      {
        id: 'bmn-lok',
        title: 'Kondisi Aset per Lokasi (10 Terbanyak)',
        type: 'stack',
        fmt: 'num',
        labels: topLok.map(function (l) {
          var norm = (typeof utils_normPangkalanLabel === 'function') ? utils_normPangkalanLabel(l) : String(l || '');
          return norm.replace(/^Pangkalan PSDKP /i, '');
        }),
        datasets: [
          { label: 'Baik', data: topLok.map(function (l) { return byLokasi[l].baik; }), tone: 'ok' },
          { label: 'Rusak Ringan', data: topLok.map(function (l) { return byLokasi[l].ringan; }), tone: 'warn' },
          { label: 'Rusak Berat', data: topLok.map(function (l) { return byLokasi[l].berat; }), tone: 'crit' }
        ]
      },
      {
        id: 'bmn-hps',
        title: 'Berkas Penghapusan per Tahap',
        type: 'bar',
        fmt: 'num',
        labels: tahapHpsOrder.map(function (t) { return _rcLbl('TAHAP_HAPUS', t); }),
        datasets: [{
          label: 'Berkas',
          data: tahapHpsOrder.map(function (t) { return tahapHpsCounts[t] || 0; }),
          tone: 'primary'
        }]
      }
    ],
    sections: [
      {
        id: 'aset',
        title: 'Inventaris Fisik Aset BMN',
        desc: 'Daftar unit BMN aktif dan usulan penghapusan beserta lokasi dan kondisi terkini',
        columns: [
          { key: 'kode', label: 'Kode / NUP', type: 'text', align: 'left' },
          { key: 'nama', label: 'Nama Barang', type: 'text', align: 'left' },
          { key: 'merek', label: 'Merek / Tipe', type: 'text', align: 'left' },
          { key: 'lokasi', label: 'Lokasi', type: 'text', align: 'left' },
          { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
          { key: 'kondisi', label: 'Kondisi', type: 'badge', align: 'center' },
          { key: 'perolehan', label: 'Perolehan', type: 'rp', align: 'right' },
          { key: 'buku', label: 'Nilai Buku', type: 'rp', align: 'right' },
          { key: 'verifikasi', label: 'Verifikasi', type: 'date', align: 'left' },
          { key: 'status', label: 'Status', type: 'text', align: 'left' }
        ],
        rows: asetLim.rows,
        filters: [
          { key: 'kondisiText', label: 'Kondisi', options: _rcFilterOpts(asetLim.rows.map(function (r) { return r.kondisiText; })) },
          { key: 'status', label: 'Status', options: _rcFilterOpts(asetLim.rows.map(function (r) { return r.status; })) },
          { key: 'lokasi', label: 'Lokasi', options: _rcFilterOpts(asetLim.rows.map(function (r) { return r.lokasi; })) },
          { key: 'kategori', label: 'Kategori', options: _rcFilterOpts(asetLim.rows.map(function (r) { return r.kategori; })) },
          { key: '_melekatKapal', label: 'Melekat di Kapal', options: [{ value: 'Ya', label: 'Ya' }, { value: 'Tidak', label: 'Tidak' }] }
        ],
        defaultSort: { key: 'kondisiRank', dir: 'desc' },
        searchKeys: ['nama', 'kode', 'merek', 'lokasi'],
        exportName: 'rincian-bmn-aset',
        truncated: asetLim.truncated,
        totalRows: asetLim.totalRows
      },
      {
        id: 'penghapusan',
        title: 'Berkas Usulan Penghapusan',
        desc: 'Progres persetujuan penghapusan BMN menuju Kemenkeu / KPKNL',
        columns: [
          { key: 'berkas', label: 'No. Berkas', type: 'text', align: 'left' },
          { key: 'alasan', label: 'Alasan', type: 'text', align: 'left' },
          { key: 'tahap', label: 'Tahap', type: 'text', align: 'left' },
          { key: 'unit', label: 'Unit', type: 'num', align: 'right' },
          { key: 'perolehan', label: 'Perolehan', type: 'rp', align: 'right' },
          { key: 'buku', label: 'Nilai Buku', type: 'rp', align: 'right' },
          { key: 'surat', label: 'Surat Usulan', type: 'text', align: 'left' },
          { key: 'sk', label: 'Nomor SK', type: 'text', align: 'left' }
        ],
        rows: hpsLim.rows,
        filters: [{ key: 'tahap', label: 'Tahap', options: _rcFilterOpts(hpsLim.rows.map(function (r) { return r.tahap; })) }],
        defaultSort: { key: 'berkas', dir: 'desc' },
        searchKeys: ['berkas', 'surat', 'sk', 'alasan'],
        exportName: 'rincian-bmn-penghapusan',
        truncated: hpsLim.truncated,
        totalRows: hpsLim.totalRows
      },
      {
        id: 'kendaraan',
        title: 'Kendaraan Dinas & Jatuh Tempo Pajak',
        desc: 'Pemantauan pajak tahunan dan STNK 5 tahunan aset kendaraan dinas',
        columns: [
          { key: 'nopol', label: 'No. Polisi', type: 'text', align: 'left' },
          { key: 'nama', label: 'Kendaraan', type: 'text', align: 'left' },
          { key: 'pajak', label: 'Pajak Tahunan', type: 'date', align: 'left' },
          { key: 'sisaPajak', label: 'Sisa Pajak', type: 'days', align: 'right' },
          { key: 'stnk', label: 'STNK 5 Tahunan', type: 'date', align: 'left' },
          { key: 'sisaStnk', label: 'Sisa STNK', type: 'days', align: 'right' },
          { key: 'status', label: 'Status', type: 'badge', align: 'center' }
        ],
        rows: kendLim.rows,
        filters: [],
        defaultSort: { key: 'sisaPajak', dir: 'asc' },
        searchKeys: ['nopol', 'nama'],
        exportName: 'rincian-bmn-kendaraan',
        truncated: kendLim.truncated,
        totalRows: kendLim.totalRows
      }
    ],
    matrix: null
  };
}

// ===========================================================================
// 4. DOMAIN AWAK KAPAL (Nakhoda + Master_Pegawai_POA SIKAP)
// ===========================================================================

function _rcAwak(ctx) {
  var nakhodaKeys = [PROP_KEY.NAKHODA_SS_ID, PROP_KEY.AWAK_SS_ID];
  var aknRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.PENGAWAKAN_AKN, true);
  if (!aknRes.connected && !aknRes.ssId) {
    return _rcDisconnected('Nakhoda', 'nakhoda', 'Rincian Awak Kapal');
  }

  var awakRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.MASTER_AWAK, false);
  var srtRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.PELATIHAN_AWAK, true);
  var kegRes = _rcReadSatCached(nakhodaKeys, SHEET_NAKHODA.PENGAWAKAN_KEGIATAN, true);
  var sikapKeys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var pegMasterRes = _rcReadSatCached(sikapKeys, SHEET_SIKAP.PEGAWAI_MASTER, false);
  var kapalMap = _rcKapalMap();

  var resolvePangkalan = _rcReadLookupMap(nakhodaKeys, 'Master_Lokasi_UPT', 'LokasiID', 'NamaLokasi', /^UPT-/i);

  // Peta awak & tabel direktori (ZERO NIP/NIK/Ukuran)
  var awakMap = {};
  var dirOut = [];
  var rumpunStack = {
    PNS: { dek: 0, mesin: 0, penunjang: 0 },
    P3K: { dek: 0, mesin: 0, penunjang: 0 },
    P3K_PARUH_WAKTU: { dek: 0, mesin: 0, penunjang: 0 },
    PJLP: { dek: 0, mesin: 0, penunjang: 0 }
  };
  var kontrakOut = [];

  (awakRes.rows || []).forEach(function (a) {
    var pegId = String(a['PegawaiID'] || '').trim();
    var nama = String(a['Nama'] || '').trim() || '\u2014';
    var jab = _rcHuman(a['KelompokJabatan'] || a['Jabatan'] || '');
    var kls = _rcHuman(a['KelasKapal'] || '');
    var rmpRaw = String(a['Rumpun'] || '').trim().toUpperCase();
    var rmpLbl = _rcLbl('RUMPUN', rmpRaw);
    var katNorm = (typeof _aggNormAknKategori === 'function') ? _aggNormAknKategori(a['KategoriKepegawaian']) : String(a['KategoriKepegawaian'] || '').toUpperCase();
    var katLbl = _rcLbl('KATEGORI_PEG', katNorm);
    var penLbl = _rcLbl('PENEMPATAN', a['StatusPenempatan']);
    var stRaw = String(a['StatusAktif'] || 'AKTIF').trim().toUpperCase();
    var stLbl = _rcLbl('STATUS_AKTIF', stRaw);
    var kId = String(a['KapalID'] || '').trim();
    var kapalCell = kId ? _rcKapalCell(kapalMap, kId) : null;
    var pangkalanLbl = resolvePangkalan(a['PangkalanID']);
    var mulaiYmd = _rcYmd(a['TanggalMulaiKerja']);
    var akhirYmd = _rcYmd(a['TanggalSelesaiKontrak']);
    var skNomor = String(a['NomorSKPenempatan'] || '').trim() || '\u2014';

    if (pegId) {
      awakMap[pegId] = { nama: nama, jabatan: jab, kapal: kapalCell, kategori: katLbl };
    }

    if (stRaw === 'AKTIF' && rumpunStack[katNorm]) {
      if (rmpRaw === 'DEK') rumpunStack[katNorm].dek++;
      else if (rmpRaw === 'MESIN') rumpunStack[katNorm].mesin++;
      else rumpunStack[katNorm].penunjang++;
    }

    dirOut.push({
      _id: pegId || nama,
      nama: nama,
      jabatan: jab,
      kelas: kls,
      rumpun: rmpLbl,
      kategori: katLbl,
      penempatan: penLbl,
      kapal: kapalCell,
      status: stLbl,
      _detail: [
        ['Nama Lengkap', nama],
        ['Kelompok Jabatan', jab],
        ['Kelas Kapal', kls],
        ['Rumpun', rmpLbl],
        ['Kategori Kepegawaian', katLbl],
        ['Status Penempatan', penLbl],
        ['Pangkalan', pangkalanLbl],
        ['Kapal Penugasan', kapalCell ? kapalCell.nama : '\u2014'],
        ['Mulai Kerja', _rcFmtDateLabel(mulaiYmd)],
        ['Akhir Kontrak', _rcFmtDateLabel(akhirYmd)],
        ['Nomor SK Penempatan', skNomor],
        ['Status', stLbl]
      ]
    });

    if (stRaw === 'AKTIF' && (katNorm === 'P3K_PARUH_WAKTU' || katNorm === 'PJLP') && akhirYmd) {
      var sisaK = _rcDaysUntil(akhirYmd, ctx.today);
      if (sisaK !== null && sisaK <= RC_THRESHOLD.KONTRAK_HARI) {
        var kBadge = sisaK < 0 ? _rcBadge('Kedaluwarsa', 'crit') : _rcBadge('Segera berakhir', 'warn');
        kontrakOut.push({
          _id: (pegId || nama) + '_k',
          nama: nama,
          kategori: katLbl,
          jabatan: jab,
          kapal: kapalCell,
          berakhir: akhirYmd,
          sisa: sisaK,
          status: kBadge,
          _detail: [
            ['Nama', nama],
            ['Kategori', katLbl],
            ['Jabatan', jab],
            ['Kapal Penugasan', kapalCell ? kapalCell.nama : '\u2014'],
            ['Tanggal Berakhir Kontrak', _rcFmtDateLabel(akhirYmd)],
            ['Nomor SK Penempatan', skNomor]
          ]
        });
      }
    }
  });

  // Tren AKN per periode (carry-forward per scope+kategori)
  var endMs = ctx.range.endDate.getTime();
  var periodMap = {};
  (aknRes.rows || []).forEach(function (r) {
    var ts = _rcDate(r['Timestamp']);
    if (ts && ts.getTime() > endMs) return;
    var pStr = String(r['Periode'] || '').trim();
    if (!pStr) return;
    var scopeRaw = String(r['Scope'] || '').trim().toUpperCase();
    var scope = (scopeRaw === 'KESELURUHAN' || scopeRaw === 'AKN_KESELURUHAN') ? 'AKN_KESELURUHAN'
      : ((scopeRaw === 'POA' || scopeRaw === 'AKN_POA') ? 'AKN_POA' : scopeRaw);
    var kat = (typeof _aggNormAknKategori === 'function') ? _aggNormAknKategori(r['Kategori']) : String(r['Kategori'] || '').toUpperCase();
    if (!scope || !kat) return;
    if (!periodMap[pStr]) periodMap[pStr] = { pStr: pStr, tsMax: 0, entries: {} };
    var tMs = ts ? ts.getTime() : 0;
    if (tMs > periodMap[pStr].tsMax) periodMap[pStr].tsMax = tMs;
    var key = scope + '|' + kat;
    if (!periodMap[pStr].entries[key] || tMs >= periodMap[pStr].entries[key].ts) {
      periodMap[pStr].entries[key] = { ts: tMs, val: _rcNum(r['Jumlah']) };
    }
  });

  var sortedPeriodes = Object.keys(periodMap).sort();
  var carry = {};
  var trenSeries = [];
  sortedPeriodes.forEach(function (pStr) {
    var ents = periodMap[pStr].entries;
    Object.keys(ents).forEach(function (k) { carry[k] = ents[k].val; });
    var totKes = 0, totPoa = 0;
    AKN_KATEGORI_LIST.forEach(function (kat) {
      totKes += carry['AKN_KESELURUHAN|' + kat] || 0;
      totPoa += carry['AKN_POA|' + kat] || 0;
    });
    trenSeries.push({ label: _rcPeriodeShort(pStr), kes: totKes, poa: totPoa });
  });
  var trenLast12 = trenSeries.slice(-12);
  var latestAkn = trenSeries.length ? trenSeries[trenSeries.length - 1] : { kes: 0, poa: 0 };

  // Sertifikat <= 90 hari / kedaluwarsa
  var srtOut = [];
  var srtExpired = 0, srtWarn = 0;
  (srtRes.rows || []).forEach(function (s, idx) {
    var expYmd = _rcYmd(s['BerlakuSampai']);
    if (!expYmd) return;
    var sisa = _rcDaysUntil(expYmd, ctx.today);
    if (sisa === null || sisa > RC_THRESHOLD.SERTIFIKAT_HARI) return;
    var isExp = sisa < 0;
    if (isExp) srtExpired++;
    else srtWarn++;

    var peg = awakMap[String(s['PegawaiID'] || '').trim()] || { nama: '\u2014', jabatan: '\u2014', kapal: null };
    var namaSert = _rcCleanInlineTokens(String(s['NamaPelatihan'] || '\u2014'));
    var badge = isExp ? _rcBadge('Kedaluwarsa', 'crit') : _rcBadge('Segera habis', 'warn');

    srtOut.push({
      _id: String(s['RowID'] || ('SRT-' + idx)),
      nama: peg.nama,
      jabatan: peg.jabatan,
      kapal: peg.kapal,
      sertifikat: namaSert,
      berlaku: expYmd,
      sisa: sisa,
      status: badge,
      _detail: [
        ['Nama Awak', peg.nama],
        ['Jabatan', peg.jabatan],
        ['Kapal Penugasan', peg.kapal ? peg.kapal.nama : '\u2014'],
        ['Nama Sertifikat', namaSert],
        ['Nomor Sertifikat', String(s['NomorSertifikat'] || '').trim() || '\u2014'],
        ['Lembaga Penerbit', String(s['PenerbitLembaga'] || '').trim() || '\u2014'],
        ['Tanggal Terbit', _rcFmtDateLabel(s['TanggalTerbit'])],
        ['Berlaku Sampai', _rcFmtDateLabel(expYmd)],
        ['Status Sertifikat', badge.text]
      ]
    });
  });

  // Kekurangan Sijil per kapal
  var manning = _rcSafeManningMetrics(kapalMap, ctx.todayStr);
  var kurangOut = [];
  var laikCount = 0, evalCount = 0;
  Object.keys(manning.byKapal).forEach(function (kId) {
    var m = manning.byKapal[kId];
    evalCount++;
    if (m.laik) {
      laikCount++;
      return;
    }
    var kurangTxt = m.deficits.map(function (d) { return d.pos + ' kurang ' + d.kurang; }).join(' \u00B7 ');
    kurangOut.push({
      _id: kId,
      kapal: m.kapal,
      kelas: m.kelas,
      kurang: kurangTxt,
      aktif: m.aktif,
      minimum: m.minimum,
      status: _rcBadge('Kurang awak', 'crit'),
      _detail: [
        ['Kapal', m.kapal ? m.kapal.nama : kId],
        ['Kelas', m.kelas],
        ['Awak Aktif / Minimum', m.aktif + ' / ' + m.minimum + ' orang'],
        ['Kekurangan Posisi', kurangTxt]
      ].concat(m.detailPos)
    });
  });

  // Disparitas TU (hanya jika SIKAP terhubung)
  var dispOut = [];
  var sikapConnected = !!(pegMasterRes.connected || pegMasterRes.ssId);
  if (sikapConnected) {
    (pegMasterRes.rows || []).forEach(function (pm, idx) {
      if (String(pm['StatusKelengkapanTU'] || '').toUpperCase() !== 'DISPARITAS_NAKHODA') return;
      var nm = String(pm['Nama'] || '\u2014').trim();
      var jb = _rcHuman(pm['KelompokJabatan'] || '');
      var ct = _rcCleanInlineTokens(String(pm['CatatanDisparitas'] || '\u2014').trim());
      dispOut.push({
        _id: String(pm['PegawaiID'] || ('DISP-' + idx)),
        nama: nm,
        jabatan: jb,
        catatan: ct,
        _detail: [
          ['Nama Personel', nm],
          ['Kelompok Jabatan', jb],
          ['Unit Kerja', String(pm['UnitKerja'] || '\u2014')],
          ['Catatan Disparitas', ct]
        ]
      });
    });
  }

  // Kegiatan pembinaan
  var kegOut = [];
  var startMs = ctx.range.startDate.getTime();
  (kegRes.rows || []).forEach(function (r, idx) {
    var dStart = _rcDate(r['TanggalMulai'] || r['Timestamp']);
    if (!dStart || dStart.getTime() < startMs || dStart.getTime() > endMs) return;
    var mulaiYmd = _rcYmd(r['TanggalMulai']);
    var selYmd = _rcYmd(r['TanggalSelesai']);
    var jdl = String(r['JudulKegiatan'] || '\u2014').trim();
    var jns = _rcLbl('JENIS_KEG_AWAK', r['JenisKegiatan']);
    var wil = String(r['Wilayah'] || '\u2014').trim();
    var psp = _rcNum(r['JumlahPeserta']);
    kegOut.push({
      _id: String(r['RowID'] || ('KGA-' + idx)),
      judul: jdl,
      jenis: jns,
      mulai: mulaiYmd,
      selesai: selYmd,
      wilayah: wil,
      peserta: psp,
      _evidenceUrl: String(r['EvidenceUrl'] || '').trim(),
      _detail: [
        ['Judul Kegiatan', jdl],
        ['Jenis', jns],
        ['Tanggal', _rcFmtDateLabel(mulaiYmd) + (selYmd && selYmd !== mulaiYmd ? (' \u2013 ' + _rcFmtDateLabel(selYmd)) : '')],
        ['Wilayah', wil],
        ['Jumlah Peserta', psp + ' orang'],
        ['Deskripsi', _rcCleanInlineTokens(String(r['Deskripsi'] || '\u2014'))]
      ]
    });
  });

  var findings = [];
  if (srtExpired > 0) findings.push({ tone: 'crit', text: srtExpired + ' sertifikat awak sudah kedaluwarsa' });
  if (kurangOut.length > 0) findings.push({ tone: 'crit', text: kurangOut.length + ' kapal kurang awak dari standar minimum' });
  if (srtWarn > 0) findings.push({ tone: 'warn', text: srtWarn + ' sertifikat habis dalam 90 hari' });
  if (kontrakOut.length > 0) findings.push({ tone: 'warn', text: kontrakOut.length + ' kontrak awak berakhir dalam 90 hari' });
  if (dispOut.length > 0) findings.push({ tone: 'warn', text: dispOut.length + ' data personel berbeda antara Nakhoda dan TU' });

  var dirLim = _rcLimitRows(dirOut, function (a, b) { return a.nama.localeCompare(b.nama); });
  var srtLim = _rcLimitRows(srtOut, function (a, b) { return a.sisa - b.sisa; });
  var krgLim = _rcLimitRows(kurangOut, function (a, b) { return (a.aktif - a.minimum) - (b.aktif - b.minimum); });
  var ktrLim = _rcLimitRows(kontrakOut, function (a, b) { return a.sisa - b.sisa; });
  var kegLim = _rcLimitRows(kegOut, function (a, b) { return b.mulai.localeCompare(a.mulai); });

  var sections = [
    {
      id: 'direktori',
      title: 'Direktori Awak Kapal',
      desc: 'Daftar personel awak kapal aktif maupun nonaktif di lingkungan armada PSDKP',
      columns: [
        { key: 'nama', label: 'Nama', type: 'text', align: 'left' },
        { key: 'jabatan', label: 'Jabatan', type: 'text', align: 'left' },
        { key: 'kelas', label: 'Kelas', type: 'text', align: 'left' },
        { key: 'rumpun', label: 'Rumpun', type: 'text', align: 'left' },
        { key: 'kategori', label: 'Kategori', type: 'text', align: 'left' },
        { key: 'penempatan', label: 'Penempatan', type: 'text', align: 'left' },
        { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
        { key: 'status', label: 'Status', type: 'text', align: 'left' }
      ],
      rows: dirLim.rows,
      filters: [
        { key: 'kategori', label: 'Kategori', options: _rcFilterOpts(dirLim.rows.map(function (r) { return r.kategori; })) },
        { key: 'rumpun', label: 'Rumpun', options: _rcFilterOpts(dirLim.rows.map(function (r) { return r.rumpun; })) },
        { key: 'penempatan', label: 'Penempatan', options: _rcFilterOpts(dirLim.rows.map(function (r) { return r.penempatan; })) },
        { key: 'status', label: 'Status', options: _rcFilterOpts(dirLim.rows.map(function (r) { return r.status; })) },
        { key: 'jabatan', label: 'Kelompok Jabatan', options: _rcFilterOpts(dirLim.rows.map(function (r) { return r.jabatan; })) }
      ],
      defaultSort: { key: 'nama', dir: 'asc' },
      searchKeys: ['nama', 'jabatan'],
      exportName: 'rincian-awak-direktori',
      truncated: dirLim.truncated,
      totalRows: dirLim.totalRows
    },
    {
      id: 'sertifikat',
      title: 'Sertifikat Perlu Tindakan',
      desc: 'Sertifikat awak yang telah kedaluwarsa atau habis masa berlakunya dalam 90 hari ke depan',
      columns: [
        { key: 'nama', label: 'Nama', type: 'text', align: 'left' },
        { key: 'jabatan', label: 'Jabatan', type: 'text', align: 'left' },
        { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
        { key: 'sertifikat', label: 'Sertifikat', type: 'text', align: 'left' },
        { key: 'berlaku', label: 'Berlaku Sampai', type: 'date', align: 'left' },
        { key: 'sisa', label: 'Sisa Hari', type: 'days', align: 'right' },
        { key: 'status', label: 'Status', type: 'badge', align: 'center' }
      ],
      rows: srtLim.rows,
      filters: [
        { key: 'status', label: 'Status', options: _rcFilterOpts(srtLim.rows.map(function (r) { return r.status.text; })) },
        { key: 'kapal', label: 'Kapal', options: _rcFilterOpts(srtLim.rows.map(function (r) { return r.kapal ? r.kapal.nama : ''; })) }
      ],
      defaultSort: { key: 'sisa', dir: 'asc' },
      searchKeys: ['nama', 'sertifikat', 'jabatan'],
      exportName: 'rincian-awak-sertifikat',
      truncated: srtLim.truncated,
      totalRows: srtLim.totalRows
    },
    {
      id: 'kekurangan',
      title: 'Kekurangan Awak per Kapal',
      desc: 'Perbandingan formasi awak aktif terhadap standar minimum pengawakan tiap kapal',
      columns: [
        { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
        { key: 'kelas', label: 'Kelas', type: 'text', align: 'left' },
        { key: 'kurang', label: 'Posisi Kurang', type: 'text', align: 'left' },
        { key: 'aktif', label: 'Aktif', type: 'num', align: 'right' },
        { key: 'minimum', label: 'Minimum', type: 'num', align: 'right' },
        { key: 'status', label: 'Status', type: 'badge', align: 'center' }
      ],
      rows: krgLim.rows,
      filters: [],
      defaultSort: { key: 'aktif', dir: 'asc' },
      searchKeys: ['kurang', 'kelas'],
      exportName: 'rincian-awak-kekurangan',
      truncated: krgLim.truncated,
      totalRows: krgLim.totalRows
    },
    {
      id: 'kontrak',
      title: 'Kontrak Berakhir dalam 90 Hari',
      desc: 'Masa kontrak PPPK Paruh Waktu dan PJLP yang memerlukan perpanjangan',
      columns: [
        { key: 'nama', label: 'Nama', type: 'text', align: 'left' },
        { key: 'kategori', label: 'Kategori', type: 'text', align: 'left' },
        { key: 'jabatan', label: 'Jabatan', type: 'text', align: 'left' },
        { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
        { key: 'berakhir', label: 'Berakhir', type: 'date', align: 'left' },
        { key: 'sisa', label: 'Sisa Hari', type: 'days', align: 'right' },
        { key: 'status', label: 'Status', type: 'badge', align: 'center' }
      ],
      rows: ktrLim.rows,
      filters: [],
      defaultSort: { key: 'sisa', dir: 'asc' },
      searchKeys: ['nama', 'jabatan', 'kategori'],
      exportName: 'rincian-awak-kontrak',
      truncated: ktrLim.truncated,
      totalRows: ktrLim.totalRows
    }
  ];

  if (sikapConnected) {
    sections.push({
      id: 'disparitas',
      title: 'Disparitas Data dengan Tata Usaha',
      desc: 'Personel kiriman Nakhoda yang memerlukan penyesuaian atribut oleh Tata Usaha',
      columns: [
        { key: 'nama', label: 'Nama', type: 'text', align: 'left' },
        { key: 'jabatan', label: 'Kelompok Jabatan', type: 'text', align: 'left' },
        { key: 'catatan', label: 'Catatan Disparitas', type: 'text', align: 'left' }
      ],
      rows: dispOut,
      filters: [],
      defaultSort: { key: 'nama', dir: 'asc' },
      searchKeys: ['nama', 'jabatan', 'catatan'],
      exportName: 'rincian-awak-disparitas',
      truncated: false,
      totalRows: dispOut.length
    });
  }

  sections.push({
    id: 'pembinaan',
    title: 'Kegiatan Pembinaan Awak',
    desc: 'Agenda pelatihan, penyegaran taktis, dan pembinaan pada periode terpilih',
    columns: [
      { key: 'judul', label: 'Judul Kegiatan', type: 'text', align: 'left' },
      { key: 'jenis', label: 'Jenis', type: 'text', align: 'left' },
      { key: 'mulai', label: 'Mulai', type: 'date', align: 'left' },
      { key: 'selesai', label: 'Selesai', type: 'date', align: 'left' },
      { key: 'wilayah', label: 'Wilayah', type: 'text', align: 'left' },
      { key: 'peserta', label: 'Peserta', type: 'num', align: 'right' }
    ],
    rows: kegLim.rows,
    filters: [],
    defaultSort: { key: 'mulai', dir: 'desc' },
    searchKeys: ['judul', 'jenis', 'wilayah'],
    exportName: 'rincian-awak-pembinaan',
    truncated: kegLim.truncated,
    totalRows: kegLim.totalRows
  });

  return {
    title: 'Rincian Awak Kapal',
    source: { label: 'Nakhoda', tone: 'nakhoda', connected: true, note: '' },
    summary: [
      { label: 'Total AKN', value: latestAkn.kes, fmt: 'num', sub: 'Seluruh posisi AKN terkini', tone: 'nakhoda' },
      { label: 'Awak Kapal POA', value: latestAkn.poa, fmt: 'num', sub: _dashFmtDecId(_rcPct(latestAkn.poa, latestAkn.kes, 1), 1) + '% dari total AKN', tone: 'nakhoda' },
      { label: 'Laik Sijil', value: laikCount + ' / ' + (evalCount || 34) + ' kapal', fmt: 'text', sub: kurangOut.length + ' kapal kurang awak', tone: kurangOut.length > 0 ? 'warn' : 'ok' },
      { label: 'Sertifikat Kedaluwarsa', value: srtExpired, fmt: 'num', sub: srtWarn + ' habis \u2264 90 hari', tone: srtExpired > 0 ? 'crit' : 'ok' },
      { label: 'Kontrak Berakhir \u2264 90 Hari', value: kontrakOut.length, fmt: 'num', sub: 'PPPK Paruh Waktu & PJLP', tone: kontrakOut.length > 0 ? 'warn' : 'ok' }
    ],
    findings: _rcSortFindings(findings),
    charts: [
      {
        id: 'awk-tren',
        title: 'Tren Personel AKN',
        type: 'line',
        fmt: 'num',
        labels: trenLast12.map(function (t) { return t.label; }),
        datasets: [
          { label: 'Keseluruhan', data: trenLast12.map(function (t) { return t.kes; }), tone: 'nakhoda' },
          { label: 'POA', data: trenLast12.map(function (t) { return t.poa; }), tone: 'primary', dashed: true }
        ]
      },
      {
        id: 'awk-rumpun',
        title: 'Kategori Kepegawaian per Rumpun',
        type: 'stack',
        fmt: 'num',
        labels: AKN_KATEGORI_LIST.map(function (k) { return _rcLbl('KATEGORI_PEG', k); }),
        datasets: [
          { label: 'Dek', data: AKN_KATEGORI_LIST.map(function (k) { return rumpunStack[k].dek; }), tone: 'primary' },
          { label: 'Mesin', data: AKN_KATEGORI_LIST.map(function (k) { return rumpunStack[k].mesin; }), tone: 'nakhoda' },
          { label: 'Penunjang', data: AKN_KATEGORI_LIST.map(function (k) { return rumpunStack[k].penunjang; }), tone: 'brass' }
        ]
      }
    ],
    sections: sections,
    matrix: null
  };
}

// ===========================================================================
// 5. DOMAIN ARMADA (34 KAPAL TAKTIS + GABUNGAN NAKHODA & SIKAP)
// ===========================================================================

function _rcArmada(ctx) {
  var fleet = _dashGetTacticalFleet([]);
  var kapalMap = _rcKapalMap();
  var manning = _rcSafeManningMetrics(kapalMap, ctx.todayStr);

  var sikapKeys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
  var bmnRes = _rcReadSatCached(sikapKeys, SHEET_SIKAP.BMN_ASET, true);
  var sikapConnected = !!(bmnRes.connected || bmnRes.ssId);
  var bmnByKapal = {};
  (bmnRes.rows || []).forEach(function (b) {
    if (String(b['StatusAset'] || 'AKTIF').toUpperCase() === 'DIHAPUS') return;
    var kId = String(b['KapalID'] || '').trim();
    if (!kId) return;
    if (!bmnByKapal[kId]) bmnByKapal[kId] = { total: 0, rusak: 0 };
    bmnByKapal[kId].total++;
    if (String(b['Kondisi'] || '').toUpperCase() === 'RUSAK_BERAT') bmnByKapal[kId].rusak++;
  });

  var siapCount = 0, opCount = 0, galCount = 0;
  var kurangCount = manning.available ? 0 : null;
  var kapalRusakCount = sikapConnected ? 0 : null;
  var byClass = {};

  var rowsOut = fleet.map(function (k) {
    if (k.status === 'OPERASIONAL') { opCount++; siapCount++; }
    else if (k.status === 'SIAP_PANGKALAN') { siapCount++; }
    else if (k.status === 'GALANGAN') { galCount++; }

    var kls = k.kelasLabel || 'Kelas II';
    if (!byClass[kls]) byClass[kls] = { op: 0, siap: 0, gal: 0 };
    if (k.status === 'OPERASIONAL') byClass[kls].op++;
    else if (k.status === 'SIAP_PANGKALAN') byClass[kls].siap++;
    else byClass[kls].gal++;

    var mInfo = manning.byKapal[k.id];
    var awakTxt = '\u2014';
    var sijilBadge = _rcBadge('Belum ada data', 'neut');
    if (manning.available && mInfo) {
      awakTxt = mInfo.aktif + ' / ' + mInfo.minimum;
      sijilBadge = mInfo.laik ? _rcBadge('Laik', 'ok') : _rcBadge('Kurang', 'crit');
      if (!mInfo.laik) kurangCount++;
    }

    var asetCnt = sikapConnected ? ((bmnByKapal[k.id] && bmnByKapal[k.id].total) || 0) : null;
    var rusakCnt = sikapConnected ? ((bmnByKapal[k.id] && bmnByKapal[k.id].rusak) || 0) : null;
    if (sikapConnected && rusakCnt > 0) kapalRusakCount++;

    var wppTxt = /^\d+$/.test(String(k.wpp || '').trim()) ? ('WPP ' + String(k.wpp).trim()) : String(k.wpp || '\u2014');
    var stTone = k.status === 'OPERASIONAL' ? 'ok' : (k.status === 'SIAP_PANGKALAN' ? 'info' : 'warn');

    return {
      _id: k.id,
      _navKapalId: k.id,
      statusText: k.statusLabel,
      kapal: { id: k.id, nama: k.nama },
      kelas: kls,
      status: _rcBadge(k.statusLabel, stTone),
      wpp: wppTxt,
      pangkalan: (typeof utils_normPangkalanLabel === 'function') ? (utils_normPangkalanLabel(k.pangkalan) || '\u2014') : (k.pangkalan || '\u2014'),
      hari: k.hariOperasi || 0,
      awak: awakTxt,
      sijil: sijilBadge,
      aset: asetCnt,
      rusak: rusakCnt
    };
  });

  var findings = [];
  if (galCount > 0) findings.push({ tone: 'warn', text: galCount + ' kapal dalam pemeliharaan galangan' });
  if (kurangCount !== null && kurangCount > 0) findings.push({ tone: 'crit', text: kurangCount + ' kapal kurang awak dari standar minimum' });
  if (kapalRusakCount !== null && kapalRusakCount > 0) findings.push({ tone: 'warn', text: kapalRusakCount + ' kapal memiliki aset BMN rusak berat' });
  findings.push({ tone: 'info', text: opCount + ' kapal beroperasi di laut pada periode ini' });

  var classOrder = ['Kelas I', 'Kelas II', 'Kelas III', 'Kelas IV', 'Kelas V'].filter(function (c) { return !!byClass[c]; });
  var top10Hari = rowsOut.slice().sort(function (a, b) { return b.hari - a.hari; }).slice(0, 10);

  return {
    title: 'Rincian Armada Kapal',
    source: {
      label: 'Armada',
      tone: 'radar',
      connected: true,
      note: 'Status taktis dan hari layar berasal dari data armada bawaan sampai satelit Siaga dan Operasi terhubung'
    },
    summary: [
      { label: 'Kapal Siap', value: siapCount + ' / ' + fleet.length, fmt: 'text', sub: opCount + ' operasi \u00B7 ' + (siapCount - opCount) + ' pangkalan', tone: 'primary' },
      { label: 'Operasional di Laut', value: opCount, fmt: 'num', sub: 'Sedang patroli WPP', tone: 'ok' },
      { label: 'Pemeliharaan Galangan', value: galCount, fmt: 'num', sub: 'Tidak beroperasi sementara', tone: galCount > 0 ? 'warn' : 'ok' },
      { label: 'Kurang Awak', value: kurangCount !== null ? kurangCount : '\u2014', fmt: kurangCount !== null ? 'num' : 'text', sub: manning.available ? 'Evaluasi formasi Nakhoda' : 'Menunggu Nakhoda', tone: (kurangCount && kurangCount > 0) ? 'crit' : 'neut' },
      { label: 'Kapal Aset Rusak Berat', value: kapalRusakCount !== null ? kapalRusakCount : '\u2014', fmt: kapalRusakCount !== null ? 'num' : 'text', sub: sikapConnected ? 'Inventaris BMN SIKAP' : 'Menunggu SIKAP', tone: (kapalRusakCount && kapalRusakCount > 0) ? 'warn' : 'neut' }
    ],
    findings: _rcSortFindings(findings),
    charts: [
      {
        id: 'arm-kelas',
        title: 'Status Armada per Kelas Kapal',
        type: 'stack',
        fmt: 'num',
        labels: classOrder,
        datasets: [
          { label: 'Operasional di Laut', data: classOrder.map(function (c) { return byClass[c].op; }), tone: 'primary' },
          { label: 'Siap di Pangkalan', data: classOrder.map(function (c) { return byClass[c].siap; }), tone: 'ok' },
          { label: 'Galangan', data: classOrder.map(function (c) { return byClass[c].gal; }), tone: 'warn' }
        ]
      },
      {
        id: 'arm-hari',
        title: '10 Kapal dengan Hari Layar Tertinggi',
        type: 'hbar',
        fmt: 'num',
        labels: top10Hari.map(function (r) { return r.kapal.nama; }),
        datasets: [{ label: 'Hari Layar', data: top10Hari.map(function (r) { return r.hari; }), tone: 'primary' }]
      }
    ],
    sections: [{
      id: 'kapal',
      title: 'Daftar 34 Kapal Pengawas',
      desc: 'Klik baris kapal untuk membuka profil terpadu armada',
      columns: [
        { key: 'kapal', label: 'Kapal', type: 'kapal', align: 'left' },
        { key: 'kelas', label: 'Kelas', type: 'text', align: 'left' },
        { key: 'status', label: 'Status', type: 'badge', align: 'center' },
        { key: 'wpp', label: 'Wilayah', type: 'text', align: 'left' },
        { key: 'pangkalan', label: 'Pangkalan', type: 'text', align: 'left' },
        { key: 'hari', label: 'Hari Layar', type: 'num', align: 'right' },
        { key: 'awak', label: 'Awak / Min', type: 'text', align: 'right' },
        { key: 'sijil', label: 'Laik Sijil', type: 'badge', align: 'center' },
        { key: 'aset', label: 'Aset BMN', type: 'num', align: 'right' },
        { key: 'rusak', label: 'Rusak Berat', type: 'num', align: 'right' }
      ],
      rows: rowsOut,
      filters: [
        { key: 'statusText', label: 'Status', options: _rcFilterOpts(rowsOut.map(function (r) { return r.statusText; })) },
        { key: 'kelas', label: 'Kelas', options: classOrder.map(function (c) { return { value: c, label: c }; }) },
        { key: 'wpp', label: 'WPP', options: _rcFilterOpts(rowsOut.map(function (r) { return r.wpp; })) }
      ],
      defaultSort: { key: 'hari', dir: 'desc' },
      searchKeys: ['kapal', 'pangkalan', 'wpp', 'kelas'],
      exportName: 'rincian-armada-kapal',
      truncated: false,
      totalRows: rowsOut.length
    }],
    matrix: null
  };
}

// ===========================================================================
// 5b. DOMAIN OPERASI & PENINDAKAN (DATA_KAPAL, DATA_RUMPON, JADWAL_OPERASI)
// ===========================================================================

function _rcOpDate(v) {
  if (typeof _aggParseOpDate === 'function') {
    var pd = _aggParseOpDate(v);
    if (pd) return pd;
  }
  return _rcDate(v);
}

function _rcOpWppLabel(raw) {
  if (typeof _aggNormWpp === 'function') return _aggNormWpp(raw).label;
  var m = String(raw || '').match(/(\d{3})/);
  return m ? ('WPP ' + m[1]) : String(raw || '').trim();
}

function _rcOpCleanVal(v) {
  if (v === null || v === undefined || v === '') return '\u2014';
  return _rcCleanInlineTokens(String(v).replace(/\s+/g, ' ').trim());
}

function _rcOperasi(ctx) {
  var opKeys = [PROP_KEY.OPERASI_SS_ID];
  var kapalRes = _rcReadSatCached(opKeys, SHEET_OPERASI.DATA_KAPAL, false);
  if (!kapalRes.connected && !kapalRes.ssId) {
    return {
      title: 'Rincian Operasi & Penindakan',
      source: { label: 'Subdit Operasi Kapal Pengawas dan Pesawat Patroli', tone: 'radar', connected: false, note: '' },
      summary: [], findings: [], charts: [], sections: [], matrix: null
    };
  }

  var rumponRes = _rcReadSatCached(opKeys, SHEET_OPERASI.DATA_RUMPON, false);
  var jadwalRes = _rcReadSatCached(opKeys, SHEET_OPERASI.JADWAL_OPERASI, false);
  var qKapalRes = _rcReadSatCached(opKeys, SHEET_OPERASI.QUALITY_KAPAL, false);
  var qRumponRes = _rcReadSatCached(opKeys, SHEET_OPERASI.QUALITY_RUMPON, false);

  var kapalRowsRaw = kapalRes.rows || [];
  var rumponRowsRaw = rumponRes.rows || [];
  var jadwalRowsRaw = jadwalRes.rows || [];

  var kiiCount = 0, kiaCount = 0, gtKosong = 0;
  var wppCounts = {};
  var katCounts = {};
  var minYmd = '', maxYmd = '';
  var kapalMapPoints = [];

  var kapalRowsOut = kapalRowsRaw.map(function (r, idx) {
    var idData = _rcCleanInlineTokens(String(r['ID_DATA'] || ('KPL-' + (idx + 1))).trim());
    var nama = _rcCleanInlineTokens(String(r['NAMA_KAPAL'] || '\u2014').trim());
    var gtNum = (r['GT'] !== '' && r['GT'] !== null && r['GT'] !== undefined && !isNaN(Number(r['GT'])))
      ? Math.round(Number(r['GT']) * 10) / 10
      : null;
    if (gtNum === null) gtKosong++;

    var keb = String(r['KEBANGSAAN_KAPAL'] || r['BENDERA'] || 'Indonesia').trim();
    var bendera = String(r['BENDERA'] || keb || '\u2014').trim();
    var isKii = /^indonesia$/i.test(keb) || !keb;
    if (isKii) kiiCount++;
    else kiaCount++;
    var klasTxt = isKii ? 'KII' : 'KIA';

    var dObj = _rcOpDate(r['TANGGAL_PEMERIKSAAN']);
    var tglYmd = dObj ? _rcYmd(dObj) : '';
    if (tglYmd) {
      if (!minYmd || tglYmd < minYmd) minYmd = tglYmd;
      if (!maxYmd || tglYmd > maxYmd) maxYmd = tglYmd;
    }
    var bulanLbl = tglYmd ? _rcMonthLabel(tglYmd.substring(0, 7)) : '\u2014';

    var wppLbl = _rcOpWppLabel(r['WPP']) || 'Belum tercantum';
    if (wppLbl !== 'Belum tercantum') {
      if (!wppCounts[wppLbl]) wppCounts[wppLbl] = { kii: 0, kia: 0, total: 0 };
      wppCounts[wppLbl].total++;
      if (isKii) wppCounts[wppLbl].kii++;
      else wppCounts[wppLbl].kia++;
    }

    var alkap = _rcCleanInlineTokens(String(r['ALKAP'] || '\u2014').trim());
    var kat = (typeof _aggNormPelanggaran === 'function')
      ? _aggNormPelanggaran(r['KATEGORI_PELANGGARAN'])
      : String(r['KATEGORI_PELANGGARAN'] || 'Lainnya').trim();
    kat = _rcCleanInlineTokens(kat);
    katCounts[kat] = (katCounts[kat] || 0) + 1;

    var dugaan = _rcOpCleanVal(r['DUGAAN_PELANGGARAN']);
    var tindak = _rcOpCleanVal(r['TINDAK_LANJUT']);
    if (typeof utils_normPangkalanLabel === 'function' && tindak !== '\u2014') {
      tindak = utils_normPangkalanLabel(tindak);
    }
    var tindakRingkas = tindak.length > 85 ? (tindak.substring(0, 84) + '\u2026') : tindak;

    var lat = Number(r['LATITUDE']);
    var lng = Number(r['LONGITUDE']);
    var hasCoord = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
    var coordStr = hasCoord ? (lat.toFixed(4) + ', ' + lng.toFixed(4)) : '\u2014';
    if (hasCoord) {
      kapalMapPoints.push({
        id: idData,
        nama: nama,
        klas: klasTxt,
        kebangsaan: keb,
        wpp: wppLbl,
        kat: kat,
        tgl: tglYmd ? _rcFmtDateLabel(tglYmd) : '\u2014',
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000
      });
    }

    return {
      _id: idData,
      idData: idData,
      nama: nama,
      klasifikasi: _rcBadge(klasTxt, isKii ? 'info' : 'crit'),
      klasifikasiText: klasTxt,
      kebangsaan: keb,
      gt: gtNum,
      tanggal: tglYmd,
      bulan: bulanLbl,
      wpp: wppLbl,
      alkap: alkap,
      kategori: kat,
      tindakRingkas: tindakRingkas,
      _detail: [
        ['ID Data', idData],
        ['Nama Kapal', nama],
        ['Klasifikasi & Kebangsaan', klasTxt + ' \u2014 ' + keb + (bendera !== keb ? (' (' + bendera + ')') : '')],
        ['Tonase Kotor (GT)', gtNum !== null ? (_dashIntId(gtNum) + ' GT') : 'Belum tercatat'],
        ['Tanggal Pemeriksaan', tglYmd ? _rcFmtDateLabel(tglYmd) : '\u2014'],
        ['Wilayah Pengelolaan (WPP)', wppLbl],
        ['Koordinat Pemeriksaan', coordStr],
        ['Alat Penangkapan Ikan', alkap],
        ['Kategori Pelanggaran', kat],
        ['Dugaan Pelanggaran', dugaan],
        ['Tindak Lanjut', tindak]
      ]
    };
  });

  var totalRumponObj = 0, rumponWppKosong = 0, rumponAsumsi = 0;
  var rumponMapPoints = [];
  var rumponRowsOut = rumponRowsRaw.map(function (r, idx) {
    var idData = _rcCleanInlineTokens(String(r['ID_DATA'] || ('RMP-' + (idx + 1))).trim());
    var dObj = _rcOpDate(r['TANGGAL_PEMERIKSAAN']);
    var tglYmd = dObj ? _rcYmd(dObj) : '';
    var jml = _rcNum(r['JUMLAH_OBJEK']) || 1;
    totalRumponObj += jml;

    var jenis = (typeof _aggNormJenisObjek === 'function')
      ? _aggNormJenisObjek(r['JENIS_OBJEK'])
      : _rcHuman(r['JENIS_OBJEK'] || 'RUMPON');
    var wppLbl = _rcOpWppLabel(r['WPPNRI'] || r['WPP']) || 'Belum tercantum';
    if (wppLbl === 'Belum tercantum') rumponWppKosong++;

    var periodeRaw = _rcOpCleanVal(r['PERIODE']);
    var periode = /^PERIODE\b/i.test(periodeRaw) ? periodeRaw.replace(/^PERIODE\b/i, 'Periode').replace(/\bLANJUTAN\b/g, 'Lanjutan') : periodeRaw;
    var asumsiFlag = String(r['FLAG_ASUMSI_JUMLAH'] || '').trim().toUpperCase() === 'YA';
    if (asumsiFlag) rumponAsumsi++;

    var lat = Number(r['LATITUDE']);
    var lng = Number(r['LONGITUDE']);
    var hasCoord = !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
    var coordDms = String(r['LATITUDE_DMS'] || '').trim() && String(r['LONGITUDE_DMS'] || '').trim()
      ? (String(r['LATITUDE_DMS']).trim() + ' / ' + String(r['LONGITUDE_DMS']).trim())
      : (hasCoord ? (lat.toFixed(4) + ', ' + lng.toFixed(4)) : '\u2014');

    var catatanSrc = String(r['CATATAN_KUALITAS_DATA'] || '').trim();
    var catatan = catatanSrc
      ? _rcCleanInlineTokens(catatanSrc)
      : (asumsiFlag ? 'Jumlah objek diasumsikan 1 unit' : (wppLbl === 'Belum tercantum' ? 'Perlu verifikasi WPP-NRI' : 'Terverifikasi'));

    if (hasCoord) {
      rumponMapPoints.push({
        id: idData,
        jenis: jenis,
        jumlah: jml,
        wpp: wppLbl,
        tgl: tglYmd ? _rcFmtDateLabel(tglYmd) : '\u2014',
        lat: Math.round(lat * 10000) / 10000,
        lng: Math.round(lng * 10000) / 10000
      });
    }

    return {
      _id: idData,
      idData: idData,
      tanggal: tglYmd,
      jenis: jenis,
      jumlah: jml,
      wpp: wppLbl,
      periode: periode,
      koordinat: coordDms,
      catatan: catatan,
      _detail: [
        ['ID Data', idData],
        ['Jenis Objek', jenis],
        ['Jumlah Objek', _dashIntId(jml) + ' unit'],
        ['Tanggal Pemantauan', tglYmd ? _rcFmtDateLabel(tglYmd) : '\u2014'],
        ['Wilayah Pengelolaan (WPP-NRI)', wppLbl],
        ['Periode Pemantauan', periode],
        ['Koordinat DMS', coordDms],
        ['Koordinat Desimal', hasCoord ? (lat.toFixed(5) + ', ' + lng.toFixed(5)) : '\u2014'],
        ['Asumsi Jumlah', asumsiFlag ? 'Ya (sumber tanpa angka)' : 'Tidak'],
        ['Catatan Kualitas', catatan]
      ]
    };
  });

  var jadwalRowsOut = jadwalRowsRaw.map(function (r, idx) {
    var dOp = _rcOpDate(r['TANGGAL_OPERASI'] || r['CREATED_AT']);
    var stRaw = String(r['STATUS'] || 'Terjadwal').trim();
    var stUp = stRaw.toUpperCase();
    var stTone = (stUp === 'AKTIF' || stUp === 'OPERASIONAL' || stUp === 'BERLAYAR' || stUp === 'ACTIVE') ? 'ok'
      : ((stUp === 'SELESAI' || stUp === 'TERJADWAL') ? 'info' : 'neut');
    var stDisp = _rcHuman(stRaw);
    var namaKp = _rcOpCleanVal(r['NAMA_KAPAL']);
    var wppLbl = _rcOpWppLabel(r['WPP']) || '\u2014';
    var area = _rcOpCleanVal(r['AREA_OPERASI']);
    var keg = _rcOpCleanVal(r['KEGIATAN']);
    var ket = _rcOpCleanVal(r['KETERANGAN']);
    return {
      _id: String(r['ID'] || ('JDW-' + (idx + 1))),
      tanggal: dOp ? _rcYmd(dOp) : '',
      namaKapal: namaKp,
      wpp: wppLbl,
      berangkat: String(r['WAKTU_BERANGKAT'] || '\u2014').trim(),
      kembali: String(r['WAKTU_KEMBALI'] || '\u2014').trim(),
      area: area,
      kegiatan: keg,
      status: _rcBadge(stDisp, stTone),
      statusText: stDisp,
      keterangan: ket,
      _detail: [
        ['Tanggal Operasi', dOp ? _rcFmtDateLabel(dOp) : '\u2014'],
        ['Nama Kapal', namaKp],
        ['Wilayah (WPP)', wppLbl],
        ['Waktu Berangkat', String(r['WAKTU_BERANGKAT'] || '\u2014')],
        ['Waktu Kembali', String(r['WAKTU_KEMBALI'] || '\u2014')],
        ['Area Operasi', area],
        ['Kegiatan', keg],
        ['Status', stDisp],
        ['Keterangan', ket]
      ]
    };
  });

  var qualityRowsOut = [];
  (qKapalRes.rows || []).forEach(function (q, idx) {
    var ind = _rcOpCleanVal(q['INDIKATOR']);
    if (ind === '\u2014') return;
    qualityRowsOut.push({
      _id: 'QK-' + (idx + 1),
      sumber: 'Data Pemeriksaan Kapal',
      indikator: ind,
      nilai: _dashIntId(_rcNum(q['NILAI'])),
      keterangan: _rcOpCleanVal(q['KETERANGAN'])
    });
  });
  (qRumponRes.rows || []).forEach(function (q, idx) {
    var ind = _rcOpCleanVal(q['INDIKATOR']);
    if (ind === '\u2014') return;
    qualityRowsOut.push({
      _id: 'QR-' + (idx + 1),
      sumber: 'Data Pemantauan Rumpon',
      indikator: ind,
      nilai: _dashIntId(_rcNum(q['NILAI'])),
      keterangan: _rcOpCleanVal(q['KETERANGAN'])
    });
  });
  if (!qualityRowsOut.length) {
    qualityRowsOut = [
      { _id: 'Q-1', sumber: 'Data Pemeriksaan Kapal', indikator: 'Jumlah data kapal', nilai: _dashIntId(kapalRowsOut.length), keterangan: 'Total kapal terdata pada lembar sumber' },
      { _id: 'Q-2', sumber: 'Data Pemeriksaan Kapal', indikator: 'GT belum terisi', nilai: _dashIntId(gtKosong), keterangan: 'Baris yang memerlukan kelengkapan ukuran GT' },
      { _id: 'Q-3', sumber: 'Data Pemantauan Rumpon', indikator: 'Jumlah objek rumpon', nilai: _dashIntId(totalRumponObj), keterangan: 'Dari ' + rumponRowsOut.length + ' titik pemantauan' },
      { _id: 'Q-4', sumber: 'Data Pemantauan Rumpon', indikator: 'WPP belum tercantum', nilai: _dashIntId(rumponWppKosong), keterangan: 'Perlu verifikasi koordinat terhadap batas WPP-NRI' }
    ];
  }

  var wppList = Object.keys(wppCounts).sort(function (a, b) {
    return (wppCounts[b].total - wppCounts[a].total) || a.localeCompare(b);
  });
  var katList = Object.keys(katCounts).sort(function (a, b) {
    return (katCounts[b] - katCounts[a]) || a.localeCompare(b);
  });

  var findings = [];
  if (kiaCount > 0) {
    findings.push({ tone: 'crit', text: kiaCount + ' kapal berbendera asing (KIA) ditindak dari total ' + kapalRowsOut.length + ' kapal yang diperiksa' });
  }
  if (katList.length > 0) {
    findings.push({ tone: 'warn', text: 'Pelanggaran terbanyak: ' + katList[0] + ' sebanyak ' + katCounts[katList[0]] + ' kasus (' + _dashFmtDecId(_rcPct(katCounts[katList[0]], kapalRowsOut.length, 1), 1) + '%)' });
  }
  if (wppList.length > 0) {
    findings.push({ tone: 'info', text: wppList[0] + ' mencatat penindakan tertinggi (' + wppCounts[wppList[0]].total + ' kapal) di antara ' + wppList.length + ' WPP aktif' });
  }
  if (rumponWppKosong > 0) {
    findings.push({ tone: 'warn', text: rumponWppKosong + ' dari ' + rumponRowsOut.length + ' titik pemantauan rumpon belum mencantumkan WPP-NRI' });
  }
  if (jadwalRowsOut.length === 0) {
    findings.push({ tone: 'info', text: 'Lembar jadwal operasi kapal pengawas belum memiliki isian periode berjalan' });
  }

  var rangeLbl = (minYmd && maxYmd)
    ? (_rcFmtDateLabel(minYmd) + ' \u2013 ' + _rcFmtDateLabel(maxYmd))
    : ctx.periodeLabel;
  var srcNote = 'Menampilkan seluruh ' + _dashIntId(kapalRowsOut.length) + ' data pemeriksaan kapal (' + rangeLbl + '), ' +
    _dashIntId(totalRumponObj) + ' objek pemantauan rumpon/ponton (' + rumponRowsOut.length + ' titik), serta jadwal & kualitas data operasi.';

  var kapalLim = _rcLimitRows(kapalRowsOut, function (a, b) { return (b.tanggal || '').localeCompare(a.tanggal || ''); });
  var rumponLim = _rcLimitRows(rumponRowsOut, function (a, b) { return (b.tanggal || '').localeCompare(a.tanggal || ''); });

  var pangkalanMapList = (typeof _dashBuildPangkalanMapList === 'function')
    ? _dashBuildPangkalanMapList(typeof _dashGetTacticalFleet === 'function' ? _dashGetTacticalFleet([]) : [])
    : [];

  return {
    title: 'Rincian Operasi & Penindakan',
    source: { label: 'Subdit Operasi Kapal Pengawas dan Pesawat Patroli', tone: 'radar', connected: true, note: srcNote },
    summary: [
      { label: 'Kapal Ditindak', value: kapalRowsOut.length, fmt: 'num', sub: kiiCount + ' KII \u00B7 ' + kiaCount + ' KIA', tone: 'primary' },
      { label: 'Kapal Ikan Asing', value: kiaCount, fmt: 'num', sub: _dashFmtDecId(_rcPct(kiaCount, kapalRowsOut.length, 1), 1) + '% dari total penindakan', tone: kiaCount > 0 ? 'crit' : 'ok' },
      { label: 'Objek Rumpon & Ponton', value: totalRumponObj, fmt: 'num', sub: rumponRowsOut.length + ' titik pemantauan', tone: 'info' },
      { label: 'Sebaran WPP', value: wppList.length, fmt: 'num', sub: wppList[0] ? ('Tertinggi ' + wppList[0]) : 'Wilayah perairan', tone: 'primary' },
      { label: 'Jadwal Operasi KP', value: jadwalRowsOut.length, fmt: 'num', sub: jadwalRowsOut.length > 0 ? 'Rencana operasi tercatat' : 'Lembar jadwal masih kosong', tone: jadwalRowsOut.length > 0 ? 'ok' : 'neut' }
    ],
    findings: _rcSortFindings(findings),
    mapData: { kapal: kapalMapPoints, rumpon: rumponMapPoints, pangkalan: pangkalanMapList },
    charts: [
      {
        id: 'ops-wpp',
        title: 'Penindakan Kapal per WPP',
        type: 'stack',
        fmt: 'num',
        labels: wppList,
        datasets: [
          { label: 'Kapal Indonesia (KII)', data: wppList.map(function (w) { return wppCounts[w].kii; }), tone: 'primary' },
          { label: 'Kapal Asing (KIA)', data: wppList.map(function (w) { return wppCounts[w].kia; }), tone: 'crit' }
        ]
      },
      {
        id: 'ops-kat',
        title: 'Kategori Pelanggaran Kapal Ikan',
        type: 'hbar',
        fmt: 'num',
        labels: katList,
        datasets: [
          { label: 'Jumlah Kasus', data: katList.map(function (k) { return katCounts[k]; }), tone: 'warn' }
        ]
      }
    ],
    sections: [
      {
        id: 'kapal',
        title: 'Pemeriksaan & Penindakan Kapal Ikan',
        desc: 'Seluruh data penangkapan dan pemeriksaan kapal pada sumber Operasi (klik baris untuk detail dugaan pelanggaran)',
        columns: [
          { key: 'idData', label: 'ID', type: 'text', align: 'left' },
          { key: 'nama', label: 'Nama Kapal', type: 'text', align: 'left' },
          { key: 'klasifikasi', label: 'Jenis', type: 'badge', align: 'center' },
          { key: 'kebangsaan', label: 'Kebangsaan', type: 'text', align: 'left' },
          { key: 'gt', label: 'GT', type: 'num', align: 'right' },
          { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
          { key: 'wpp', label: 'WPP', type: 'text', align: 'left' },
          { key: 'alkap', label: 'Alat Tangkap', type: 'text', align: 'left' },
          { key: 'kategori', label: 'Pelanggaran', type: 'text', align: 'left' },
          { key: 'tindakRingkas', label: 'Tindak Lanjut', type: 'text', align: 'left' }
        ],
        rows: kapalLim.rows,
        filters: [
          { key: 'klasifikasiText', label: 'Klasifikasi', options: _rcFilterOpts(kapalRowsOut.map(function (r) { return r.klasifikasiText; })) },
          { key: 'wpp', label: 'WPP', options: _rcFilterOpts(kapalRowsOut.map(function (r) { return r.wpp; })) },
          { key: 'kategori', label: 'Pelanggaran', options: _rcFilterOpts(kapalRowsOut.map(function (r) { return r.kategori; })) },
          { key: 'bulan', label: 'Bulan', options: _rcFilterOpts(kapalRowsOut.map(function (r) { return r.bulan; })) }
        ],
        defaultSort: { key: 'tanggal', dir: 'desc' },
        searchKeys: ['idData', 'nama', 'kebangsaan', 'wpp', 'alkap', 'kategori', 'tindakRingkas'],
        exportName: 'rincian-operasi-kapal',
        truncated: kapalLim.truncated,
        totalRows: kapalLim.totalRows
      },
      {
        id: 'rumpon',
        title: 'Pemantauan Rumpon & Objek Pengawasan',
        desc: 'Seluruh titik pemantauan rumpon, rumpon rakit, dan ponton timah lengkap dengan koordinat GIS',
        columns: [
          { key: 'idData', label: 'ID', type: 'text', align: 'left' },
          { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
          { key: 'jenis', label: 'Jenis Objek', type: 'text', align: 'left' },
          { key: 'jumlah', label: 'Jumlah', type: 'num', align: 'right' },
          { key: 'wpp', label: 'WPP-NRI', type: 'text', align: 'left' },
          { key: 'periode', label: 'Periode', type: 'text', align: 'left' },
          { key: 'koordinat', label: 'Koordinat', type: 'text', align: 'left' },
          { key: 'catatan', label: 'Catatan', type: 'text', align: 'left' }
        ],
        rows: rumponLim.rows,
        filters: [
          { key: 'jenis', label: 'Jenis Objek', options: _rcFilterOpts(rumponRowsOut.map(function (r) { return r.jenis; })) },
          { key: 'wpp', label: 'WPP-NRI', options: _rcFilterOpts(rumponRowsOut.map(function (r) { return r.wpp; })) }
        ],
        defaultSort: { key: 'tanggal', dir: 'desc' },
        searchKeys: ['idData', 'jenis', 'wpp', 'periode', 'catatan'],
        exportName: 'rincian-operasi-rumpon',
        truncated: rumponLim.truncated,
        totalRows: rumponLim.totalRows
      },
      {
        id: 'jadwal',
        title: 'Jadwal Operasi Kapal Pengawas',
        desc: 'Rencana penugasan dan pergerakan kapal pengawas dari lembar jadwal operasi',
        columns: [
          { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
          { key: 'namaKapal', label: 'Kapal', type: 'text', align: 'left' },
          { key: 'wpp', label: 'WPP', type: 'text', align: 'left' },
          { key: 'berangkat', label: 'Berangkat', type: 'text', align: 'left' },
          { key: 'kembali', label: 'Kembali', type: 'text', align: 'left' },
          { key: 'area', label: 'Area Operasi', type: 'text', align: 'left' },
          { key: 'kegiatan', label: 'Kegiatan', type: 'text', align: 'left' },
          { key: 'status', label: 'Status', type: 'badge', align: 'center' }
        ],
        rows: jadwalRowsOut,
        filters: jadwalRowsOut.length ? [{ key: 'wpp', label: 'WPP', options: _rcFilterOpts(jadwalRowsOut.map(function (r) { return r.wpp; })) }] : [],
        defaultSort: { key: 'tanggal', dir: 'desc' },
        searchKeys: ['namaKapal', 'wpp', 'area', 'kegiatan'],
        exportName: 'rincian-operasi-jadwal',
        truncated: false,
        totalRows: jadwalRowsOut.length
      },
      {
        id: 'kualitas',
        title: 'Rekap Kualitas Data Operasi',
        desc: 'Ringkasan kelengkapan koordinat, WPP, dan atribut pemeriksaan pada sumber data Operasi',
        columns: [
          { key: 'sumber', label: 'Kelompok Data', type: 'text', align: 'left' },
          { key: 'indikator', label: 'Indikator', type: 'text', align: 'left' },
          { key: 'nilai', label: 'Nilai', type: 'text', align: 'right' },
          { key: 'keterangan', label: 'Keterangan', type: 'text', align: 'left' }
        ],
        rows: qualityRowsOut,
        filters: [
          { key: 'sumber', label: 'Kelompok Data', options: _rcFilterOpts(qualityRowsOut.map(function (r) { return r.sumber; })) }
        ],
        defaultSort: { key: 'sumber', dir: 'asc' },
        searchKeys: ['sumber', 'indikator', 'keterangan'],
        exportName: 'rincian-operasi-kualitas',
        truncated: false,
        totalRows: qualityRowsOut.length
      }
    ],
    matrix: null
  };
}

// ===========================================================================
// 6. DOMAIN KEGIATAN DIREKTORAT (Pusat: TX_KegiatanDirektorat)
// ===========================================================================

function _rcEvidenceCounts(refSheet) {
  var counts = {};
  try {
    var rows = sheetToObjects(openTransaksiSheet(SHEET_PUSAT.EVIDENCE));
    (rows || []).forEach(function (r) {
      var st = String(r['Status'] || 'ACTIVE').toUpperCase();
      if (st !== ROW_STATUS.ACTIVE) return;
      if (String(r['RefSheet'] || '') !== refSheet) return;
      var rid = String(r['RefRowID'] || '').trim();
      if (rid) counts[rid] = (counts[rid] || 0) + 1;
    });
  } catch (e) { }
  return counts;
}

function _rcKegiatan(ctx) {
  var rows = [];
  try {
    rows = sheetToObjects(openTransaksiSheet(SHEET_PUSAT.KEGIATAN_DIREKTORAT))
      .filter(function (r) { return String(r['Status'] || '') === ROW_STATUS.ACTIVE; });
  } catch (e) {
    Logger.log('[_rcKegiatan] ' + e.message);
  }

  var evCounts = _rcEvidenceCounts(SHEET_PUSAT.KEGIATAN_DIREKTORAT);
  var ytdCount = 0;
  var monthCounts = {};
  ctx.months.forEach(function (m) { monthCounts[m] = 0; });

  var startMs = ctx.range.startDate.getTime();
  var endMs = ctx.range.endDate.getTime();
  var ytdStartMs = ctx.ytdRange.startDate.getTime();

  var inRangeRows = [];
  var denganLampiran = 0;

  rows.forEach(function (r) {
    var t = _rcDate(r['Tanggal'] || r['Timestamp']);
    if (!t) return;
    var tMs = t.getTime();
    var mk = _rcYmd(t).substring(0, 7);

    if (tMs >= ytdStartMs && tMs <= endMs) {
      ytdCount++;
      if (monthCounts[mk] !== undefined) monthCounts[mk]++;
    }

    if (tMs >= startMs && tMs <= endMs) {
      var rowId = String(r['RowID'] || '');
      var judul = String(r['JudulKegiatan'] || '\u2014').trim();
      var hadir = String(r['PihakHadir'] || '').trim() || '\u2014';
      var deskFull = _rcCleanInlineTokens(String(r['Deskripsi'] || '').trim() || '\u2014');
      var ringkas = deskFull.length > 120 ? (deskFull.substring(0, 119) + '\u2026') : deskFull;
      var lamp = evCounts[rowId] || 0;
      if (lamp > 0) denganLampiran++;
      var tglYmd = _rcYmd(t);

      inRangeRows.push({
        _id: rowId,
        tanggal: tglYmd,
        judul: judul,
        hadir: hadir,
        ringkas: ringkas,
        lampiran: lamp,
        _evidenceUrl: String(r['EvidenceUrl'] || '').trim(),
        _ref: rowId ? { sheet: SHEET_PUSAT.KEGIATAN_DIREKTORAT, rowId: rowId } : null,
        _detail: [
          ['Judul Kegiatan', judul],
          ['Tanggal Pelaksanaan', _rcFmtDateLabel(tglYmd)],
          ['Pihak Hadir', hadir],
          ['Notula & Arahan', deskFull],
          ['Dicatat Pada', _rcFmtDateLabel(r['Timestamp'])]
        ]
      });
    }
  });

  var endMonths = Math.max(1, ctx.range.endDate.getMonth() + 1);
  var rataBulan = _rcRound(ytdCount / endMonths, 1);
  var tanpaLamp = inRangeRows.length - denganLampiran;

  var findings = [];
  findings.push({ tone: 'info', text: inRangeRows.length + ' kegiatan tercatat pada periode ini' });
  if (tanpaLamp > 0) {
    findings.push({ tone: 'warn', text: tanpaLamp + ' kegiatan belum memiliki lampiran dokumentasi' });
  } else if (inRangeRows.length > 0) {
    findings.push({ tone: 'ok', text: 'Seluruh kegiatan periode ini telah dilengkapi lampiran dokumentasi' });
  }

  var lim = _rcLimitRows(inRangeRows, function (a, b) { return b.tanggal.localeCompare(a.tanggal); });

  return {
    title: 'Rincian Kegiatan Direktorat',
    source: { label: 'Pusat', tone: 'pusat', connected: true, note: '' },
    summary: [
      { label: 'Kegiatan Tahun Berjalan', value: ytdCount, fmt: 'num', sub: 'Akumulasi tahun ' + ctx.year, tone: 'pusat' },
      { label: 'Kegiatan Periode Ini', value: inRangeRows.length, fmt: 'num', sub: ctx.periodeLabel, tone: 'pusat' },
      { label: 'Rata-rata per Bulan', value: _dashFmtDecId(rataBulan, 1), fmt: 'text', sub: 'Laju agenda ' + endMonths + ' bulan', tone: 'info' },
      { label: 'Dengan Lampiran', value: denganLampiran, fmt: 'num', sub: _dashFmtDecId(_rcPct(denganLampiran, inRangeRows.length, 1), 1) + '% periode ini', tone: tanpaLamp > 0 ? 'warn' : 'ok' }
    ],
    findings: _rcSortFindings(findings),
    charts: [{
      id: 'keg-bulan',
      title: 'Jumlah Kegiatan per Bulan',
      type: 'bar',
      fmt: 'num',
      labels: ctx.months.map(_rcMonthLabel),
      datasets: [{
        label: 'Kegiatan',
        data: ctx.months.map(function (m) { return monthCounts[m] || 0; }),
        tone: 'primary'
      }]
    }],
    sections: [{
      id: 'kegiatan',
      title: 'Agenda & Notula Direktorat',
      desc: 'Klik baris untuk membaca notula lengkap dan melihat lampiran berkas',
      columns: [
        { key: 'tanggal', label: 'Tanggal', type: 'date', align: 'left' },
        { key: 'judul', label: 'Judul Kegiatan', type: 'text', align: 'left' },
        { key: 'hadir', label: 'Pihak Hadir', type: 'text', align: 'left' },
        { key: 'ringkas', label: 'Ringkasan Notula', type: 'text', align: 'left' },
        { key: 'lampiran', label: 'Lampiran', type: 'num', align: 'right' }
      ],
      rows: lim.rows,
      filters: [],
      defaultSort: { key: 'tanggal', dir: 'desc' },
      searchKeys: ['judul', 'hadir', 'ringkas'],
      exportName: 'rincian-kegiatan-direktorat',
      truncated: lim.truncated,
      totalRows: lim.totalRows
    }],
    matrix: null
  };
}

// ===========================================================================
// 7. DOMAIN KEPATUHAN LAPOR (7 DIVISI x 8 MINGGU TERAKHIR)
// ===========================================================================

function _rcKepatuhan(ctx) {
  var targetW = RC_THRESHOLD.KEPATUHAN_MINGGU;
  var weekKeys = [];
  var seenW = {};
  var probe = new Date(ctx.today.getTime());
  for (var step = 0; step < 30 && weekKeys.length < targetW; step++) {
    var p = dateToPeriode(probe);
    if (!seenW[p]) {
      seenW[p] = true;
      weekKeys.push(p);
    }
    probe.setDate(probe.getDate() - 7);
  }
  weekKeys.sort();

  var cols = weekKeys.map(function (pk) {
    return { key: pk, label: _rcPeriodeShort(pk), range: periodeToDateRange(pk) };
  });

  // Tarik baris SIKAP & Nakhoda
  var tuRes = _rcReadSatCached([PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID], SHEET_SIKAP.TATA_USAHA, true);
  var sikapConn = !!(tuRes.connected || tuRes.ssId);

  var nakKeys = [PROP_KEY.NAKHODA_SS_ID, PROP_KEY.AWAK_SS_ID];
  var aknRes = _rcReadSatCached(nakKeys, SHEET_NAKHODA.PENGAWAKAN_AKN, true);
  var kegRes = _rcReadSatCached(nakKeys, SHEET_NAKHODA.PENGAWAKAN_KEGIATAN, true);
  var kfmRes = _rcReadSatCached(nakKeys, SHEET_NAKHODA.KONFIRMASI_MINGGUAN, true);
  var nakhodaConn = !!(aknRes.connected || aknRes.ssId);
  var nakhodaRows = [].concat(aknRes.rows || [], kegRes.rows || [], kfmRes.rows || []);

  var opKeys = [PROP_KEY.OPERASI_SS_ID];
  var opKapalRes = _rcReadSatCached(opKeys, SHEET_OPERASI.DATA_KAPAL, false);
  var opRumponRes = _rcReadSatCached(opKeys, SHEET_OPERASI.DATA_RUMPON, false);
  var opJadwalRes = _rcReadSatCached(opKeys, SHEET_OPERASI.JADWAL_OPERASI, false);
  var opConn = !!(opKapalRes.connected || opKapalRes.ssId);
  var opRows = [].concat(opKapalRes.rows || [], opRumponRes.rows || [], opJadwalRes.rows || []).map(function (r) {
    var dtOp = _rcOpDate(r['TANGGAL_PEMERIKSAAN'] || r['TANGGAL_OPERASI'] || r['CREATED_AT']);
    return { Timestamp: dtOp || r['Timestamp'] || '' };
  });

  var defs = [
    { label: 'Tata Usaha', satelit: 'SIKAP', connected: sikapConn, rows: tuRes.rows || [] },
    { label: 'Operasi', satelit: 'Operasi', connected: opConn, rows: opRows },
    { label: 'Intelijen', satelit: 'Intelijen', connected: false, rows: [] },
    { label: 'Pelayanan SPKP', satelit: 'SPKP', connected: false, rows: [] },
    { label: 'Perawatan', satelit: 'Siaga', connected: false, rows: [] },
    { label: 'Logistik', satelit: 'Sistik', connected: false, rows: [] },
    { label: 'Pengawakan', satelit: 'Nakhoda', connected: nakhodaConn, rows: nakhodaRows }
  ];

  var divTerhubung = 0;
  var melaporMingguIni = 0;
  var totalOk = 0;
  var totalSlot = 0;
  var findings = [];
  var matrixRows = [];
  var tableRows = [];
  var notConnectedCount = 0;

  defs.forEach(function (d) {
    if (d.connected) divTerhubung++;
    else notConnectedCount++;

    var cells = cols.map(function (c) {
      if (!d.connected) return { state: 'off', text: 'Belum terhubung' };
      var hit = d.rows.some(function (r) {
        return c.range && typeof _aggRowInWeek === 'function' ? _aggRowInWeek(r, c.range) : false;
      });
      return hit ? { state: 'ok', text: 'Melapor' } : { state: 'miss', text: 'Tidak melapor' };
    });

    var latestTs = null;
    d.rows.forEach(function (r) {
      var dt = _rcDate(r['Timestamp']);
      if (dt && (!latestTs || dt.getTime() > latestTs.getTime())) latestTs = dt;
    });

    var okWeeks = cells.filter(function (c) { return c.state === 'ok'; }).length;
    if (d.connected) {
      totalOk += okWeeks;
      totalSlot += cols.length;
    }
    var lastCell = cells[cells.length - 1];
    if (lastCell && lastCell.state === 'ok') melaporMingguIni++;
    if (d.connected && lastCell && lastCell.state === 'miss') {
      findings.push({ tone: 'warn', text: d.label + ' belum melapor minggu ini' });
    }

    var pctDiv = d.connected ? _rcPct(okWeeks, cols.length, 1) : 0;
    var badge = !d.connected
      ? _rcBadge('Belum terhubung', 'neut')
      : (lastCell && lastCell.state === 'ok' ? _rcBadge('Melapor', 'ok') : _rcBadge('Belum melapor', 'warn'));

    matrixRows.push({ label: d.label, connected: d.connected, cells: cells });
    tableRows.push({
      _id: d.label,
      divisi: d.label,
      satelit: d.satelit,
      minggu: d.connected ? okWeeks : 0,
      pct: pctDiv,
      terakhir: _rcYmd(latestTs),
      status: badge,
      _detail: [
        ['Divisi', d.label],
        ['Aplikasi Unit', d.satelit],
        ['Status Koneksi', d.connected ? 'Terhubung' : 'Belum terhubung'],
        ['Minggu Melapor (8 Minggu)', d.connected ? (okWeeks + ' / ' + cols.length) : '\u2014'],
        ['Kepatuhan', d.connected ? (_dashFmtDecId(pctDiv, 1) + '%') : '\u2014'],
        ['Laporan Terakhir', _rcFmtDateLabel(latestTs)]
      ]
    });
  });

  if (notConnectedCount > 0) {
    findings.push({ tone: 'info', text: notConnectedCount + ' divisi menunggu integrasi sumber data unit' });
  }

  var patuhPct = totalSlot > 0 ? _rcPct(totalOk, totalSlot, 1) : 0;

  return {
    title: 'Rincian Kepatuhan Lapor',
    source: { label: 'Sumber Data Unit', tone: 'radar', connected: true, note: '' },
    summary: [
      { label: 'Divisi Terhubung', value: divTerhubung + ' / ' + defs.length, fmt: 'text', sub: 'Aplikasi unit aktif terintegrasi', tone: 'primary' },
      { label: 'Melapor Minggu Ini', value: melaporMingguIni + ' / ' + divTerhubung, fmt: 'text', sub: 'Dari divisi yang terhubung', tone: melaporMingguIni === divTerhubung ? 'ok' : 'warn' },
      { label: 'Kepatuhan 8 Minggu', value: patuhPct, fmt: 'pct', sub: totalOk + ' dari ' + totalSlot + ' jadwal', tone: patuhPct >= 85 ? 'ok' : 'warn' },
      { label: 'Menunggu Integrasi', value: notConnectedCount, fmt: 'num', sub: 'Divisi belum terhubung', tone: 'neut' }
    ],
    findings: _rcSortFindings(findings),
    charts: [],
    sections: [{
      id: 'rekap',
      title: 'Rekap Kepatuhan per Divisi',
      desc: 'Tingkat ketepatan laporan mingguan setiap unit kerja dalam 8 minggu terakhir',
      columns: [
        { key: 'divisi', label: 'Divisi', type: 'text', align: 'left' },
        { key: 'satelit', label: 'Aplikasi Unit', type: 'text', align: 'left' },
        { key: 'minggu', label: 'Minggu Melapor', type: 'num', align: 'right' },
        { key: 'pct', label: 'Kepatuhan', type: 'pct', align: 'right' },
        { key: 'terakhir', label: 'Laporan Terakhir', type: 'date', align: 'left' },
        { key: 'status', label: 'Minggu Ini', type: 'badge', align: 'center' }
      ],
      rows: tableRows,
      filters: [],
      defaultSort: { key: 'pct', dir: 'desc' },
      searchKeys: ['divisi', 'satelit'],
      exportName: 'rincian-kepatuhan-lapor',
      truncated: false,
      totalRows: tableRows.length
    }],
    matrix: {
      cols: cols.map(function (c) { return { key: c.key, label: c.label }; }),
      rows: matrixRows
    }
  };
}
