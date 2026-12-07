/**
 * tests/profil_armada.test.js
 * Verifikasi Opsi A — Integrasi Profil Armada Kapal Pengawas ke Master DB + Importer Excel (.xlsx):
 *   1. Ekstrak & parse 3 sheet asli (master_kapal: 32, spesifikasi_mesin: 34, data_overhaul: 34)
 *   2. Normalisasi ID kanonik, angka multi-format, label pangkalan (Permen KP 19/2026), & header typo
 *   3. Deteksi anomali overhaul (ORCA 01 47777>8916, HIU MACAN 05 199941, HIU MACAN 04 100025) & warning lintas sheet
 *   4. RBAC (tolak STAF/KADIV) & idempotensi impor berulang (tanpa duplikasi baris)
 *   5. dashboard_profilKapal pada KP-ORCA-01, KP-PAUS-01, & KP-BARAKUDA-01 + nol Date mentah + NDPrint
 *   6. Playwright E2E: #master-data modal impor + #profil-kapal spesifikasi lengkap & overhaul tanpa error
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
const XLSX_PATH = '/home/pinefeast/.gemini/antigravity/brain/1845d250-7e3f-43ed-8390-3176cb518add/.user_uploaded/media_1796617044335_637428ed.xlsx';

function extractRealWorkbookPayload() {
  const pyCode = `
import zipfile, xml.etree.ElementTree as ET, json, re

path = ${JSON.stringify(XLSX_PATH)}
ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}

def norm_key(h):
    return re.sub(r'\\s+', '_', str(h or '').strip().lower())

def col_to_idx(col):
    n = 0
    for ch in col:
        n = n * 26 + (ord(ch.upper()) - ord('A') + 1)
    return n - 1

with zipfile.ZipFile(path) as z:
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', ns):
            ss.append(''.join(t.text or '' for t in si.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t')))
    wb = ET.fromstring(z.read('xl/workbook.xml'))
    rels = {r.attrib['Id']: r.attrib['Target'] for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}

    def read_sheet(sheet_name, req_keys):
        for sh in wb.findall('.//m:sheet', ns):
            if sh.attrib['name'].strip().lower() != sheet_name:
                continue
            rid = sh.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
            sroot = ET.fromstring(z.read('xl/' + rels[rid].lstrip('/')))
            aoa = []
            for row in sroot.findall('.//m:sheetData/m:row', ns):
                cells = {}
                max_c = 0
                for c in row.findall('m:c', ns):
                    col = ''.join(ch for ch in c.attrib['r'] if ch.isalpha())
                    idx = col_to_idx(col)
                    max_c = max(max_c, idx)
                    t = c.attrib.get('t')
                    v = c.find('m:v', ns)
                    val = ''
                    if t == 's' and v is not None:
                        val = ss[int(v.text)]
                    elif t == 'inlineStr':
                        val = ''.join(x.text or '' for x in c.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t'))
                    elif v is not None and v.text is not None:
                        val = v.text
                    cells[idx] = val
                arr = [cells.get(i, '') for i in range(max_c + 1)]
                aoa.append(arr)
            hdr_idx = -1
            for r in range(min(6, len(aoa))):
                rk = [norm_key(x) for x in aoa[r]]
                if any(k in rk for k in req_keys):
                    hdr_idx = r
                    break
            if hdr_idx < 0:
                return []
            hdrs = [norm_key(x) for x in aoa[hdr_idx]]
            out = []
            for arr in aoa[hdr_idx + 1:]:
                obj = {}
                has_key = False
                for c_idx, key in enumerate(hdrs):
                    if not key:
                        continue
                    val = arr[c_idx] if c_idx < len(arr) else ''
                    obj[key] = val
                    if key in req_keys and str(val).strip() != '':
                        has_key = True
                if has_key:
                    out.append(obj)
            return out
        return []

    print(json.dumps({
        'fileName': 'Copy_of_PROFIL_ARMADA_KAPAL_PENGAWAS_KKP(2).xlsx',
        'masterKapal': read_sheet('master_kapal', ['nama_kapal', 'kapal_pengawas', 'nama']),
        'spesifikasiMesin': read_sheet('spesifikasi_mesin', ['kapal_pengawas', 'nama_kapal', 'nama']),
        'dataOverhaul': read_sheet('data_overhaul', ['kapal_pengawas', 'nama_kapal', 'nama'])
    }))
`;
  const raw = execFileSync('python3', ['-c', pyCode], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  return JSON.parse(raw);
}

function createArmadaSandbox() {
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
      clearContent() {
        for (let r = 0; r < numRows; r++) {
          const ri = row - 1 + r;
          if (!sheetData[ri]) continue;
          for (let c = 0; c < numCols; c++) sheetData[ri][col - 1 + c] = '';
        }
        return this;
      },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setFontColor() { return this; },
      setVerticalAlignment() { return this; },
      setNumberFormat() { return this; },
      setFrozenRows() {}
    };
  }

  function makeSheet(name) {
    const data = [];
    return {
      _data: data,
      getName() { return name; },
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
      getRange(r, c, nr, nc) { return makeRange(data, r, c, nr, nc); },
      getDataRange() {
        const lr = Math.max(1, this.getLastRow());
        const lc = Math.max(1, this.getLastColumn());
        return makeRange(data, 1, 1, lr, lc);
      },
      setFrozenRows() {},
      autoResizeColumns() {},
      appendRow(arr) {
        data.push(arr.slice());
      }
    };
  }

  function makeSpreadsheet(id, name) {
    const sheets = new Map();
    return {
      getId: () => id,
      getName: () => name,
      getSheets: () => Array.from(sheets.values()),
      getSheetByName: (n) => sheets.get(n) || null,
      insertSheet: (n) => {
        const s = makeSheet(n);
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

  const sandbox = {
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    RegExp,
    Error,
    parseFloat,
    parseInt,
    isNaN,
    Logger: { log() {} },
    Session: { getScriptTimeZone: () => 'Asia/Jakarta' },
    Utilities: {
      getUuid: () => 'abcd-1234-5678-90ef-' + (seq++),
      formatDate: (d, tz, fmt) => {
        const dt = d instanceof Date ? d : new Date(d);
        if (fmt === 'yyyy-MM-dd HH:mm:ss') return dt.toISOString().slice(0, 19).replace('T', ' ');
        return dt.toISOString().slice(0, 10);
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
        getAll: () => ({}),
        putAll: () => {}
      })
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
      create(name) {
        const s = makeSpreadsheet('SS-NEW-' + (seq++), name);
        spreadsheets.set(s.getId(), s);
        return s;
      },
      flush() {}
    },
    _getSession(token) {
      if (token === 'TOK-SA') return { userId: 'USR-SA', role: 'SUPERADMIN', status: 'APPROVED' };
      if (token === 'TOK-DIR') return { userId: 'USR-DIR', role: 'DIREKTUR', status: 'APPROVED' };
      if (token === 'TOK-KADIV') return { userId: 'USR-KD', role: 'KADIV', status: 'APPROVED', divisiId: 'DIV-OPS' };
      if (token === 'TOK-STAF') return { userId: 'USR-ST', role: 'STAF', status: 'APPROVED', divisiId: 'DIV-OPS' };
      return null;
    },
    _requireSession(token) {
      const s = sandbox._getSession(token);
      if (!s || s.status !== 'APPROVED') throw new Error('UNAUTHORIZED');
      return s;
    },
    _dashAssertApproved(token) {
      const s = sandbox._getSession(token);
      if (!s || s.status !== 'APPROVED') throw new Error('UNAUTHORIZED');
      return s;
    },
    assertScope(session, allowedRoles) {
      if (!session || allowedRoles.indexOf(session.role) === -1) {
        throw new Error('FORBIDDEN: Akses ditolak untuk peran ' + (session && session.role));
      }
    },
    withLock: (fn) => fn(),
    _seedOpsi() { return false; }
  };

  vm.createContext(sandbox);
  [
    'utils/Constants.js',
    'utils/DateUtil.js',
    'data/SheetAccess.js',
    'services/MasterDataService.js',
    'services/DashboardService.js'
  ].forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  });

  // Seed minimal Opsi KAPAL_JENIS
  const opsiSheet = sandbox.openMasterSheet(sandbox.SHEET_MASTER.OPSI);
  if (opsiSheet && opsiSheet.getLastRow() <= 1) {
    opsiSheet.getRange(2, 1, 2, 7).setValues([
      ['KAPAL_JENIS', 1, 'KAPAL_PUSAT', 'Kapal Pusat', true, 'SYSTEM', '2026-01-01'],
      ['KAPAL_JENIS', 2, 'KAPAL_UPT', 'Kapal UPT', true, 'SYSTEM', '2026-01-01']
    ]);
  }

  return { vm: sandbox, masterSs };
}

function assertNoRawDate(val, pathStr = 'root') {
  assert.equal(val instanceof Date, false, 'Raw Date object forbidden at ' + pathStr);
  if (Array.isArray(val)) {
    val.forEach((v, idx) => assertNoRawDate(v, `${pathStr}[${idx}]`));
  } else if (val && typeof val === 'object') {
    Object.keys(val).forEach((k) => assertNoRawDate(val[k], `${pathStr}.${k}`));
  }
}

test('1 & 2. Ekstrak workbook asli + impor armada menormalisasi ID, angka multi-format, dan label pangkalan', () => {
  const payload = extractRealWorkbookPayload();
  assert.equal(payload.masterKapal.length, 32);
  assert.equal(payload.spesifikasiMesin.length, 34);
  assert.equal(payload.dataOverhaul.length, 34);

  const sb = createArmadaSandbox();

  // RBAC check: STAF & KADIV harus ditolak
  const deniedStaf = sb.vm.master_importProfilArmada('TOK-STAF', payload);
  assert.equal(deniedStaf.success, false);
  assert.match(deniedStaf.error, /FORBIDDEN/);
  const deniedKadiv = sb.vm.master_importProfilArmada('TOK-KADIV', payload);
  assert.equal(deniedKadiv.success, false);
  assert.match(deniedKadiv.error, /FORBIDDEN/);

  // SUPERADMIN import 1st time
  const res1 = sb.vm.master_importProfilArmada('TOK-SA', payload);
  assert.equal(res1.success, true, res1.error);
  assertNoRawDate(res1, 'importRes1');
  assert.equal(res1.summary.mesinUpserted, 34);
  assert.equal(res1.summary.overhaulUpserted, 34);
  assert.equal(res1.summary.kapalUpdated + res1.summary.kapalCreated, 32);

  // Verify canonical mapping & number parsing in master_getKapalList
  const listRes = sb.vm.master_getKapalList('TOK-DIR');
  assert.equal(listRes.success, true);
  assert.equal(listRes.data.length, 34); // 34 kapal master (32 terisi spek + Barakuda 01 & 02 dari ensure34)
  const byId = Object.fromEntries(listRes.data.map((k) => [k.kapalId, k]));

  assert.equal(byId['KP-ORCA-01'].kapasitasBbmLiter, 138000);
  assert.equal(byId['KP-ORCA-01'].konsumsiBbmLiterJam, 1098.56);
  assert.equal(byId['KP-ORCA-01'].jumlahAbk, 24);
  assert.equal(byId['KP-ORCA-01'].tahunPembuatan, 2016);

  assert.equal(byId['KP-HIU-MACAN-05'].konsumsiBbmLiterJam, 567.36);
  assert.equal(byId['KP-HM-TUTUL-01'].hasProfilLengkap, true);
  assert.equal(byId['KP-AKAR-BAHAR-01'].panjangMeter, 15.54);
  assert.equal(byId['KP-PAUS-01'].kapasitasBbmLiter, 65000);

  // Pangkalan label normalization: Stasiun PSDKP CIlacap -> Pangkalan PSDKP Cilacap
  assert.equal(byId['KP-HIU-04'].kendaliOperasi, 'Pangkalan PSDKP Cilacap');
  assert.equal(byId['KP-HIU-MACAN-04'].kendaliOperasi, 'Pangkalan PSDKP Cilacap');
});

test('3 & 4. Deteksi anomali overhaul, warning lintas sheet, & idempotensi impor ke-2', () => {
  const payload = extractRealWorkbookPayload();
  const sb = createArmadaSandbox();

  const res1 = sb.vm.master_importProfilArmada('TOK-SA', payload);
  assert.equal(res1.success, true);

  // Cross-sheet warnings: Barakuda 01/02 belum di master_kapal & Paus 01 beda penanggung jawab
  const warnText = res1.summary.warnings.join(' | ');
  assert.match(warnText, /BARAKUDA 01/);
  assert.match(warnText, /BARAKUDA 02/);
  assert.match(warnText, /PAUS 01/);

  // Overhaul anomalies: ORCA 01 (47777 > 8916), HIU MACAN 05 (199941), HIU MACAN 04 (100025)
  const anomText = res1.summary.anomalies.join(' | ');
  assert.match(anomText, /ORCA 01.*47777.*8916/);
  assert.match(anomText, /HIU MACAN 05.*199941/);
  assert.match(anomText, /HIU MACAN 04.*100025/);

  // Idempotency: importing a 2nd time must NOT duplicate rows
  const kapalSheet = sb.masterSs.getSheetByName('Kapal');
  const mesinSheet = sb.masterSs.getSheetByName('Master_Kapal_Mesin');
  const ohSheet = sb.masterSs.getSheetByName('TX_Kapal_Overhaul');
  const r1 = [kapalSheet.getLastRow(), mesinSheet.getLastRow(), ohSheet.getLastRow()];

  const res2 = sb.vm.master_importProfilArmada('TOK-DIR', payload);
  assert.equal(res2.success, true);
  assert.equal(res2.summary.kapalCreated, 0);
  const r2 = [kapalSheet.getLastRow(), mesinSheet.getLastRow(), ohSheet.getLastRow()];
  assert.deepEqual(r2, r1);
});

test('5. dashboard_profilKapal & NDPrint untuk KP-ORCA-01, KP-PAUS-01, & KP-BARAKUDA-01', () => {
  const payload = extractRealWorkbookPayload();
  const sb = createArmadaSandbox();
  assert.equal(sb.vm.master_importProfilArmada('TOK-SA', payload).success, true);

  const orca = sb.vm.dashboard_profilKapal('TOK-DIR', { kapalId: 'KP-ORCA-01' });
  assert.equal(orca.success, true, orca.error);
  assertNoRawDate(orca.data, 'orca');
  assert.equal(orca.data.kapal.material, 'HTS-Aluminium');
  assert.equal(orca.data.kapal.tahunPembuatan, 2016);
  assert.ok(orca.data.summary.estimasiEnduranceJam > 120);
  assert.equal(orca.data.spesifikasiMesin.merkMesinUtama, 'MTU 16V4000 M73');
  assert.equal(orca.data.dataOverhaul.unitMesin.length, 6);
  const utamaKiri = orca.data.dataOverhaul.unitMesin.find((u) => u.unit === 'Mesin Utama Kiri');
  assert.equal(utamaKiri.statusOverhaul, 'PERLU_VERIFIKASI');
  assert.match(orca.data.dataOverhaul.anomaliCatatan, /47777/);

  const paus = sb.vm.dashboard_profilKapal('TOK-DIR', { kapalId: 'KP-PAUS-01' });
  assert.equal(paus.success, true);
  assertNoRawDate(paus.data, 'paus');
  assert.match(paus.data.kapal.kapasitasBbmTeks, /Tangki Operasional/);
  assert.match(paus.data.kapal.kapasitasBbmTeks, /Tangki Kargo/);

  const barakuda = sb.vm.dashboard_profilKapal('TOK-DIR', { kapalId: 'KP-BARAKUDA-01' });
  assert.equal(barakuda.success, true);
  assertNoRawDate(barakuda.data, 'barakuda');
  assert.equal(barakuda.data.spesifikasiMesin.penanggungJawab, 'DIT. POA');
  assert.ok(barakuda.data.dataOverhaul.unitMesin.length >= 4);

  // Verify NDPrint _buildProfilKapalSpec on ORCA 01
  const printHtml = fs.readFileSync(path.join(ROOT, 'html/Script_Print.html'), 'utf8');
  const scriptMatch = printHtml.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  const printVm = {
    console,
    _PK_DATA: orca.data,
    APP: { filter: { mode: 'monthly', month: 9, year: 2026 }, user: { role: 'DIREKTUR', nama: 'Direktur' } },
    _rcCanAccess: () => true
  };
  printVm.globalThis = printVm;
  vm.createContext(printVm);
  vm.runInContext(scriptMatch[1], printVm, { filename: 'html/Script_Print.html' });

  const spec = printVm.NDPrint._helpers.buildSpecForContext('profil-kapal');
  assert.ok(spec);
  const allTables = (spec.inlineTables || []).concat(spec.appendices || []);
  const ohTable = allTables.find((t) => /Overhaul Permesinan/i.test(t.title));
  assert.ok(ohTable, 'Tabel Overhaul Permesinan harus ada pada NDPrint profil-kapal');
  assert.equal(ohTable.rows.length, 6);
  const rendered = printVm.NDPrint.buildHtml(spec, { docType: 'laporan_ringkas', tanggal: '2026-12-07', withLogo: false });
  assert.match(rendered, /HTS-Aluminium/);
  assert.match(rendered, /MTU 16V4000 M73/);
});

test('6. Playwright E2E: #master-data modal impor & #profil-kapal spesifikasi lengkap + overhaul', async () => {
  const payload = extractRealWorkbookPayload();
  const sb = createArmadaSandbox();
  assert.equal(sb.vm.master_importProfilArmada('TOK-SA', payload).success, true);

  const kapalList = sb.vm.master_getKapalList('TOK-SA');
  const orcaProfil = sb.vm.dashboard_profilKapal('TOK-SA', { kapalId: 'KP-ORCA-01' });

  let html = fs.readFileSync(path.join(ROOT, 'html/Index.html'), 'utf8');
  html = html.replace(/<\?!=?\s*html_include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, target) => {
    return fs.readFileSync(path.join(ROOT, target + '.html'), 'utf8');
  });

  const mockScript = `<script>
    (function() {
      var KAPAL_LIST = ${JSON.stringify(kapalList)};
      var ORCA_PROFIL = ${JSON.stringify(orcaProfil)};
      var SAMPLE_PARSED = ${JSON.stringify({
        fileName: payload.fileName,
        masterKapal: payload.masterKapal.slice(0, 4),
        spesifikasiMesin: payload.spesifikasiMesin.slice(0, 4),
        dataOverhaul: payload.dataOverhaul.slice(0, 4)
      })};
      window.__TEST_SAMPLE_PARSED = SAMPLE_PARSED;
      function makeRunner(cbOk, cbErr) {
        return {
          withSuccessHandler: function(fn) { return makeRunner(fn, cbErr); },
          withFailureHandler: function(fn) { return makeRunner(cbOk, fn); },
          auth_getSessionInfo: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { userId: 'USR-SA', nama: 'Superadmin', email: 'admin.poa@kkp.go.id', role: 'SUPERADMIN', status: 'APPROVED' } }); }, 5); },
          auth_getPendingApprovals: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          app_getSyncState: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { txVersion: '1', unreadNotif: 0, queueCount: 0 } }); }, 5); },
          notifikasi_getRingkasan: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { unreadCount: 0, divisiBelumMelapor: null } }); }, 5); },
          master_getKapalList: function() { setTimeout(function(){ cbOk && cbOk(KAPAL_LIST); }, 5); },
          master_getKawasanList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getWppList: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: [] }); }, 5); },
          master_getOpsiJenis: function() { setTimeout(function(){ cbOk && cbOk({ success: true, data: { groups: { KAPAL_JENIS: [{ label: 'KAPAL_PUSAT', labelTampil: 'Kapal Pusat', aktif: true }] } } }); }, 5); },
          dashboard_profilKapal: function() { setTimeout(function(){ cbOk && cbOk(ORCA_PROFIL); }, 5); },
          dashboard_getOverview: function() { setTimeout(function(){ cbOk && cbOk({ success: false, error: 'Skip in test' }); }, 5); }
        };
      }
      window.google = { script: { run: makeRunner(null, null) } };
      try { sessionStorage.setItem('radarpoa_token', 'TOK-SA'); } catch (e) {}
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
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('radarpoa_token', 'TOK-SA');
    });

    await page.goto(`http://127.0.0.1:${port}/#master-data`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#md-btn-import-kapal', { timeout: 10000 });
    await page.waitForSelector('#md-kapal-summary .sec-kpi-strip.cols-4', { timeout: 10000 });

    const stripText = await page.textContent('#md-kapal-summary');
    assert.match(stripText, /Profil Teknis Terisi/);
    assert.match(stripText, /32\s*\/\s*34/);

    // Buka modal impor dan uji preview
    await page.click('#md-btn-import-kapal');
    await page.waitForSelector('#modal-md-import-armada:not(.n-hidden)', { timeout: 5000 });
    await page.evaluate(() => {
      window._mdRenderImportArmadaPreview(window.__TEST_SAMPLE_PARSED);
    });
    const prevHtml = await page.textContent('#md-import-armada-preview');
    assert.match(prevHtml, /master_kapal/);
    assert.match(prevHtml, /ORCA 01/);

    // Tutup modal lalu navigasi ke Profil Kapal KP-ORCA-01
    await page.evaluate(() => {
      window.closeModal('modal-md-import-armada');
      window._openProfilKapal('KP-ORCA-01');
    });
    await page.waitForSelector('#pk-spec-detail .pk-kv-grid', { timeout: 10000 });
    await page.waitForSelector('#pk-tables .pk-note-warn', { timeout: 10000 });

    const pkSpecText = await page.textContent('#pk-spec-detail');
    assert.match(pkSpecText, /HTS-Aluminium/);
    assert.match(pkSpecText, /138\.000 liter/);
    assert.match(pkSpecText, /MTU 16V4000 M73/);

    const pkTablesText = await page.textContent('#pk-tables');
    assert.match(pkTablesText, /Jam Kerja & Status Overhaul Permesinan/);
    assert.match(pkTablesText, /Perlu Verifikasi Data/);
    assert.match(pkTablesText, /47777/);

    assert.equal(consoleErrors.length, 0, 'Unexpected page errors: ' + consoleErrors.join('; '));
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
