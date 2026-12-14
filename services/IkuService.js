/**
 * services/IkuService.js
 * Modul Indikator Kinerja Utama (IKU) Cut-Off per Triwulan (TW I–IV) — Direktorat POA.
 *
 * Mendukung:
 *   - Cut-off snapshot terkunci (`FINAL_LOCKED`) per triwulan agar angka konsisten saat rapat pimpinan
 *   - Pengelolaan master IKU (`Master_IKU`) & input capaian + catatan analisis (`TX_IKU_Capaian`)
 *   - Endpoint publik:
 *       iku_getDashboard(token, params)
 *       iku_saveMaster(token, payload)
 *       iku_saveCapaian(token, payload)
 *       iku_lockTriwulan(token, payload)
 */

var _IKU_TW_LIST = ['TW1', 'TW2', 'TW3', 'TW4'];
var _IKU_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function _ikuNormalizeTw(tw) {
  var s = String(tw || '').toUpperCase().trim().replace(/\s+/g, '');
  if (s === 'TW1' || s === 'TWI' || s === '1') return 'TW1';
  if (s === 'TW2' || s === 'TWII' || s === '2') return 'TW2';
  if (s === 'TW3' || s === 'TWIII' || s === '3') return 'TW3';
  if (s === 'TW4' || s === 'TWIV' || s === '4') return 'TW4';
  return '';
}

function _ikuTwRoman(tw) {
  var m = { TW1: 'Triwulan I', TW2: 'Triwulan II', TW3: 'Triwulan III', TW4: 'Triwulan IV' };
  return m[tw] || String(tw || '');
}

function _ikuTwShort(tw) {
  var m = { TW1: 'TW I', TW2: 'TW II', TW3: 'TW III', TW4: 'TW IV' };
  return m[tw] || String(tw || '');
}

function _ikuDefaultCutOff(tahun, tw) {
  var y = Number(tahun) || new Date().getFullYear();
  if (tw === 'TW1') return y + '-03-31';
  if (tw === 'TW2') return y + '-06-30';
  if (tw === 'TW3') return y + '-09-30';
  if (tw === 'TW4') return y + '-12-31';
  return y + '-09-30';
}

function _ikuFmtIso(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return val.getFullYear() + '-' + ('0' + (val.getMonth() + 1)).slice(-2) + '-' + ('0' + val.getDate()).slice(-2);
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  var d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}

function _ikuFmtDateId(iso) {
  var ymd = _ikuFmtIso(iso);
  if (!ymd) return '';
  var p = ymd.split('-');
  var mIdx = parseInt(p[1], 10) - 1;
  return Number(p[2]) + ' ' + (_IKU_MONTHS_ID[mIdx] || p[1]) + ' ' + p[0];
}

function _ikuNum(v) {
  if (v === '' || v === null || v === undefined) return 0;
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function _ikuCleanText(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

function _ikuParseNumberNullable(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isNaN(v) ? null : v;
  var s = _ikuCleanText(v);
  if (!s || s === '-' || s === '\u2014') return null;
  var m = s.match(/-?\d[\d.,]*/);
  if (!m) return null;
  var tok = m[0];
  var hasDot = tok.indexOf('.') !== -1;
  var hasComma = tok.indexOf(',') !== -1;
  if (hasDot && hasComma) {
    tok = tok.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    tok = tok.replace(',', '.');
  } else if (hasDot && /^-?\d{1,3}(\.\d{3})+$/.test(tok)) {
    tok = tok.replace(/\./g, '');
  }
  var n = parseFloat(tok);
  return isNaN(n) ? null : n;
}

function _ikuDecodeXmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) { return String.fromCharCode(parseInt(hex, 16)); })
    .replace(/&#(\d+);/g, function (_, dec) { return String.fromCharCode(parseInt(dec, 10)); })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function _ikuColRefToIndex(colLetters) {
  var s = String(colLetters || '').toUpperCase();
  var idx = 0;
  for (var i = 0; i < s.length; i++) {
    var code = s.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      idx = idx * 26 + (code - 64);
    }
  }
  return idx > 0 ? idx - 1 : 0;
}

function _ikuGetAttr(attrs, name) {
  if (!attrs) return '';
  var re = new RegExp('(?:^|\\s)(?:[a-zA-Z0-9_]+:)?' + name + '=["\']([^"\']*)["\']', 'i');
  var m = attrs.match(re);
  return m ? _ikuDecodeXmlEntities(m[1]) : '';
}

function _ikuExtractSheetRowsXml(xmlStr, sharedStrings) {
  var rows = [];
  if (!xmlStr) return rows;
  var rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  var rowM;
  var fallbackRowIdx = 0;
  while ((rowM = rowRe.exec(xmlStr)) !== null) {
    var rowAttrs = rowM[1] || '';
    var rowBody = rowM[2] || '';
    var rAttr = _ikuGetAttr(rowAttrs, 'r');
    var rowIdx = rAttr ? (parseInt(rAttr, 10) - 1) : fallbackRowIdx;
    fallbackRowIdx = rowIdx + 1;
    if (rowIdx < 0) continue;
    while (rows.length <= rowIdx) rows.push([]);

    var cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    var cellM;
    var fallbackCol = 0;
    while ((cellM = cellRe.exec(rowBody)) !== null) {
      var cAttrs = cellM[1] || '';
      var cBody = cellM[2] || '';
      var ref = _ikuGetAttr(cAttrs, 'r');
      var colIdx = fallbackCol;
      if (ref) {
        var colPart = ref.replace(/\d+/g, '');
        if (colPart) colIdx = _ikuColRefToIndex(colPart);
      }
      fallbackCol = colIdx + 1;

      var tType = _ikuGetAttr(cAttrs, 't');
      var val = '';
      if (tType === 'inlineStr') {
        var itRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        var itM;
        var parts = [];
        while ((itM = itRe.exec(cBody)) !== null) {
          parts.push(_ikuDecodeXmlEntities(itM[1]));
        }
        val = parts.join('');
      } else {
        var vM = cBody.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        var rawV = vM ? _ikuDecodeXmlEntities(vM[1]) : '';
        if (tType === 's' && rawV !== '') {
          var ssIdx = parseInt(rawV, 10);
          val = (!isNaN(ssIdx) && sharedStrings[ssIdx] !== undefined) ? sharedStrings[ssIdx] : '';
        } else {
          val = rawV;
        }
      }
      while (rows[rowIdx].length <= colIdx) rows[rowIdx].push('');
      rows[rowIdx][colIdx] = val;
    }
  }
  return rows;
}

function _ikuParseXlsxZipEntries(entriesMap, preferredSheetName) {
  var keys = Object.keys(entriesMap || {});
  var findEntry = function (suffix) {
    var sufLow = suffix.toLowerCase();
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === sufLow || keys[i].toLowerCase().endsWith('/' + sufLow)) {
        return entriesMap[keys[i]];
      }
    }
    return '';
  };

  // 1. Parse sharedStrings.xml
  var sharedStrings = [];
  var ssXml = findEntry('xl/sharedStrings.xml');
  if (ssXml) {
    var siRe = /<si\b([^>]*?)(?:\/>|>([\s\S]*?)<\/si>)/g;
    var siM;
    while ((siM = siRe.exec(ssXml)) !== null) {
      var siBody = siM[2] || '';
      if (!siBody) {
        sharedStrings.push('');
        continue;
      }
      var tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      var tM;
      var txt = [];
      while ((tM = tRe.exec(siBody)) !== null) {
        txt.push(_ikuDecodeXmlEntities(tM[1]));
      }
      sharedStrings.push(txt.join(''));
    }
  }

  // 2. Map sheet name -> target xml via workbook.xml & workbook.xml.rels
  var wbXml = findEntry('xl/workbook.xml');
  var relsXml = findEntry('xl/_rels/workbook.xml.rels');
  var relMap = {};
  if (relsXml) {
    var relRe = /<Relationship\b([^>]*?)\/?\s*>/g;
    var rM;
    while ((rM = relRe.exec(relsXml)) !== null) {
      var rId = _ikuGetAttr(rM[1], 'Id');
      var tgt = _ikuGetAttr(rM[1], 'Target');
      if (rId && tgt) {
        var normTgt = tgt.replace(/^\/+/, '');
        if (normTgt.toLowerCase().indexOf('xl/') !== 0) normTgt = 'xl/' + normTgt;
        relMap[rId] = normTgt;
      }
    }
  }

  var sheets = [];
  if (wbXml) {
    var shRe = /<sheet\b([^>]*?)\/?\s*>/g;
    var sM;
    while ((sM = shRe.exec(wbXml)) !== null) {
      var shName = _ikuGetAttr(sM[1], 'name');
      var rid = _ikuGetAttr(sM[1], 'id');
      var target = rid && relMap[rid] ? relMap[rid] : '';
      sheets.push({ name: shName, target: target });
    }
  }

  var chosen = null;
  var prefLow = String(preferredSheetName || '').trim().toLowerCase();
  if (prefLow) {
    for (var s = 0; s < sheets.length; s++) {
      if (sheets[s].name.trim().toLowerCase() === prefLow) {
        chosen = sheets[s];
        break;
      }
    }
  }
  if (!chosen && sheets.length) {
    for (var f = 0; f < sheets.length; f++) {
      var xmlCand = sheets[f].target ? findEntry(sheets[f].target) : '';
      if (xmlCand && xmlCand.indexOf('<row') !== -1) {
        chosen = sheets[f];
        break;
      }
    }
    if (!chosen) chosen = sheets[0];
  }

  var targetXml = '';
  var outSheetName = chosen ? chosen.name : (preferredSheetName || 'Sheet1');
  if (chosen && chosen.target) {
    targetXml = findEntry(chosen.target);
  }
  if (!targetXml) {
    targetXml = findEntry('xl/worksheets/sheet1.xml');
  }

  return {
    sheetName: outSheetName,
    rows: _ikuExtractSheetRowsXml(targetXml, sharedStrings)
  };
}

function _ikuInvalidateExtCache(fileId, tahun) {
  if (!fileId) return;
  try {
    var sc = CacheService.getScriptCache();
    if (!sc || typeof sc.remove !== 'function') return;
    sc.remove('IKU_EXT_V1_' + fileId);
    sc.remove('IKU_EXT_V2_' + fileId + '_ALL');
    if (tahun) {
      sc.remove('IKU_EXT_V2_' + fileId + '_' + tahun);
    } else {
      var curY = new Date().getFullYear();
      for (var y = 2024; y <= curY + 3; y++) {
        sc.remove('IKU_EXT_V2_' + fileId + '_' + y);
      }
    }
  } catch (eCache) { }
}

function _ikuResolveExternalFileId() {
  var defId = (typeof DEFAULT_IKU_SS_ID !== 'undefined') ? String(DEFAULT_IKU_SS_ID || '').trim() : '';
  var legacy = (typeof LEGACY_IKU_SS_IDS !== 'undefined' && Array.isArray(LEGACY_IKU_SS_IDS)) ? LEGACY_IKU_SS_IDS : [];
  try {
    var props = PropertiesService.getScriptProperties();
    var propKey = (typeof PROP_KEY !== 'undefined' && PROP_KEY.IKU_SS_ID) ? PROP_KEY.IKU_SS_ID : 'IKU_SS_ID';
    var val = String(props.getProperty(propKey) || '').trim();
    if (val === '__DISABLED__') return '';
    if (val && defId && val !== defId && legacy.indexOf(val) !== -1) {
      props.setProperty(propKey, defId);
      _ikuInvalidateExtCache(val);
      return defId;
    }
    if (val) return val;
  } catch (e) { }
  return defId;
}

function _ikuColIndexToLetter(idx) {
  var n = Number(idx);
  if (isNaN(n) || n < 0) return 'A';
  var s = '';
  n = Math.floor(n);
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function _ikuBuildPctFormula(capColIdx, tgtColIdx, rowNum) {
  var capL = _ikuColIndexToLetter(capColIdx);
  var tgtL = _ikuColIndexToLetter(tgtColIdx);
  return '=IF(AND(ISNUMBER(' + capL + rowNum + '),ISNUMBER(' + tgtL + rowNum + '),' + tgtL + rowNum + '>0),' + capL + rowNum + '/' + tgtL + rowNum + ',"")';
}

function _ikuListAvailableYears(ss, activeYear) {
  var seen = {};
  var maxY = 2026;
  var curY = Number(activeYear) || new Date().getFullYear();
  try {
    var sheets = ss.getSheets() || [];
    for (var i = 0; i < sheets.length; i++) {
      var name = String(sheets[i].getName() || '').trim();
      var m = name.match(/^IKU\s+(20\d{2})$/i);
      if (m) {
        var yr = Number(m[1]);
        seen[yr] = true;
        if (yr > maxY) maxY = yr;
      } else if (/^Level\s*2$/i.test(name)) {
        seen[2026] = true;
      }
    }
  } catch (e) { }
  if (curY >= 2020 && curY <= 2099) seen[curY] = true;
  if (!seen[maxY]) seen[maxY] = true;
  seen[maxY + 1] = true;
  return Object.keys(seen).map(function (k) { return Number(k); }).sort(function (a, b) { return a - b; });
}

function _ikuFindSheetForYear(ss, tahun) {
  if (!ss) return null;
  var y = Number(tahun) || new Date().getFullYear();
  var sheets = [];
  try { sheets = ss.getSheets() || []; } catch (e) { sheets = []; }
  var targetName = ('IKU ' + y).toLowerCase();
  for (var i = 0; i < sheets.length; i++) {
    if (String(sheets[i].getName() || '').trim().toLowerCase() === targetName) {
      return sheets[i];
    }
  }
  if (y === 2026) {
    for (var j = 0; j < sheets.length; j++) {
      if (/^Level\s*2$/i.test(String(sheets[j].getName() || '').trim())) {
        return sheets[j];
      }
    }
    var prefSheet = (typeof DEFAULT_IKU_SHEET_NAME !== 'undefined' && DEFAULT_IKU_SHEET_NAME)
      ? DEFAULT_IKU_SHEET_NAME : 'IKU 2026';
    var byPref = typeof ss.getSheetByName === 'function' ? ss.getSheetByName(prefSheet) : null;
    if (byPref) return byPref;
  }
  return null;
}

function _ikuEnsureYearSheet(ss, tahun) {
  var y = Number(tahun) || new Date().getFullYear();
  var existing = _ikuFindSheetForYear(ss, y);
  if (existing) return existing;

  var sheetName = 'IKU ' + y;
  var sheet = ss.insertSheet(sheetName);
  var headerRows = [
    ['Capaian IKU Direktorat POA ' + y, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ['Indikator Kinerja Utama Level 2 · Diperbarui melalui RADAR POA', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ['Identitas IKU', '', '', 'Target ' + y, '', '', '', 'Realisasi & capaian (%)', '', '', '', '', '', '', '', 'Evaluasi & tindak lanjut', ''],
    ['No', 'Indikator Kinerja', 'Satuan', 'TW1', 'TW2', 'TW3', 'TW4', 'TW1', '%', 'TW2', '%', 'TW3', '%', 'TW4', '%', 'Catatan', 'Tindak Lanjut']
  ];
  sheet.getRange(1, 1, 5, 17).setValues(headerRows);
  try { if (typeof sheet.setFrozenRows === 'function') sheet.setFrozenRows(5); } catch (eF) { }
  try {
    if (typeof sheet.getRange === 'function') {
      var r1 = sheet.getRange(1, 1, 1, 17);
      if (typeof r1.merge === 'function') r1.merge();
      r1.setBackground('#FFFFFF').setFontColor('#14191F').setFontWeight('bold').setVerticalAlignment('MIDDLE');
      if (typeof r1.setBorder === 'function') r1.setBorder(false, false, true, false, false, false, '#0B4F6C', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
      var r2 = sheet.getRange(2, 1, 1, 17);
      if (typeof r2.merge === 'function') r2.merge();
      r2.setBackground('#FFFFFF').setFontColor('#535D68').setVerticalAlignment('MIDDLE');
      var merges = [[4, 1, 1, 3], [4, 4, 1, 4], [4, 8, 1, 8], [4, 16, 1, 2]];
      merges.forEach(function (m) {
        var mr = sheet.getRange(m[0], m[1], m[2], m[3]);
        if (typeof mr.merge === 'function') mr.merge();
      });
      sheet.getRange(4, 1, 1, 17).setBackground('#E1EFF5').setFontColor('#0B4F6C').setFontWeight('bold').setVerticalAlignment('MIDDLE');
      sheet.getRange(5, 1, 1, 17).setBackground('#0B4F6C').setFontColor('#FFFFFF').setFontWeight('bold').setVerticalAlignment('MIDDLE');
      if (typeof sheet.setColumnWidth === 'function') {
        var widths = [48, 390, 74, 68, 68, 68, 68, 72, 68, 72, 68, 72, 68, 72, 68, 330, 220];
        widths.forEach(function (w, idx) { sheet.setColumnWidth(idx + 1, w); });
      }
    }
  } catch (eStyle) { }
  return sheet;
}

function _ikuReadExternalSource(fileId, forceRefresh, tahun) {
  if (!fileId) return null;
  var reqYear = Number(tahun) || new Date().getFullYear();
  var cacheKey = 'IKU_EXT_V2_' + fileId + '_' + reqYear;
  if (!forceRefresh) {
    try {
      var cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (eCacheGet) { }
  }

  var prefSheet = (typeof DEFAULT_IKU_SHEET_NAME !== 'undefined' && DEFAULT_IKU_SHEET_NAME)
    ? DEFAULT_IKU_SHEET_NAME : 'IKU 2026';
  var payload = null;

  // Jalur 1: Native Google Sheet (SpreadsheetApp.openById) — baca & tulis per tab tahun
  if (typeof SpreadsheetApp !== 'undefined' && typeof SpreadsheetApp.openById === 'function') {
    try {
      var ss = SpreadsheetApp.openById(fileId);
      if (ss) {
        var years = _ikuListAvailableYears(ss, reqYear);
        var sheet = _ikuFindSheetForYear(ss, reqYear);
        var vals = (sheet && sheet.getLastRow() > 0) ? sheet.getDataRange().getValues() : [];
        payload = {
          fileId: fileId,
          fileName: typeof ss.getName === 'function' ? String(ss.getName() || '') : 'RadarPOA — Capaian Kinerja IKU',
          sheetName: sheet ? sheet.getName() : ('IKU ' + reqYear),
          sheetGid: (sheet && typeof sheet.getSheetId === 'function') ? String(sheet.getSheetId()) : '',
          sourceMode: 'GSHEET_WRITABLE',
          isWritable: true,
          availableYears: years,
          updatedAt: _ikuFmtIso(new Date()),
          rows: vals.map(function (r) {
            return r.map(function (cell) {
              return (cell instanceof Date) ? _ikuFmtIso(cell) : cell;
            });
          })
        };
      }
    } catch (eSs) {
      // File Office (.xlsx) akan melempar exception di sini -> lanjut ke Jalur 2
    }
  }

  // Jalur 2: File Excel (.xlsx) di Google Drive via DriveApp + Utilities.unzip (100% read-only)
  if (!payload && typeof DriveApp !== 'undefined' && typeof DriveApp.getFileById === 'function' &&
    typeof Utilities !== 'undefined' && typeof Utilities.unzip === 'function') {
    try {
      var file = DriveApp.getFileById(fileId);
      if (file) {
        var blob = file.getBlob();
        var zipBlob = typeof blob.copyBlob === 'function' ? blob.copyBlob() : blob;
        if (typeof zipBlob.setContentType === 'function') {
          zipBlob.setContentType('application/zip');
        }
        var blobs = Utilities.unzip(zipBlob);
        var entriesMap = {};
        for (var b = 0; b < blobs.length; b++) {
          var bName = String(blobs[b].getName() || '');
          var low = bName.toLowerCase();
          if (low.indexOf('.xml') !== -1 || low.indexOf('.rels') !== -1) {
            entriesMap[bName] = blobs[b].getDataAsString('UTF-8');
          }
        }
        var parsed = _ikuParseXlsxZipEntries(entriesMap, prefSheet);
        if (parsed && parsed.rows && parsed.rows.length) {
          var lu = typeof file.getLastUpdated === 'function' ? file.getLastUpdated() : null;
          payload = {
            fileId: fileId,
            fileName: typeof file.getName === 'function' ? String(file.getName() || 'Capaian Kinerja IKU') : 'Capaian Kinerja IKU',
            sheetName: parsed.sheetName,
            sourceMode: 'XLSX_DRIVE_READONLY',
            isWritable: false,
            availableYears: [reqYear],
            updatedAt: lu ? _ikuFmtIso(lu) : _ikuFmtIso(new Date()),
            rows: parsed.rows
          };
        }
      }
    } catch (eDrive) {
      Logger.log('[_ikuReadExternalSource Drive] ' + eDrive.message);
    }
  }

  if (payload) {
    try {
      CacheService.getScriptCache().put(cacheKey, JSON.stringify(payload), 600);
    } catch (eCachePut) { }
  }
  return payload;
}

function _ikuDetectExternalColumns(aoa) {
  var hdrIdx = -1;
  var colNo = 1, colNama = 2, colSatuan = 3;
  var targetCols = { TW1: 4, TW2: 5, TW3: 6, TW4: 7 };
  var capCols = { TW1: 8, TW2: 9, TW3: 10, TW4: 11 };

  for (var r = 0; r < Math.min(aoa.length, 15); r++) {
    var row = aoa[r] || [];
    var foundNamaCol = -1;
    var hasTw1 = false;
    for (var c = 0; c < row.length; c++) {
      var cell = _ikuCleanText(row[c]).toUpperCase();
      if (foundNamaCol === -1 && cell.indexOf('INDIKATOR KINERJA') !== -1) {
        foundNamaCol = c;
      }
      if (_ikuNormalizeTw(cell) === 'TW1') {
        hasTw1 = true;
      }
    }
    if (foundNamaCol !== -1 && hasTw1) {
      hdrIdx = r;
      colNama = foundNamaCol;
      break;
    }
  }
  if (hdrIdx === -1) return null;

  var hRow = aoa[hdrIdx] || [];
  var colCatatan = -1;
  var colTindakLanjut = -1;
  var twHits = { TW1: [], TW2: [], TW3: [], TW4: [] };
  for (var c2 = 0; c2 < hRow.length; c2++) {
    var lbl = _ikuCleanText(hRow[c2]).toUpperCase();
    if (lbl === 'NO') colNo = c2;
    else if (lbl === 'SATUAN') colSatuan = c2;
    else if (lbl === 'CATATAN') colCatatan = c2;
    else if (lbl === 'TINDAK LANJUT') colTindakLanjut = c2;
    var twTok = _ikuNormalizeTw(lbl);
    if (twTok) twHits[twTok].push(c2);
  }
  if (twHits.TW1.length >= 2 && twHits.TW4.length >= 2) {
    targetCols = { TW1: twHits.TW1[0], TW2: twHits.TW2[0], TW3: twHits.TW3[0], TW4: twHits.TW4[0] };
    capCols = { TW1: twHits.TW1[1], TW2: twHits.TW2[1], TW3: twHits.TW3[1], TW4: twHits.TW4[1] };
  }

  return {
    hdrIdx: hdrIdx,
    colNo: colNo,
    colNama: colNama,
    colSatuan: colSatuan,
    targetCols: targetCols,
    capCols: capCols,
    colCatatan: colCatatan,
    colTindakLanjut: colTindakLanjut
  };
}

function _ikuBuildSummaryFromExternal(ext, tahun, requestedTw) {
  var rows = ext.rows || [];
  var cols = _ikuDetectExternalColumns(rows);
  var isWritable = Boolean(ext.isWritable);
  var isRo = !isWritable;
  var yMatch = String(ext.fileName || '').match(/\b(20\d{2})\b/);
  var y = Number(tahun) || (yMatch ? Number(yMatch[1]) : new Date().getFullYear());
  var gid = ext.sheetGid || ((typeof DEFAULT_IKU_GID !== 'undefined' && DEFAULT_IKU_GID && y === 2026) ? DEFAULT_IKU_GID : '0');
  var sourceUrl = 'https://docs.google.com/spreadsheets/d/' + ext.fileId + '/edit' + (gid && gid !== '0' ? ('?gid=' + gid + '#gid=' + gid) : '');

  if (!cols && !isWritable) return null;

  var rawItems = [];
  if (cols) {
    for (var r = cols.hdrIdx + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var nama = _ikuCleanText(row[cols.colNama]);
      if (!nama) continue;
      var noNum = _ikuParseNumberNullable(row[cols.colNo]);
      if (noNum === null && /^(TOTAL|RINGKASAN|RATA-RATA|JUMLAH)\b/i.test(nama)) continue;
      var seq = noNum !== null ? Math.round(noNum) : (rawItems.length + 1);
      var padSeq = (seq < 10 ? '0' : '') + String(seq);
      var satuan = _ikuCleanText(row[cols.colSatuan]) || '%';
      var targets = {
        TW1: _ikuParseNumberNullable(row[cols.targetCols.TW1]),
        TW2: _ikuParseNumberNullable(row[cols.targetCols.TW2]),
        TW3: _ikuParseNumberNullable(row[cols.targetCols.TW3]),
        TW4: _ikuParseNumberNullable(row[cols.targetCols.TW4])
      };
      var caps = {
        TW1: _ikuParseNumberNullable(row[cols.capCols.TW1]),
        TW2: _ikuParseNumberNullable(row[cols.capCols.TW2]),
        TW3: _ikuParseNumberNullable(row[cols.capCols.TW3]),
        TW4: _ikuParseNumberNullable(row[cols.capCols.TW4])
      };
      var catatanRaw = cols.colCatatan >= 0 ? _ikuCleanText(row[cols.colCatatan]) : '';
      var tindakLanjutRaw = cols.colTindakLanjut >= 0 ? _ikuCleanText(row[cols.colTindakLanjut]) : '';
      rawItems.push({
        ikuId: 'IKU-' + y + '-' + padSeq,
        kodeIku: 'IKU-' + padSeq,
        namaIku: nama,
        satuan: satuan,
        targets: targets,
        caps: caps,
        catatan: catatanRaw,
        tindakLanjut: tindakLanjutRaw,
        sheetRow: r + 1,
        urutan: seq
      });
    }
  }
  if (!rawItems.length && !isWritable) return null;

  var availableTriwulan = _IKU_TW_LIST.map(function (tw) {
    var targetCnt = 0;
    var filledCnt = 0;
    var tercapaiTwCnt = 0;
    for (var i = 0; i < rawItems.length; i++) {
      var tgtV = rawItems[i].targets[tw];
      var capV = rawItems[i].caps[tw];
      if (tgtV !== null) targetCnt++;
      if (capV !== null) filledCnt++;
      if (capV !== null && tgtV !== null && tgtV > 0 && _ikuRound((capV / tgtV) * 100, 1) >= 95) {
        tercapaiTwCnt++;
      }
    }
    var st = isWritable ? (filledCnt > 0 ? 'DRAFT' : 'BELUM_ADA') : (filledCnt > 0 ? 'LIVE_READONLY' : 'MENUNGGU_CAPAIAN');
    return {
      triwulan: tw,
      shortLabel: _ikuTwShort(tw),
      label: _ikuTwRoman(tw),
      status: st,
      statusLabel: isWritable ? (filledCnt > 0 ? 'Tersimpan di Spreadsheet' : 'Belum Diisi') : (filledCnt > 0 ? 'Tersinkron (Read-Only)' : 'Target Aktif'),
      tanggalCutOff: _ikuDefaultCutOff(y, tw),
      tanggalCutOffLabel: _ikuFmtDateId(_ikuDefaultCutOff(y, tw)),
      targetCount: targetCnt,
      count: filledCnt,
      tercapaiCount: tercapaiTwCnt,
      lockedBy: '',
      lockedAt: ''
    };
  });

  var twAktif = _ikuNormalizeTw(requestedTw);
  if (!twAktif) {
    for (var cIdx = _IKU_TW_LIST.length - 1; cIdx >= 0; cIdx--) {
      if (availableTriwulan[cIdx].count > 0) {
        twAktif = availableTriwulan[cIdx].triwulan;
        break;
      }
    }
    if (!twAktif) {
      var curQ = 'TW' + (Math.floor(new Date().getMonth() / 3) + 1);
      var qMeta = availableTriwulan[_IKU_TW_LIST.indexOf(curQ)];
      if (qMeta && qMeta.targetCount > 0) twAktif = curQ;
    }
    if (!twAktif) {
      for (var tIdx = _IKU_TW_LIST.length - 1; tIdx >= 0; tIdx--) {
        if (availableTriwulan[tIdx].targetCount > 0) {
          twAktif = availableTriwulan[tIdx].triwulan;
          break;
        }
      }
    }
    if (!twAktif) twAktif = rawItems.length ? 'TW4' : 'TW1';
  }

  var activeMeta = availableTriwulan[_IKU_TW_LIST.indexOf(twAktif)] || availableTriwulan[3];
  var sumPct = 0;
  var countPct = 0;
  var countFilled = 0;
  var ditargetkanCount = 0;
  var tercapaiCount = 0;
  var perhatianCount = 0;
  var kritisCount = 0;

  var items = rawItems.map(function (it) {
    var tgt = it.targets[twAktif];
    var real = it.caps[twAktif];
    var hasTgt = tgt !== null;
    var hasReal = real !== null;
    if (hasTgt) ditargetkanCount++;
    if (hasReal) countFilled++;

    var pct = (hasReal && hasTgt && tgt > 0) ? _ikuRound((real / tgt) * 100, 1) : null;
    var warna = 'neutral';
    if (pct !== null) {
      sumPct += pct;
      countPct++;
      if (pct >= 95) {
        warna = 'ok';
        tercapaiCount++;
      } else if (pct >= 75) {
        warna = 'warn';
        perhatianCount++;
      } else {
        warna = 'crit';
        kritisCount++;
      }
    }

    var catatanParts = [];
    if (it.catatan) catatanParts.push(it.catatan);
    if (it.tindakLanjut) catatanParts.push('Tindak lanjut: ' + it.tindakLanjut);
    var catatan = catatanParts.join(' \u00b7 ');
    if (!catatan) {
      if (!hasTgt && !hasReal) catatan = 'Tidak ditargetkan pada ' + _ikuTwRoman(twAktif);
      else if (hasTgt && !hasReal) catatan = 'Belum ada input realisasi';
    }

    return {
      ikuId: it.ikuId,
      kodeIku: it.kodeIku,
      namaIku: it.namaIku,
      satuan: it.satuan,
      hasTarget: hasTgt,
      targetTw: tgt,
      targetTw1: it.targets.TW1,
      targetTw2: it.targets.TW2,
      targetTw3: it.targets.TW3,
      targetTw4: it.targets.TW4,
      realisasi: real,
      persenCapaian: pct,
      hasRealisasi: hasReal,
      statusWarna: warna,
      statusCutOff: isWritable ? 'GSHEET' : 'LIVE_READONLY',
      catatanAnalisis: catatan,
      catatanRaw: it.catatan || '',
      tindakLanjut: it.tindakLanjut || '',
      sheetRow: it.sheetRow,
      picDivisi: 'PUSAT',
      sumberManual: ext.fileName || 'Capaian Kinerja IKU',
      urutan: it.urutan
    };
  });

  var rataPct = countPct > 0 ? _ikuRound(sumPct / countPct, 1) : 0;
  var cutOffIso = activeMeta.tanggalCutOff || _ikuDefaultCutOff(y, twAktif);

  return {
    tahun: y,
    isReadOnly: isRo,
    canEdit: isWritable,
    storageMode: isWritable ? 'GSHEET' : 'XLSX_READONLY',
    sourceMode: isWritable ? 'GSHEET_WRITABLE' : 'EXTERNAL_READONLY',
    sourceFileId: ext.fileId,
    sourceFileName: ext.fileName || 'Capaian Kinerja IKU',
    sourceSheetName: ext.sheetName || ('IKU ' + y),
    sourceUrl: sourceUrl,
    sourceUpdatedAt: ext.updatedAt || '',
    availableYears: ext.availableYears || [y],
    triwulanAktif: twAktif,
    triwulanShort: _ikuTwShort(twAktif),
    triwulanRoman: _ikuTwRoman(twAktif),
    triwulanLabel: _ikuTwRoman(twAktif) + (isWritable ? (' \u00b7 Tab ' + (ext.sheetName || ('IKU ' + y))) : ' \u00b7 Sumber Live (Read-Only)'),
    tanggalCutOff: cutOffIso,
    tanggalCutOffLabel: _ikuFmtDateId(cutOffIso),
    statusCutOff: isWritable ? 'GSHEET' : 'LIVE_READONLY',
    statusCutOffLabel: isWritable ? 'Terhubung Spreadsheet' : 'Tersinkron (Read-Only)',
    rataCapaianPct: rataPct,
    totalIku: items.length,
    ditargetkanCount: ditargetkanCount,
    terisiCount: countFilled,
    tercapaiCount: tercapaiCount,
    perhatianCount: perhatianCount,
    kritisCount: kritisCount,
    availableTriwulan: availableTriwulan,
    items: items
  };
}

function _ikuIsExternalActive() {
  var extId = _ikuResolveExternalFileId();
  if (!extId) return false;
  return Boolean(_ikuReadExternalSource(extId, false));
}

function _ikuRound(v, dec) {
  var f = Math.pow(10, dec || 0);
  return Math.round(Number(v) * f) / f;
}

function _ikuUuid(prefix) {
  var raw = (typeof Utilities !== 'undefined' && typeof Utilities.getUuid === 'function')
    ? Utilities.getUuid().replace(/-/g, '').substring(0, 10).toUpperCase()
    : (String(Date.now()) + Math.floor(Math.random() * 1000));
  return (prefix || 'IKU') + '-' + raw;
}

function _ikuReadSheetObjectsSafe(sheetName) {
  var sheet = openTransaksiSheet(sheetName);
  if (!sheet) return { sheet: null, rows: [] };
  var rows = sheetToObjects(sheet) || [];
  return { sheet: sheet, rows: rows };
}

function _ikuEnsureSeeded(tahun) {
  var y = Number(tahun) || new Date().getFullYear();
  var mInfo = _ikuReadSheetObjectsSafe(SHEET_PUSAT.MASTER_IKU);
  var cInfo = _ikuReadSheetObjectsSafe(SHEET_PUSAT.IKU_CAPAIAN);
  if (!mInfo.sheet || !cInfo.sheet) return;

  var existingMasters = mInfo.rows.filter(function (r) {
    return Number(r['Tahun']) === y;
  });

  if (existingMasters.length === 0) {
    var seedMasters = [
      {
        IkuID: 'IKU-' + y + '-01', Tahun: y, KodeIKU: 'IKU-01',
        NamaIKU: 'Indeks Kinerja Operasi Armada (IKOA)', Satuan: 'Indeks',
        TargetTW1: 75, TargetTW2: 80, TargetTW3: 85, TargetTW4: 90,
        PIC_DivisiID: DIVISI_ID.OPS, SumberManual: 'Manual IKU Dit. POA ' + y, Urutan: 1, IsActive: true
      },
      {
        IkuID: 'IKU-' + y + '-02', Tahun: y, KodeIKU: 'IKU-02',
        NamaIKU: 'Persentase Kepatuhan Kapal Perikanan Diperiksa', Satuan: '%',
        TargetTW1: 88, TargetTW2: 90, TargetTW3: 92, TargetTW4: 95,
        PIC_DivisiID: DIVISI_ID.OPS, SumberManual: 'Manual IKU Dit. POA ' + y, Urutan: 2, IsActive: true
      },
      {
        IkuID: 'IKU-' + y + '-03', Tahun: y, KodeIKU: 'IKU-03',
        NamaIKU: 'Tingkat Kesiapan Operasional Armada Pengawas', Satuan: '%',
        TargetTW1: 78, TargetTW2: 82, TargetTW3: 86, TargetTW4: 90,
        PIC_DivisiID: DIVISI_ID.RAWAT, SumberManual: 'Manual IKU Dit. POA ' + y, Urutan: 3, IsActive: true
      },
      {
        IkuID: 'IKU-' + y + '-04', Tahun: y, KodeIKU: 'IKU-04',
        NamaIKU: 'Indeks Ketersediaan & Kelaikan Awak Kapal', Satuan: '%',
        TargetTW1: 80, TargetTW2: 84, TargetTW3: 88, TargetTW4: 92,
        PIC_DivisiID: DIVISI_ID.AWAK, SumberManual: 'Manual IKU Dit. POA ' + y, Urutan: 4, IsActive: true
      },
      {
        IkuID: 'IKU-' + y + '-05', Tahun: y, KodeIKU: 'IKU-05',
        NamaIKU: 'Realisasi Serapan Anggaran & Penyelesaian BAST', Satuan: '%',
        TargetTW1: 25, TargetTW2: 55, TargetTW3: 80, TargetTW4: 95,
        PIC_DivisiID: DIVISI_ID.TU, SumberManual: 'Manual IKU Dit. POA ' + y, Urutan: 5, IsActive: true
      }
    ];
    for (var i = 0; i < seedMasters.length; i++) {
      appendRowData(mInfo.sheet, seedMasters[i]);
    }
    existingMasters = seedMasters;
  }

  var existingCap = cInfo.rows.filter(function (r) {
    return Number(r['Tahun']) === y && String(r['Status'] || '') === ROW_STATUS.ACTIVE;
  });

  if (existingCap.length === 0) {
    var seedReal = {
      'IKU-01': { val: 84.2, note: 'Realisasi hari operasi s.d. TW III terdampak cuaca gelombang di WPP 718' },
      'IKU-02': { val: 91.4, note: 'Tingkat kepatuhan armada perikanan nasional tetap stabil di atas 90%' },
      'IKU-03': { val: 85.3, note: '4 kapal menjalani pemeliharaan terjadwal di galangan' },
      'IKU-04': { val: 86.0, note: 'Pemenuhan juru mudi dan sertifikasi BST terus dipercepat' },
      'IKU-05': { val: 78.5, note: 'Progres kontrak berjalan menuju penyelesaian BAST Triwulan IV' }
    };
    var cutOffIso = _ikuDefaultCutOff(y, 'TW3');
    var nowStr = new Date().toISOString();
    var periodeTw3 = y + '-W39';

    existingMasters.forEach(function (m) {
      var kode = String(m['KodeIKU'] || '');
      var tgt = _ikuNum(m['TargetTW3']);
      var info = seedReal[kode] || { val: tgt, note: 'Capaian cut-off Triwulan III' };
      var pct = tgt > 0 ? _ikuRound((info.val / tgt) * 100, 1) : 0;
      appendRowData(cInfo.sheet, {
        RowID: _ikuUuid('IKC'),
        DivisiID: String(m['PIC_DivisiID'] || DIVISI_ID.PUSAT),
        Periode: periodeTw3,
        SubmittedBy: 'USR-DIREKTUR-001',
        Timestamp: nowStr,
        Status: ROW_STATUS.ACTIVE,
        SupersedesRowID: '',
        VoidReason: '',
        VoidedBy: '',
        VoidedAt: '',
        IkuID: String(m['IkuID']),
        Tahun: y,
        Triwulan: 'TW3',
        TanggalCutOff: cutOffIso,
        Realisasi: info.val,
        PersenCapaian: pct,
        StatusCutOff: 'FINAL_LOCKED',
        CatatanAnalisis: info.note,
        LockedBy: 'USR-DIREKTUR-001',
        LockedAt: y + '-10-05 14:00:00'
      });
    });
  }
}

function _ikuStatusCutOffLabel(st) {
  if (st === 'FINAL_LOCKED') return 'Terkunci';
  if (st === 'DRAFT') return 'Draf';
  return 'Belum Diisi';
}

function _ikuComputeSummary(tahun, requestedTw, forceRefresh) {
  var y = Number(tahun) || new Date().getFullYear();
  var extId = _ikuResolveExternalFileId();
  if (extId) {
    var ext = _ikuReadExternalSource(extId, Boolean(forceRefresh), y);
    if (ext) {
      var extSum = _ikuBuildSummaryFromExternal(ext, y, requestedTw);
      if (extSum) return extSum;
    }
  }
  _ikuEnsureSeeded(y);

  var mRows = _ikuReadSheetObjectsSafe(SHEET_PUSAT.MASTER_IKU).rows.filter(function (r) {
    var active = r['IsActive'];
    var isAct = (active === true || String(active).toLowerCase() !== 'false');
    return Number(r['Tahun']) === y && isAct;
  }).sort(function (a, b) {
    return (_ikuNum(a['Urutan']) || 999) - (_ikuNum(b['Urutan']) || 999);
  });

  var cRows = _ikuReadSheetObjectsSafe(SHEET_PUSAT.IKU_CAPAIAN).rows.filter(function (r) {
    return Number(r['Tahun']) === y && String(r['Status'] || '') === ROW_STATUS.ACTIVE;
  });

  // Peta capaian per TW -> IkuID
  var byTw = { TW1: {}, TW2: {}, TW3: {}, TW4: {} };
  cRows.forEach(function (r) {
    var tw = _ikuNormalizeTw(r['Triwulan']);
    var id = String(r['IkuID'] || '');
    if (!tw || !id) return;
    byTw[tw][id] = r;
  });

  var availableTriwulan = _IKU_TW_LIST.map(function (tw) {
    var map = byTw[tw];
    var keys = Object.keys(map);
    var status = 'BELUM_ADA';
    var tanggalCutOff = _ikuDefaultCutOff(y, tw);
    var lockedBy = '';
    var lockedAt = '';
    if (keys.length > 0) {
      var anyLocked = keys.some(function (k) { return String(map[k]['StatusCutOff'] || '').toUpperCase() === 'FINAL_LOCKED'; });
      status = anyLocked ? 'FINAL_LOCKED' : 'DRAFT';
      var sample = map[keys[0]];
      if (sample['TanggalCutOff']) tanggalCutOff = _ikuFmtIso(sample['TanggalCutOff']) || tanggalCutOff;
      lockedBy = String(sample['LockedBy'] || '');
      lockedAt = String(sample['LockedAt'] || '');
    }
    var tercapaiTw = 0;
    var tgtField = 'Target' + tw;
    mRows.forEach(function (m) {
      var r = map[String(m['IkuID'] || '')];
      if (!r) return;
      var hasR = (r['Realisasi'] !== '' && r['Realisasi'] !== null && r['Realisasi'] !== undefined);
      if (!hasR) return;
      var tVal = _ikuNum(m[tgtField]);
      var pVal = (r['PersenCapaian'] !== '' && r['PersenCapaian'] !== undefined)
        ? _ikuRound(_ikuNum(r['PersenCapaian']), 1)
        : (tVal > 0 ? _ikuRound((_ikuNum(r['Realisasi']) / tVal) * 100, 1) : 0);
      if (pVal >= 95) tercapaiTw++;
    });
    return {
      triwulan: tw,
      shortLabel: _ikuTwShort(tw),
      label: _ikuTwRoman(tw),
      status: status,
      statusLabel: _ikuStatusCutOffLabel(status),
      tanggalCutOff: tanggalCutOff,
      tanggalCutOffLabel: _ikuFmtDateId(tanggalCutOff),
      targetCount: mRows.length,
      count: keys.length,
      tercapaiCount: tercapaiTw,
      lockedBy: lockedBy,
      lockedAt: lockedAt
    };
  });

  var twAktif = _ikuNormalizeTw(requestedTw);
  if (!twAktif) {
    for (var l = _IKU_TW_LIST.length - 1; l >= 0; l--) {
      if (availableTriwulan[l].status === 'FINAL_LOCKED') {
        twAktif = availableTriwulan[l].triwulan;
        break;
      }
    }
    if (!twAktif) {
      for (var d = _IKU_TW_LIST.length - 1; d >= 0; d--) {
        if (availableTriwulan[d].status === 'DRAFT') {
          twAktif = availableTriwulan[d].triwulan;
          break;
        }
      }
    }
    if (!twAktif) twAktif = 'TW3';
  }

  var activeTwMeta = availableTriwulan[_IKU_TW_LIST.indexOf(twAktif)] || availableTriwulan[2];
  var targetField = 'Target' + twAktif;
  var twMap = byTw[twAktif] || {};

  var sumPct = 0;
  var countFilled = 0;
  var tercapaiCount = 0;
  var perhatianCount = 0;
  var kritisCount = 0;

  var items = mRows.map(function (m) {
    var ikuId = String(m['IkuID'] || '');
    var row = twMap[ikuId] || null;
    var targetTw = _ikuNum(m[targetField]);
    var hasReal = !!(row && row['Realisasi'] !== '' && row['Realisasi'] !== null && row['Realisasi'] !== undefined);
    var realisasi = hasReal ? _ikuNum(row['Realisasi']) : null;
    var pct = hasReal
      ? (row['PersenCapaian'] !== '' && row['PersenCapaian'] !== undefined
        ? _ikuRound(_ikuNum(row['PersenCapaian']), 1)
        : (targetTw > 0 ? _ikuRound((realisasi / targetTw) * 100, 1) : 0))
      : null;

    var warna = 'neutral';
    if (pct !== null) {
      sumPct += pct;
      countFilled++;
      if (pct >= 95) {
        warna = 'ok';
        tercapaiCount++;
      } else if (pct >= 75) {
        warna = 'warn';
        perhatianCount++;
      } else {
        warna = 'crit';
        kritisCount++;
      }
    }

    return {
      ikuId: ikuId,
      kodeIku: String(m['KodeIKU'] || ''),
      namaIku: String(m['NamaIKU'] || ''),
      satuan: String(m['Satuan'] || '%'),
      targetTw: targetTw,
      hasTarget: true,
      targetTw1: _ikuNum(m['TargetTW1']),
      targetTw2: _ikuNum(m['TargetTW2']),
      targetTw3: _ikuNum(m['TargetTW3']),
      targetTw4: _ikuNum(m['TargetTW4']),
      realisasi: realisasi,
      persenCapaian: pct,
      hasRealisasi: hasReal,
      statusWarna: warna,
      statusCutOff: row ? String(row['StatusCutOff'] || 'DRAFT') : 'BELUM_ADA',
      catatanAnalisis: row ? String(row['CatatanAnalisis'] || '') : '',
      picDivisi: String(m['PIC_DivisiID'] || ''),
      sumberManual: String(m['SumberManual'] || ''),
      urutan: _ikuNum(m['Urutan'])
    };
  });

  var rataPct = countFilled > 0 ? _ikuRound(sumPct / countFilled, 1) : 0;
  var cutOffIso = activeTwMeta.tanggalCutOff || _ikuDefaultCutOff(y, twAktif);

  return {
    tahun: y,
    isReadOnly: false,
    canEdit: true,
    storageMode: 'INTERNAL',
    availableYears: [y - 1, y, y + 1],
    triwulanAktif: twAktif,
    triwulanShort: _ikuTwShort(twAktif),
    triwulanRoman: _ikuTwRoman(twAktif),
    triwulanLabel: _ikuTwRoman(twAktif) + ' (Cut-off ' + _ikuFmtDateId(cutOffIso) + ')',
    tanggalCutOff: cutOffIso,
    tanggalCutOffLabel: _ikuFmtDateId(cutOffIso),
    statusCutOff: activeTwMeta.status,
    statusCutOffLabel: activeTwMeta.statusLabel,
    rataCapaianPct: rataPct,
    totalIku: items.length,
    terisiCount: countFilled,
    tercapaiCount: tercapaiCount,
    perhatianCount: perhatianCount,
    kritisCount: kritisCount,
    availableTriwulan: availableTriwulan,
    items: items
  };
}

// ===========================================================================
// PUBLIC RPC ENDPOINTS
// ===========================================================================

function iku_getDashboard(token, params) {
  try {
    _dashAssertApproved(token);
    var p = params || {};
    var tahun = Number(p.tahun) || new Date().getFullYear();
    var tw = p.triwulan ? _ikuNormalizeTw(p.triwulan) : '';
    return { success: true, data: _ikuComputeSummary(tahun, tw, Boolean(p.forceRefresh)) };
  } catch (e) {
    Logger.log('[iku_getDashboard] ' + e.message);
    return { success: false, error: e.message };
  }
}

function _ikuParseOptTarget(val) {
  if (val === '' || val === null || val === undefined) return null;
  var n = _ikuParseNumberNullable(val);
  if (n === null || n < 0) return null;
  return n;
}

function _ikuMapSheetRowsById(sheet, cols, tahun) {
  var vals = sheet.getLastRow() > 0 ? sheet.getDataRange().getValues() : [];
  var hRow = vals[cols.hdrIdx] || [];
  var list = [];
  var byId = {};
  var maxSeq = 0;
  for (var r = cols.hdrIdx + 1; r < vals.length; r++) {
    var row = vals[r] || [];
    var nama = _ikuCleanText(row[cols.colNama]);
    if (!nama) continue;
    var noNum = _ikuParseNumberNullable(row[cols.colNo]);
    if (noNum === null && /^(TOTAL|RINGKASAN|RATA-RATA|JUMLAH)\b/i.test(nama)) continue;
    var seq = noNum !== null ? Math.round(noNum) : (list.length + 1);
    if (seq > maxSeq) maxSeq = seq;
    var padSeq = (seq < 10 ? '0' : '') + String(seq);
    var ikuId = 'IKU-' + tahun + '-' + padSeq;
    var item = { ikuId: ikuId, seq: seq, sheetRow: r + 1, row: row };
    list.push(item);
    byId[ikuId] = item;
  }
  return { vals: vals, hRow: hRow, list: list, byId: byId, maxSeq: maxSeq };
}

function iku_saveMaster(token, payload) {
  try {
    return withLock(function () {
      var session = _requireSession(token);
      assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR, ROLE.KADIV], null);

      var p = payload || {};
      var tahun = Number(p.tahun) || new Date().getFullYear();
      var extId = _ikuResolveExternalFileId();
      var ext = extId ? _ikuReadExternalSource(extId, true, tahun) : null;
      if (ext && !ext.isWritable) {
        return { success: false, error: 'Data IKU terhubung ke file Excel (.xlsx) mode baca-saja. Gunakan Google Spreadsheet IKU atau perbarui file sumber.' };
      }

      if (ext && ext.isWritable && typeof SpreadsheetApp !== 'undefined' && typeof SpreadsheetApp.openById === 'function') {
        var namaExt = _ikuCleanText(p.namaIku);
        if (!namaExt) return { success: false, error: 'Nama IKU wajib diisi.' };
        var satExt = _ikuCleanText(p.satuan) || '%';
        var et1 = _ikuParseOptTarget(p.targetTw1);
        var et2 = _ikuParseOptTarget(p.targetTw2);
        var et3 = _ikuParseOptTarget(p.targetTw3);
        var et4 = _ikuParseOptTarget(p.targetTw4);
        if (et1 === null && et2 === null && et3 === null && et4 === null) {
          return { success: false, error: 'Isi minimal satu target triwulan (TW I s.d. TW IV).' };
        }

        var ssExt = SpreadsheetApp.openById(extId);
        var shExt = _ikuEnsureYearSheet(ssExt, tahun);
        var shVals = shExt.getLastRow() > 0 ? shExt.getDataRange().getValues() : [];
        var cols = _ikuDetectExternalColumns(shVals);
        if (!cols) {
          return { success: false, error: 'Struktur header kolom pada tab IKU ' + tahun + ' tidak dikenali.' };
        }
        var rowMap = _ikuMapSheetRowsById(shExt, cols, tahun);
        var editId = String(p.ikuId || '').trim();
        var existingExt = editId ? rowMap.byId[editId] : null;
        var tgtValues = { TW1: et1, TW2: et2, TW3: et3, TW4: et4 };

        if (existingExt) {
          var sr = existingExt.sheetRow;
          shExt.getRange(sr, cols.colNama + 1).setValue(namaExt);
          if (cols.colSatuan >= 0) shExt.getRange(sr, cols.colSatuan + 1).setValue(satExt);
          _IKU_TW_LIST.forEach(function (twKey) {
            shExt.getRange(sr, cols.targetCols[twKey] + 1).setValue(tgtValues[twKey] === null ? '' : tgtValues[twKey]);
            var pctCol = cols.capCols[twKey] + 1;
            if (_ikuCleanText(rowMap.hRow[pctCol]) === '%') {
              shExt.getRange(sr, pctCol + 1).setValue(_ikuBuildPctFormula(cols.capCols[twKey], cols.targetCols[twKey], sr));
            }
          });
          editId = existingExt.ikuId;
        } else {
          var nextSeq = rowMap.maxSeq + 1;
          var newRowNum = Math.max(cols.hdrIdx + 2, shExt.getLastRow() + 1);
          var maxColIdx = Math.max(cols.colTindakLanjut, cols.colCatatan, cols.capCols.TW4 + 1, 16);
          var newRowArr = [];
          for (var ci = 0; ci <= maxColIdx; ci++) newRowArr.push('');
          newRowArr[cols.colNo] = nextSeq;
          newRowArr[cols.colNama] = namaExt;
          if (cols.colSatuan >= 0) newRowArr[cols.colSatuan] = satExt;
          _IKU_TW_LIST.forEach(function (twKey) {
            newRowArr[cols.targetCols[twKey]] = tgtValues[twKey] === null ? '' : tgtValues[twKey];
            var pctCol = cols.capCols[twKey] + 1;
            if (_ikuCleanText(rowMap.hRow[pctCol]) === '%') {
              newRowArr[pctCol] = _ikuBuildPctFormula(cols.capCols[twKey], cols.targetCols[twKey], newRowNum);
            }
          });
          shExt.getRange(newRowNum, 1, 1, newRowArr.length).setValues([newRowArr]);
          try {
            if (typeof shExt.getRange(newRowNum, 1).setHorizontalAlignment === 'function') {
              shExt.getRange(newRowNum, 1).setHorizontalAlignment('CENTER');
              shExt.getRange(newRowNum, 2).setHorizontalAlignment('LEFT').setWrapStrategy && shExt.getRange(newRowNum, 2).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);
              shExt.getRange(newRowNum, 3).setHorizontalAlignment('CENTER');
              _IKU_TW_LIST.forEach(function (twKey) {
                var pctCol = cols.capCols[twKey] + 1;
                if (_ikuCleanText(rowMap.hRow[pctCol]) === '%') {
                  shExt.getRange(newRowNum, pctCol + 1).setNumberFormat('0.0%').setFontWeight('bold');
                }
              });
            }
          } catch (eFmtNew) { }
          editId = 'IKU-' + tahun + '-' + (nextSeq < 10 ? '0' : '') + String(nextSeq);
        }

        try { if (typeof SpreadsheetApp.flush === 'function') SpreadsheetApp.flush(); } catch (eFl) { }
        _ikuInvalidateExtCache(extId, tahun);
        logAudit(session.userId, existingExt ? 'UPDATE' : 'CREATE', 'IKU_' + tahun, editId,
          (existingExt ? 'Perbarui IKU ' : 'Tambah IKU baru ') + editId + ' (' + namaExt + ') tahun ' + tahun + '.');
        if (typeof _aggBumpVersion === 'function') _aggBumpVersion();
        if (typeof _aggSnapshotClear === 'function') _aggSnapshotClear();

        return { success: true, data: _ikuComputeSummary(tahun, p.triwulan || '', true) };
      }

      var kode = String(p.kodeIku || '').trim();
      var nama = String(p.namaIku || '').trim();
      var satuan = String(p.satuan || '%').trim() || '%';
      if (!kode) return { success: false, error: 'Kode IKU wajib diisi.' };
      if (!nama) return { success: false, error: 'Nama IKU wajib diisi.' };

      var t1 = _ikuNum(p.targetTw1);
      var t2 = _ikuNum(p.targetTw2);
      var t3 = _ikuNum(p.targetTw3);
      var t4 = _ikuNum(p.targetTw4);
      var pic = String(p.picDivisi || DIVISI_ID.OPS).trim();
      var sumber = String(p.sumberManual || ('Manual IKU Dit. POA ' + tahun)).trim();
      var isAct = (p.isActive === undefined) ? true : Boolean(p.isActive);

      var sheet = openTransaksiSheet(SHEET_PUSAT.MASTER_IKU);
      _ikuEnsureSeeded(tahun);
      var rows = sheetToObjects(sheet) || [];
      var targetId = String(p.ikuId || '').trim();
      var existing = null;
      if (targetId) {
        for (var i = 0; i < rows.length; i++) {
          if (String(rows[i]['IkuID'] || '') === targetId) {
            existing = rows[i];
            break;
          }
        }
      }

      if (existing) {
        updateRowCells(sheet, existing._rowIndex, {
          KodeIKU: kode,
          NamaIKU: nama,
          Satuan: satuan,
          TargetTW1: t1,
          TargetTW2: t2,
          TargetTW3: t3,
          TargetTW4: t4,
          PIC_DivisiID: pic,
          SumberManual: sumber,
          Urutan: Number(p.urutan) || existing['Urutan'] || 1,
          IsActive: isAct
        });
      } else {
        targetId = 'IKU-' + tahun + '-' + String(rows.length + 1).padStart(2, '0') + '-' + _ikuUuid('M').slice(-4);
        appendRowData(sheet, {
          IkuID: targetId,
          Tahun: tahun,
          KodeIKU: kode,
          NamaIKU: nama,
          Satuan: satuan,
          TargetTW1: t1,
          TargetTW2: t2,
          TargetTW3: t3,
          TargetTW4: t4,
          PIC_DivisiID: pic,
          SumberManual: sumber,
          Urutan: Number(p.urutan) || (rows.length + 1),
          IsActive: isAct
        });
      }

      logAudit(session.userId, existing ? 'UPDATE' : 'CREATE', SHEET_PUSAT.MASTER_IKU, targetId,
        'Simpan master IKU ' + kode + ' (' + nama + ') tahun ' + tahun + '.');
      if (typeof _aggBumpVersion === 'function') _aggBumpVersion();
      if (typeof _aggSnapshotClear === 'function') _aggSnapshotClear();

      return { success: true, data: _ikuComputeSummary(tahun, p.triwulan || '') };
    });
  } catch (e) {
    Logger.log('[iku_saveMaster] ' + e.message);
    return { success: false, error: e.message };
  }
}

function iku_saveCapaian(token, payload) {
  try {
    return withLock(function () {
      var session = _requireSession(token);
      assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR, ROLE.KADIV, ROLE.STAF], null);

      var p = payload || {};
      var tahun = Number(p.tahun) || new Date().getFullYear();
      var tw = _ikuNormalizeTw(p.triwulan);
      if (!tw) return { success: false, error: 'Triwulan tidak valid (gunakan TW1–TW4).' };

      var entries = Array.isArray(p.entries) ? p.entries : [];
      if (!entries.length) return { success: false, error: 'Minimal satu capaian IKU wajib diisi.' };

      var extId = _ikuResolveExternalFileId();
      var ext = extId ? _ikuReadExternalSource(extId, true, tahun) : null;
      if (ext && !ext.isWritable) {
        return { success: false, error: 'Data IKU terhubung ke file Excel (.xlsx) mode baca-saja. Pembaruan dilakukan langsung pada file sumber.' };
      }

      if (ext && ext.isWritable && typeof SpreadsheetApp !== 'undefined' && typeof SpreadsheetApp.openById === 'function') {
        var ssExt = SpreadsheetApp.openById(extId);
        var shExt = _ikuFindSheetForYear(ssExt, tahun);
        if (!shExt) {
          return { success: false, error: 'Belum ada indikator IKU pada tahun ' + tahun + '. Tambahkan indikator IKU terlebih dahulu.' };
        }
        var shVals = shExt.getLastRow() > 0 ? shExt.getDataRange().getValues() : [];
        var cols = _ikuDetectExternalColumns(shVals);
        if (!cols) {
          return { success: false, error: 'Struktur header kolom pada tab IKU ' + tahun + ' tidak dikenali.' };
        }
        var rowMap = _ikuMapSheetRowsById(shExt, cols, tahun);
        var savedCnt = 0;

        for (var ei = 0; ei < entries.length; ei++) {
          var entExt = entries[ei] || {};
          var rowInfo = rowMap.byId[String(entExt.ikuId || '').trim()];
          if (!rowInfo) continue;

          var isClear = Boolean(entExt.clear) || entExt.realisasi === '' || entExt.realisasi === null;
          if (!isClear && entExt.realisasi !== undefined) {
            var realNum = _ikuParseNumberNullable(entExt.realisasi);
            if (realNum === null || isNaN(realNum)) {
              return { success: false, error: 'Nilai realisasi tidak valid untuk ' + rowInfo.ikuId + '.' };
            }
            shExt.getRange(rowInfo.sheetRow, cols.capCols[tw] + 1).setValue(realNum);
            savedCnt++;
          } else if (entExt.clear === true || entExt.realisasi === '') {
            shExt.getRange(rowInfo.sheetRow, cols.capCols[tw] + 1).setValue('');
          }

          var pctColIdx = cols.capCols[tw] + 1;
          if (_ikuCleanText(rowMap.hRow[pctColIdx]) === '%') {
            shExt.getRange(rowInfo.sheetRow, pctColIdx + 1).setValue(
              _ikuBuildPctFormula(cols.capCols[tw], cols.targetCols[tw], rowInfo.sheetRow)
            );
          }

          if (cols.colCatatan >= 0 && entExt.catatanAnalisis !== undefined) {
            shExt.getRange(rowInfo.sheetRow, cols.colCatatan + 1).setValue(_ikuCleanText(entExt.catatanAnalisis));
          }
          if (cols.colTindakLanjut >= 0 && entExt.tindakLanjut !== undefined) {
            shExt.getRange(rowInfo.sheetRow, cols.colTindakLanjut + 1).setValue(_ikuCleanText(entExt.tindakLanjut));
          }
        }

        if (savedCnt === 0 && !entries.some(function (e) { return e && (e.clear === true || e.realisasi === '' || e.catatanAnalisis !== undefined || e.tindakLanjut !== undefined); })) {
          return { success: false, error: 'Tidak ada baris IKU yang cocok untuk diperbarui.' };
        }

        try { if (typeof SpreadsheetApp.flush === 'function') SpreadsheetApp.flush(); } catch (eFl2) { }
        _ikuInvalidateExtCache(extId, tahun);
        logAudit(session.userId, 'UPDATE', 'IKU_' + tahun, tahun + '_' + tw,
          'Perbarui realisasi IKU ' + _ikuTwRoman(tw) + ' ' + tahun + ' langsung ke Google Spreadsheet.');
        if (typeof _aggBumpVersion === 'function') _aggBumpVersion();
        if (typeof _aggSnapshotClear === 'function') _aggSnapshotClear();

        return { success: true, data: _ikuComputeSummary(tahun, tw, true) };
      }

      var cutOff = _ikuFmtIso(p.tanggalCutOff) || _ikuDefaultCutOff(tahun, tw);
      var mSheet = openTransaksiSheet(SHEET_PUSAT.MASTER_IKU);
      var cSheet = openTransaksiSheet(SHEET_PUSAT.IKU_CAPAIAN);
      _ikuEnsureSeeded(tahun);

      var cRows = sheetToObjects(cSheet) || [];
      var activeForTw = cRows.filter(function (r) {
        return Number(r['Tahun']) === tahun &&
          _ikuNormalizeTw(r['Triwulan']) === tw &&
          String(r['Status'] || '') === ROW_STATUS.ACTIVE;
      });

      var isLocked = activeForTw.some(function (r) {
        return String(r['StatusCutOff'] || '').toUpperCase() === 'FINAL_LOCKED';
      });
      if (isLocked) {
        return {
          success: false,
          error: 'Capaian ' + _ikuTwRoman(tw) + ' ' + tahun + ' sudah dikunci (FINAL_LOCKED). Buka kunci terlebih dahulu melalui Direktur atau Superadmin.'
        };
      }

      var masterById = {};
      (sheetToObjects(mSheet) || []).forEach(function (m) {
        if (Number(m['Tahun']) === tahun) masterById[String(m['IkuID'])] = m;
      });

      var prevByIku = {};
      activeForTw.forEach(function (r) {
        prevByIku[String(r['IkuID'])] = r;
      });

      var nowIso = new Date().toISOString();
      var periodeStr = (typeof getCurrentPeriode === 'function') ? getCurrentPeriode() : (tahun + '-W01');
      var targetCol = 'Target' + tw;

      for (var i = 0; i < entries.length; i++) {
        var ent = entries[i] || {};
        var ikuId = String(ent.ikuId || '').trim();
        var m = masterById[ikuId];
        if (!m) continue;
        if (ent.realisasi === '' || ent.realisasi === null || ent.realisasi === undefined) continue;

        var real = Number(ent.realisasi);
        if (isNaN(real)) {
          return { success: false, error: 'Nilai realisasi tidak valid untuk ' + m['KodeIKU'] + '.' };
        }
        var tgt = _ikuNum(m[targetCol]);
        var pct = tgt > 0 ? _ikuRound((real / tgt) * 100, 1) : 0;

        var prev = prevByIku[ikuId];
        var newRowId = _ikuUuid('IKC');
        if (prev && prev._rowIndex) {
          updateRowCells(cSheet, prev._rowIndex, {
            Status: ROW_STATUS.SUPERSEDED
          });
        }

        appendRowData(cSheet, {
          RowID: newRowId,
          DivisiID: String(m['PIC_DivisiID'] || DIVISI_ID.PUSAT),
          Periode: periodeStr,
          SubmittedBy: session.userId,
          Timestamp: nowIso,
          Status: ROW_STATUS.ACTIVE,
          SupersedesRowID: prev ? String(prev['RowID'] || '') : '',
          VoidReason: '',
          VoidedBy: '',
          VoidedAt: '',
          IkuID: ikuId,
          Tahun: tahun,
          Triwulan: tw,
          TanggalCutOff: cutOff,
          Realisasi: real,
          PersenCapaian: pct,
          StatusCutOff: 'DRAFT',
          CatatanAnalisis: String(ent.catatanAnalisis || '').trim(),
          LockedBy: '',
          LockedAt: ''
        });
      }

      logAudit(session.userId, 'UPDATE', SHEET_PUSAT.IKU_CAPAIAN, tahun + '_' + tw,
        'Simpan draf capaian IKU ' + _ikuTwRoman(tw) + ' ' + tahun + ' (cut-off ' + cutOff + ').');
      if (typeof _aggBumpVersion === 'function') _aggBumpVersion();
      if (typeof _aggSnapshotClear === 'function') _aggSnapshotClear();

      return { success: true, data: _ikuComputeSummary(tahun, tw) };
    });
  } catch (e) {
    Logger.log('[iku_saveCapaian] ' + e.message);
    return { success: false, error: e.message };
  }
}

function iku_lockTriwulan(token, payload) {
  try {
    return withLock(function () {
      var session = _requireSession(token);
      if (_ikuIsExternalActive()) {
        return { success: false, error: 'Data IKU terhubung langsung ke spreadsheet IKU. Penguncian cut-off hanya berlaku untuk penyimpanan internal.' };
      }
      var p = payload || {};
      var shouldLock = (p.lock !== false);
      if (shouldLock) {
        assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR, ROLE.KADIV], null);
      } else {
        assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR], null);
      }

      var tahun = Number(p.tahun) || new Date().getFullYear();
      var tw = _ikuNormalizeTw(p.triwulan);
      if (!tw) return { success: false, error: 'Triwulan tidak valid (TW1–TW4).' };

      var alasan = String(p.alasan || '').trim();
      if (!shouldLock && alasan.length < 5) {
        return { success: false, error: 'Alasan pembukaan kunci wajib diisi (minimal 5 karakter).' };
      }

      var cSheet = openTransaksiSheet(SHEET_PUSAT.IKU_CAPAIAN);
      var cRows = sheetToObjects(cSheet) || [];
      var activeForTw = cRows.filter(function (r) {
        return Number(r['Tahun']) === tahun &&
          _ikuNormalizeTw(r['Triwulan']) === tw &&
          String(r['Status'] || '') === ROW_STATUS.ACTIVE;
      });

      if (activeForTw.length === 0) {
        return { success: false, error: 'Belum ada data capaian ' + _ikuTwRoman(tw) + ' ' + tahun + ' untuk dikunci.' };
      }

      var nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
      for (var i = 0; i < activeForTw.length; i++) {
        updateRowCells(cSheet, activeForTw[i]._rowIndex, {
          StatusCutOff: shouldLock ? 'FINAL_LOCKED' : 'DRAFT',
          LockedBy: shouldLock ? session.userId : '',
          LockedAt: shouldLock ? nowStr : ''
        });
      }

      logAudit(
        session.userId,
        'UPDATE',
        SHEET_PUSAT.IKU_CAPAIAN,
        tahun + '_' + tw,
        shouldLock
          ? ('Kunci cut-off ' + _ikuTwRoman(tw) + ' ' + tahun + ' (FINAL_LOCKED).')
          : ('Buka kunci cut-off ' + _ikuTwRoman(tw) + ' ' + tahun + '. Alasan: ' + alasan)
      );
      if (typeof _aggBumpVersion === 'function') _aggBumpVersion();
      if (typeof _aggSnapshotClear === 'function') _aggSnapshotClear();

      return { success: true, data: _ikuComputeSummary(tahun, tw) };
    });
  } catch (e) {
    Logger.log('[iku_lockTriwulan] ' + e.message);
    return { success: false, error: e.message };
  }
}
