/**
 * tests/cache_warmer.test.js
 * Priority #2 (R-3 & R-8b) Verification Suite:
 *   1. _aggCachePutChunked & _aggCacheGetChunked (> 180 KB payload chunking & lossless read)
 *   2. Tier-2 Cache_Snapshot_Ikhtisar write/read fallback when RAM CacheService is empty,
 *      plus invalidation via _aggSnapshotClear / radar_triggerSyncNow
 *   3. _rcReadSatCached shared satellite cache & version bump invalidation
 *   4. radar_setWarmCacheTrigger (SUPERADMIN RBAC, 15-min trigger lifecycle) & radar_scheduledWarmCache
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function createCacheWarmerSandbox() {
  const propsStore = new Map();
  const cacheStore = new Map();
  const spreadsheets = new Map();
  const triggers = [];
  const auditLogs = [];
  let seq = 1;
  let satReadCalls = 0;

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
          for (let c = 0; c < numCols; c++) {
            sheetData[ri][col - 1 + c] = '';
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
          if (data[r] && data[r].some((v) => v !== '' && v !== null && v !== undefined)) {
            last = r + 1;
          }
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

  const pusatSs = makeSpreadsheet('SS-PUSAT-CACHE-01', 'RadarPOA_Pusat_DB');
  propsStore.set('PUSAT_SS_ID', 'SS-PUSAT-CACHE-01');
  propsStore.set('MASTER_SS_ID', 'SS-PUSAT-CACHE-01');
  propsStore.set('LOG_SS_ID', 'SS-PUSAT-CACHE-01');
  propsStore.set('SIKAP_SS_ID', 'SS-SIKAP-CACHE-01');

  const sikapSs = makeSpreadsheet('SS-SIKAP-CACHE-01', 'RadarPOA_SIKAP_DB');
  const tuSheet = sikapSs.insertSheet('TX_TataUsaha');
  tuSheet.getRange(1, 1, 2, 16).setValues([
    ['RowID', 'DivisiID', 'Periode', 'SubmittedBy', 'Timestamp', 'Status', 'SupersedesRowID', 'VoidReason', 'VoidedBy', 'VoidedAt',
     'PaguReguler', 'PaguABT', 'RealisasiSP2D_Reguler_Minggu', 'RealisasiSP2D_ABT_Minggu', 'RealisasiAkrual_Reguler_Minggu', 'RealisasiAkrual_ABT_Minggu'],
    ['TU-01', 'DIV-TU', '2026-W49', 'USR-1', new Date('2026-12-05T10:00:00Z'), 'ACTIVE', '', '', '', '',
     50000000000, 10000000000, 35000000000, 5000000000, 36000000000, 5200000000]
  ]);

  const pktSheet = sikapSs.insertSheet('TX_Paket_Progres');
  pktSheet.getRange(1, 1, 2, 19).setValues([
    ['RowID', 'DivisiID', 'Periode', 'SubmittedBy', 'Timestamp', 'Status', 'SupersedesRowID', 'VoidReason', 'VoidedBy', 'VoidedAt',
     'PaketID', 'NamaPaket', 'PPK', 'PIC_Kontrak', 'TahapPekerjaan', 'ProgresFisikPct', 'NilaiKontrak', 'RealisasiKeuangan', 'TglTargetBAST'],
    ['PKT-01', 'DIV-TU', '2026-W49', 'USR-1', new Date('2026-12-05T10:00:00Z'), 'ACTIVE', '', '', '', '',
     'PKT-1', 'Pengadaan Radar', 'PPK 1', 'Pak Hamzah', 'PELAKSANAAN', 80, 1000000000, 800000000, '2026-12-15']
  ]);

  const sandbox = {
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN,
    Logger: { log() {} },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest() { return [1, 2, 3]; },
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
          put: (k, v) => {
            if (String(v).length > 100 * 1024) {
              throw new Error('Argument too large: value');
            }
            cacheStore.set(k, String(v));
          },
          getAll: (keys) => {
            const out = {};
            keys.forEach((k) => { if (cacheStore.has(k)) out[k] = cacheStore.get(k); });
            return out;
          },
          putAll: (map) => {
            Object.keys(map).forEach((k) => {
              if (String(map[k]).length > 100 * 1024) {
                throw new Error('Argument too large: value');
              }
              cacheStore.set(k, String(map[k]));
            });
          }
        };
      }
    },
    LockService: {
      getScriptLock() {
        return {
          tryLock() { return true; },
          waitLock() {},
          releaseLock() {}
        };
      }
    },
    SpreadsheetApp: {
      openById(id) {
        const ss = spreadsheets.get(id);
        if (!ss) throw new Error('Spreadsheet not found: ' + id);
        return ss;
      },
      create(name) {
        return makeSpreadsheet('SS-NEW-' + (seq++), name);
      }
    },
    ScriptApp: {
      getProjectTriggers() { return triggers.slice(); },
      deleteTrigger(tr) {
        const idx = triggers.indexOf(tr);
        if (idx !== -1) triggers.splice(idx, 1);
      },
      newTrigger(fnName) {
        return {
          timeBased() {
            return {
              everyMinutes(m) {
                return {
                  create() {
                    const id = 'TRG-' + (seq++);
                    const trg = {
                      getUniqueId: () => id,
                      getHandlerFunction: () => fnName,
                      intervalMinutes: m
                    };
                    triggers.push(trg);
                    return trg;
                  }
                };
              }
            };
          }
        };
      }
    },
    _requireSession(token) {
      if (token === 'TOK-ADMIN') return { userId: 'USR-SA', role: 'SUPERADMIN', status: 'APPROVED' };
      if (token === 'TOK-KADIV') return { userId: 'USR-KD', role: 'KADIV', status: 'APPROVED', divisiId: 'DIV-OPS' };
      throw new Error('UNAUTHORIZED');
    },
    _dashAssertApproved(token) {
      return sandbox._requireSession(token);
    },
    logAudit(uid, aksi, sheet, rowId, alasan) {
      auditLogs.push({ uid, aksi, sheet, rowId, alasan });
    },
    _auditLog(uid, aksi, sheet, rowId, alasan) {
      auditLogs.push({ uid, aksi, sheet, rowId, alasan });
    },
    bumpTxVersion() { return '2'; },
    withLock(fn) { return fn(); },
    _revokeUserSessions() {}
  };

  vm.createContext(sandbox);
  [
    'utils/Constants.js',
    'utils/DateUtil.js',
    'data/SheetAccess.js',
    'services/AggregatorService.js',
    'services/RincianService.js',
    'services/AdminService.js'
  ].forEach((rel) => {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  });

  // Wrap readSatelliteRows to count underlying satellite reads
  const origReadSat = sandbox.readSatelliteRows;
  sandbox.readSatelliteRows = function (keys, sheetName, activeOnly) {
    satReadCalls++;
    return origReadSat.call(this, keys, sheetName, activeOnly);
  };

  return {
    vm: sandbox,
    cacheStore,
    propsStore,
    pusatSs,
    triggers,
    auditLogs,
    getSatReadCalls: () => satReadCalls,
    resetSatReadCalls: () => { satReadCalls = 0; }
  };
}

test('1. _aggCachePutChunked handles > 180 KB payloads across multiple chunks', () => {
  const sb = createCacheWarmerSandbox();
  const largePayload = {
    meta: { fromCache: false },
    blob: 'X'.repeat(185000)
  };
  const chunks = sb.vm._aggCachePutChunked('TEST_LARGE_KEY', largePayload, 900);
  assert.equal(chunks, 3);
  assert.equal(sb.cacheStore.get('TEST_LARGE_KEY_n'), '3');

  const restored = sb.vm._aggCacheGetChunked('TEST_LARGE_KEY');
  assert.ok(restored);
  assert.equal(restored.blob.length, 185000);
  assert.equal(restored.blob, largePayload.blob);
});

test('2. Tier-2 Cache_Snapshot_Ikhtisar fallback works when RAM cache is empty and clears on sync', () => {
  const sb = createCacheWarmerSandbox();
  const now = new Date();
  const f = { mode: 'monthly', month: now.getMonth() + 1, year: now.getFullYear() };

  // Tier 3 full fetch populates both Tier 1 and Tier 2
  const first = sb.vm.agg_collectAll(f, false);
  assert.equal(first.meta.fromCache, false);
  assert.equal(first.meta.cacheTier, 3);
  assert.equal(first.sikap.anggaran.paguTotal, 60000000000);

  // Tier 1 RAM hit
  const second = sb.vm.agg_collectAll(f, false);
  assert.equal(second.meta.fromCache, true);
  assert.equal(second.meta.cacheTier, 1);

  // Evict RAM CacheService (keeping only version keys empty = default '0', and sheet snapshot intact)
  sb.cacheStore.clear();
  sb.resetSatReadCalls();

  // Tier 2 Sheet Snapshot fallback — must NOT call readSatelliteRows
  const third = sb.vm.agg_collectAll(f, false);
  assert.equal(third.meta.fromCache, true);
  assert.equal(third.meta.cacheTier, 2);
  assert.equal(third.sikap.anggaran.paguTotal, 60000000000);
  assert.equal(sb.getSatReadCalls(), 0);

  // Tier 2 also re-warmed Tier 1
  const fourth = sb.vm.agg_collectAll(f, false);
  assert.equal(fourth.meta.cacheTier, 1);

  // Clear Tier 2 snapshot & bump version via _aggSnapshotClear
  sb.cacheStore.clear();
  sb.vm._aggSnapshotClear();
  const fifth = sb.vm.agg_collectAll(f, false);
  assert.equal(fifth.meta.cacheTier, 3);
  assert.ok(sb.getSatReadCalls() > 0);
});

test('3. _rcReadSatCached caches satellite reads across calls and invalidates on version bump', () => {
  const sb = createCacheWarmerSandbox();
  sb.resetSatReadCalls();

  const keys = ['SIKAP_SS_ID', 'TU_SS_ID'];
  const r1 = sb.vm._rcReadSatCached(keys, 'TX_Paket_Progres', true);
  assert.equal(r1.connected, true);
  assert.equal(r1.rows.length, 1);
  assert.equal(sb.getSatReadCalls(), 1);

  // Second read hits in-memory/CacheService without calling readSatelliteRows
  const r2 = sb.vm._rcReadSatCached(keys, 'TX_Paket_Progres', true);
  assert.equal(r2.rows.length, 1);
  assert.equal(sb.getSatReadCalls(), 1);

  // Version bump invalidates cached satellite read
  sb.vm._aggBumpVersion();
  sb.vm._RC_EXEC_SAT_MEM = {};
  const r3 = sb.vm._rcReadSatCached(keys, 'TX_Paket_Progres', true);
  assert.equal(r3.rows.length, 1);
  assert.equal(sb.getSatReadCalls(), 2);
});

test('4. Pre-Warmer trigger lifecycle & RBAC + AdminService snapshot', () => {
  const sb = createCacheWarmerSandbox();

  // Non-SUPERADMIN must be rejected
  const denied = sb.vm.radar_setWarmCacheTrigger('TOK-KADIV', true);
  assert.equal(denied.success, false);
  assert.match(denied.error, /FORBIDDEN/);

  // SUPERADMIN enables 15-min trigger
  const en = sb.vm.radar_setWarmCacheTrigger('TOK-ADMIN', true);
  assert.equal(en.success, true);
  assert.equal(en.data.aktif, true);
  assert.equal(sb.triggers.length, 1);
  assert.equal(sb.triggers[0].intervalMinutes, 15);

  // Scheduled warm cache updates lastRunAt and warms domains
  const warmRes = sb.vm.radar_scheduledWarmCache();
  assert.equal(warmRes.success, true);
  assert.ok(warmRes.lastRunAt);
  assert.ok(Array.isArray(warmRes.warmedDomains));

  // AdminService exposes warmCacheTrigger
  const cfg = sb.vm.admin_getSatelliteConfig('TOK-ADMIN');
  assert.equal(cfg.success, true);
  assert.equal(cfg.data.warmCacheTrigger.aktif, true);
  assert.ok(cfg.data.warmCacheTrigger.lastRunAt);

  // Disable trigger
  const dis = sb.vm.radar_setWarmCacheTrigger('TOK-ADMIN', false);
  assert.equal(dis.success, true);
  assert.equal(dis.data.aktif, false);
  assert.equal(sb.triggers.length, 0);
});
