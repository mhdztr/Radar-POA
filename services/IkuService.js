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

function _ikuComputeSummary(tahun, requestedTw) {
  var y = Number(tahun) || new Date().getFullYear();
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
    return {
      triwulan: tw,
      shortLabel: _ikuTwShort(tw),
      label: _ikuTwRoman(tw),
      status: status,
      statusLabel: _ikuStatusCutOffLabel(status),
      tanggalCutOff: tanggalCutOff,
      tanggalCutOffLabel: _ikuFmtDateId(tanggalCutOff),
      count: keys.length,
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
    return { success: true, data: _ikuComputeSummary(tahun, tw) };
  } catch (e) {
    Logger.log('[iku_getDashboard] ' + e.message);
    return { success: false, error: e.message };
  }
}

function iku_saveMaster(token, payload) {
  try {
    return withLock(function () {
      var session = _requireSession(token);
      assertScope(session, [ROLE.SUPERADMIN, ROLE.KADIV], null);

      var p = payload || {};
      var tahun = Number(p.tahun) || new Date().getFullYear();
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
