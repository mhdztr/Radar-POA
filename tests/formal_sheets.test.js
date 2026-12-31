/**
 * tests/formal_sheets.test.js
 * Integration Test Suite (Node VM Sandbox):
 *   - `applyFormalSheetFormatting()` & `formatFormalSheets()` pada 4 sheet inti
 *     (#0E1722 header 34px, frozen 1, zebra banding 26px, format `@`/`#,##0`/`0.00`/`yyyy-mm-dd`)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TEST_PWD = 'fixture-' + crypto.randomBytes(6).toString('hex');

function createGasSandbox() {
  const propsStore = new Map([['INIT_DEFAULT_PASSWORD', TEST_PWD]]);
  const cacheStore = new Map();
  const spreadsheets = new Map();
  const logs = [];
  let seq = 1;

  function makeRange(sheetData, styleMeta, row, col, numRows = 1, numCols = 1) {
    return {
      getValues() {
        const out = [];
        for (let r = 0; r < numRows; r++) {
          const srcRow = sheetData[row - 1 + r] || [];
          const rowOut = [];
          for (let c = 0; c < numCols; c++) {
            const val = srcRow[col - 1 + c];
            rowOut.push(val === undefined ? '' : val);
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
      setValue(val) {
        const ri = row - 1;
        while (sheetData.length <= ri) sheetData.push([]);
        sheetData[ri][col - 1] = val;
        return this;
      },
      setFontWeight(v) {
        styleMeta.cellStyles.push({ row, col, numRows, numCols, fontWeight: v });
        if (row === 1) styleMeta.headerFontWeight = v;
        return this;
      },
      setBackground(v) {
        for (let r = row; r < row + numRows; r++) styleMeta.rowBackgrounds.set(r, v);
        if (row === 1) styleMeta.headerBg = v;
        return this;
      },
      setFontColor(v) {
        if (row === 1) styleMeta.headerFontColor = v;
        return this;
      },
      setVerticalAlignment(v) {
        if (row === 1) styleMeta.headerVAlign = v;
        else styleMeta.dataVAlign = v;
        return this;
      },
      setNumberFormat(v) {
        for (let c = col; c < col + numCols; c++) styleMeta.colFormats.set(c, v);
        return this;
      }
    };
  }

  function makeSheet(name) {
    const data = [];
    const styleMeta = {
      headerBg: null,
      headerFontColor: null,
      headerFontWeight: null,
      headerVAlign: null,
      dataVAlign: null,
      frozenRows: 0,
      rowHeights: new Map(),
      rowBackgrounds: new Map(),
      colFormats: new Map(),
      autoResizedCols: new Set(),
      cellStyles: []
    };
    return {
      getName() { return name; },
      getLastRow() { return data.length; },
      getLastColumn() { return data[0] ? data[0].length : 0; },
      getDataRange() {
        const rows = Math.max(data.length, 1);
        const cols = Math.max(data[0] ? data[0].length : 1, 1);
        return makeRange(data, styleMeta, 1, 1, rows, cols);
      },
      getRange(r, c, nr = 1, nc = 1) {
        return makeRange(data, styleMeta, r, c, nr, nc);
      },
      appendRow(arr) { data.push(arr.slice()); },
      setFrozenRows(n) { styleMeta.frozenRows = n; return this; },
      setRowHeight(r, h) { styleMeta.rowHeights.set(r, h); return this; },
      autoResizeColumn(c) { styleMeta.autoResizedCols.add(c); return this; },
      insertColumnAfter(col) {
        for (let r = 0; r < data.length; r++) data[r].splice(col, 0, '');
      },
      _raw: data,
      _style: styleMeta
    };
  }

  function makeSpreadsheet(id, name) {
    const sheets = [makeSheet('Sheet1')];
    return {
      getId() { return id; },
      getName() { return name; },
      getSheets() { return sheets.slice(); },
      getSheetByName(n) { return sheets.find((s) => s.getName() === n) || null; },
      insertSheet(n) {
        const s = makeSheet(n);
        sheets.push(s);
        return s;
      },
      deleteSheet(s) {
        const idx = sheets.indexOf(s);
        if (idx !== -1) sheets.splice(idx, 1);
      }
    };
  }

  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Error,
    SpreadsheetApp: {
      create(name) {
        const id = 'SS-' + (seq++);
        const ss = makeSpreadsheet(id, name);
        spreadsheets.set(id, ss);
        return ss;
      },
      openById(id) {
        const ss = spreadsheets.get(id);
        if (!ss) throw new Error('Spreadsheet does not exist or not found: ' + id);
        return ss;
      },
      flush() { }
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(k) { return propsStore.has(k) ? propsStore.get(k) : null; },
          setProperty(k, v) { propsStore.set(k, String(v)); },
          deleteProperty(k) { propsStore.delete(k); },
          getProperties() { return Object.fromEntries(propsStore.entries()); }
        };
      }
    },
    CacheService: {
      getScriptCache() {
        return {
          get(k) { return cacheStore.has(k) ? cacheStore.get(k) : null; },
          put(k, v) { cacheStore.set(k, String(v)); },
          remove(k) { cacheStore.delete(k); }
        };
      }
    },
    LockService: {
      getScriptLock() { return { waitLock() { }, releaseLock() { } }; }
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      getUuid() { return crypto.randomUUID(); },
      computeDigest(_alg, input) {
        const buf = crypto.createHash('sha256').update(String(input), 'utf8').digest();
        return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
      },
      formatDate(d) {
        const dt = d instanceof Date ? d : new Date(d);
        const m = dt.getMonth() + 1;
        const day = dt.getDate();
        return dt.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
      }
    },
    Logger: { log(msg) { logs.push(String(msg)); } },
    MailApp: { sendEmail() { } },
    _inspect: { propsStore, cacheStore, spreadsheets, logs }
  };

  vm.createContext(sandbox);
  const files = [
    'utils/Constants.js',
    'utils/DateUtil.js',
    'utils/Lock.js',
    'data/SheetAccess.js',
    'services/AuthService.js',
    'services/AggregatorService.js',
    'services/DashboardService.js',
    'services/EvidenceService.js',
    'services/KegiatanDirektoratService.js',
    'Code.js'
  ];
  for (const rel of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  return sandbox;
}

function login(sb, email, password) {
  const res = sb.auth_login({ identifier: email, password });
  assert.equal(res.success, true, res.error);
  return res.data.token;
}

test('applyFormalSheetFormatting formats headers, zebra rows, row heights, & column formats across 4 core sheets', () => {
  const sb = createGasSandbox();
  sb.setup_seedSuperadmin();
  const tokSA = login(sb, 'superadmin@radarpoa.go.id', TEST_PWD);

  sb.kegiatanDirektorat_submit(tokSA, {
    judul: 'Rakor Format Sheet Formal', tanggal: '2026-06-14', deskripsi: 'Cek styling 4 sheet inti.'
  });

  const formattedNames = Array.from(sb.formatFormalSheets());
  assert.deepEqual(formattedNames, [
    'TX_KegiatanDirektorat',
    'Audit_Log',
    'Users',
    'Kapal'
  ]);

  const checkSheetFormal = (sheet) => {
    assert.equal(sheet._style.headerBg, '#0E1722');
    assert.equal(sheet._style.headerFontColor, '#FFFFFF');
    assert.equal(sheet._style.headerFontWeight, 'bold');
    assert.equal(sheet._style.frozenRows, 1);
    assert.equal(sheet._style.rowHeights.get(1), 34);
    if (sheet.getLastRow() >= 2) {
      assert.equal(sheet._style.rowHeights.get(2), 26);
      assert.equal(sheet._style.rowBackgrounds.get(2), '#FFFFFF');
    }
    if (sheet.getLastRow() >= 3) {
      assert.equal(sheet._style.rowBackgrounds.get(3), '#F4F7F9');
    }
  };

  const kgdSheet = sb.openTransaksiSheet('TX_KegiatanDirektorat');
  const usersSheet = sb.openMasterSheet('Users');
  const auditSheet = sb.openLogSheet('Audit_Log');
  const kapalSheet = sb.openMasterSheet('Kapal');

  [kgdSheet, usersSheet, auditSheet, kapalSheet].forEach(checkSheetFormal);

  const nipIdx = usersSheet._raw[0].indexOf('NIP') + 1;
  assert.equal(usersSheet._style.colFormats.get(nipIdx), '@');

  const tglIdx = kgdSheet._raw[0].indexOf('Tanggal') + 1;
  assert.equal(kgdSheet._style.colFormats.get(tglIdx), 'yyyy-mm-dd');
});
