/**
 * services/MasterDataService.js
 * Master Data — Kapal, Kawasan Konservasi, WPP (PRD §5.11).
 *
 * Fungsi publik (google.script.run):
 *   master_getKapalList(token)
 *   master_createKapal(token, params)
 *   master_updateKapal(token, params)
 *   master_importProfilArmada(token, payload)
 *   master_getKawasanList(token)
 *   master_createKawasan(token, params)
 *   master_updateKawasan(token, params)
 *   master_deleteKawasan(token, params)
 *   master_getWppList(token)
 *   master_syncWpp(token)
 *
 * RBAC (PRD §5.11):
 *   CRUD Kapal & Kawasan : SUPERADMIN + DIREKTUR
 *   Master WPP           : read-only (semua APPROVED); sinkron manual hanya SUPERADMIN
 *   Baca master (umum)   : semua APPROVED — master adalah referensi lintas modul (PRD §6)
 *
 * Catatan penghapusan:
 *   - Kapal: soft-delete (StatusAktif = false). KapalID dipakai sebagai referensi
 *     lintas modul (TX_Pemantauan, TX_Perawatan_*), jadi tidak dihapus fisik.
 *   - Kawasan: delete fisik (sheet Kawasan_Konservasi tidak punya kolom StatusAktif).
 *     Risiko referensi yatim (TX_Intelijen.KawasanID) dicatat sebagai item terbuka.
 *   - Audit (create/update/delete/sync) selalu dicatat ke Audit_Log.
 */

// CATATAN: JANGAN membaca konstanta global (SHEET_MASTER, WPP_NRI, dll) di
// level top-file. GAS memuat file urut abjad (data/ → services/ → utils/),
// jadi utils/Constants.js belum dievaluasi saat services/*.js di-load.
// Referensi konstanta hanya boleh dilakukan DI DALAM fungsi (runtime).

// ===========================================================================
// RBAC
// ===========================================================================

function _mdRequireSession(token) {
  var session = _getSession(token);
  if (!session || session.status !== USER_STATUS.APPROVED) {
    throw new Error('UNAUTHORIZED: Sesi tidak valid atau belum disetujui.');
  }
  return session;
}

/** Baca master: semua APPROVED boleh (referensi lintas modul, PRD §6). */
function _mdAssertRead(session) {
  if (!session || session.status !== USER_STATUS.APPROVED) {
    throw new Error('UNAUTHORIZED: Akun belum aktif.');
  }
}

/** Tulis master Kapal & Kawasan: SUPERADMIN + DIREKTUR (PRD §5.11). */
function _mdAssertWrite(session) {
  assertScope(session, [ROLE.SUPERADMIN, ROLE.DIREKTUR], null);
}

/** Sinkron WPP: SUPERADMIN saja (PRD §5.11 — Master WPP read-only, sinkron oleh Superadmin). */
function _mdAssertSuperadmin(session) {
  assertScope(session, [ROLE.SUPERADMIN], null);
}

// ===========================================================================
// MASTER KAPAL
// ===========================================================================

/**
 * Daftar seluruh kapal (semua status), diurutkan berdasarkan Nama.
 * @param {string} token
 */
function master_getKapalList(token) {
  try {
    var session = _mdRequireSession(token);
    _mdAssertRead(session);

    _mdEnsureKapalJenisOpsi();
    ensureKapalJenisColumn();
    ensureKapalProfilColumns();
    master_ensure34KapalBesar();

    var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
    var rows = sheetToObjects(sheet);

    var data = rows.map(_normalizeKapal);
    data.sort(function (a, b) { return (a.nama || '').localeCompare(b.nama || ''); });

    return { success: true, data: data };
  } catch (e) {
    Logger.log('[master_getKapalList] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Helper internal (tanpa RBAC — pemanggil sudah assert scope masing-masing):
 * cek apakah sebuah KapalID terdaftar di master kapal. Dipakai service lain
 * (Operasi Laut/Udara, Logistik) untuk memvalidasi KapalID.
 *
 * KOSONG = VALID. Service yang mewajibkan kapal (Operasi Laut &
 * Udara sejak Fase 14 Item 6) sudah menolak string kosong sebelum memanggil
 * helper ini; pemanggil yang KapalID-nya opsional (mis. Logistik) tetap
 * memperlakukan kosong sebagai "tidak menautkan kapal".
 * @param {string} kapalId
 * @returns {boolean}
 */
function master_kapalExists(kapalId) {
  var id = String(kapalId || '').trim();
  if (!id) return true;
  var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
  var rows = sheetToObjects(sheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i]['KapalID'] || '').trim() === id) return true;
  }
  return false;
}

/**
 * Self-heal grup Opsi `KAPAL_JENIS` untuk DB yang dibuat sebelum enum ini
 * ada. Tanpa ini, `_reqOpsi` akan menolak SEMUA kapal baru di DB lama
 * ("Jenis kapal tidak dikenal") sampai user menjalankan `setupSeedOpsi()`
 * secara manual — dan dropdown Master Kapal akan kosong tanpa penjelasan.
 *
 * Cheap guard: hanya menyentuh sheet Opsi saat grupnya masih kosong, lalu
 * memakai `_seedOpsi` yang sudah idempoten. Kegagalan tidak boleh mematikan
 * jalur baca — enum tetap kosong dan validasi akan menolak dengan pesan jelas.
 */
function _mdEnsureKapalJenisOpsi() {
  try {
    if (getOpsiDetail(OPSI_KODE.KAPAL_JENIS).length) return;
    if (typeof _seedOpsi !== 'function') return;
    var masterSS = SpreadsheetApp.openById(getSpreadsheetIds().masterId);
    if (_seedOpsi(masterSS)) {
      clearOpsiCache();
      Logger.log('[_mdEnsureKapalJenisOpsi] Grup ' + OPSI_KODE.KAPAL_JENIS + ' di-seed otomatis.');
    }
  } catch (e) {
    Logger.log('[_mdEnsureKapalJenisOpsi] Gagal self-heal: ' + e.message);
  }
}

/**
 * Helper internal (tanpa RBAC): baca `JenisKapal` (enum Opsi `KAPAL_JENIS`)
 * dari master kapal. Dipakai Operasi Laut untuk mencocokkan kapal yang dipilih
 * dengan `HariOperasi_Kategori` pada laporan.
 *
 * KOLOM KOSONG = TIDAK DIBATASI. Baris kapal lama (sebelum kolom ada) dibaca
 * sebagai `''` dan dianggap cocok dengan kategori apa pun — supaya data lama
 * tidak terkunci dari form. Kapal baru wajib mengisi lewat Master Data.
 *
 * @param {string} kapalId
 * @returns {string} token enum uppercase, atau '' bila kapal tidak ada / kosong
 */
function master_kapalJenis(kapalId) {
  var id = String(kapalId || '').trim();
  if (!id) return '';
  var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
  var rows = sheetToObjects(sheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i]['KapalID'] || '').trim() === id) {
      return String(rows[i]['JenisKapal'] || '').trim().toUpperCase();
    }
  }
  return '';
}

function master_kapalName(kapalId) {
  var id = String(kapalId || '').trim();
  if (!id) return '';
  var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
  var rows = sheetToObjects(sheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i]['KapalID'] || '').trim() === id) {
      return String(rows[i]['Nama'] || '').trim();
    }
  }
  return '';
}

var MASTER_34_KAPAL_BESAR = [
  { id: 'KP-ORCA-01', nama: 'KP. ORCA 01', kelas: 'ORCA', homebase: 'Pangkalan Tual/Ambon', wpp: '715', pangkalan: 'Tual' },
  { id: 'KP-ORCA-02', nama: 'KP. ORCA 02', kelas: 'ORCA', homebase: 'Pangkalan Belawan', wpp: '571', pangkalan: 'Belawan' },
  { id: 'KP-ORCA-03', nama: 'KP. ORCA 03', kelas: 'ORCA', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-ORCA-04', nama: 'KP. ORCA 04', kelas: 'ORCA', homebase: 'Pangkalan Jakarta', wpp: '712', pangkalan: 'Jakarta' },
  { id: 'KP-ORCA-05', nama: 'KP. ORCA 05', kelas: 'ORCA', homebase: 'Pangkalan Bitung', wpp: '715', pangkalan: 'Bitung' },
  { id: 'KP-ORCA-06', nama: 'KP. ORCA 06', kelas: 'ORCA', homebase: 'Pangkalan Benoa', wpp: '713', pangkalan: 'Benoa' },
  { id: 'KP-BARAKUDA-01', nama: 'KP. BARAKUDA 01', kelas: 'BARAKUDA', homebase: 'Pangkalan Jakarta', wpp: '712', pangkalan: 'Jakarta' },
  { id: 'KP-PAUS-01', nama: 'KP. PAUS 01', kelas: 'PAUS', homebase: 'Pangkalan Ambon', wpp: '715', pangkalan: 'Ambon' },
  { id: 'KP-HM-TUTUL-01', nama: 'KP. H.M. TUTUL 01', kelas: 'TUTUL', homebase: 'Pangkalan Kupang', wpp: '713', pangkalan: 'Kupang' },
  { id: 'KP-HM-TUTUL-02', nama: 'KP. H.M. TUTUL 02', kelas: 'TUTUL', homebase: 'Pangkalan Tarakan', wpp: '713', pangkalan: 'Tarakan' },
  { id: 'KP-HIU-MACAN-04', nama: 'KP. HIU MACAN 04', kelas: 'HIU_MACAN', homebase: 'Pangkalan Pontianak', wpp: '713', pangkalan: 'Pontianak' },
  { id: 'KP-HIU-MACAN-06', nama: 'KP. HIU MACAN 06', kelas: 'HIU_MACAN', homebase: 'Pangkalan Tual', wpp: '718', pangkalan: 'Tual' },
  { id: 'KP-HIU-01', nama: 'KP. HIU 01', kelas: 'HIU', homebase: 'Pangkalan Belawan', wpp: '571', pangkalan: 'Belawan' },
  { id: 'KP-HIU-02', nama: 'KP. HIU 02', kelas: 'HIU', homebase: 'Pangkalan Ambon', wpp: '714', pangkalan: 'Ambon' },
  { id: 'KP-HIU-04', nama: 'KP. HIU 04', kelas: 'HIU', homebase: 'Pangkalan Cilacap', wpp: '712', pangkalan: 'Cilacap' },
  { id: 'KP-HIU-05', nama: 'KP. HIU 05', kelas: 'HIU', homebase: 'Pangkalan Bitung', wpp: '715', pangkalan: 'Bitung' },
  { id: 'KP-HIU-07', nama: 'KP. HIU 07', kelas: 'HIU', homebase: 'Pangkalan Makassar', wpp: '713', pangkalan: 'Makassar' },
  { id: 'KP-HIU-08', nama: 'KP. HIU 08', kelas: 'HIU', homebase: 'Pangkalan Lampulo', wpp: '571', pangkalan: 'Lampulo' },
  { id: 'KP-HIU-09', nama: 'KP. HIU 09', kelas: 'HIU', homebase: 'Pangkalan Cirebon', wpp: '712', pangkalan: 'Cirebon' },
  { id: 'KP-HIU-10', nama: 'KP. HIU 10', kelas: 'HIU', homebase: 'Pangkalan Banyuwangi', wpp: '712', pangkalan: 'Banyuwangi' },
  { id: 'KP-HIU-11', nama: 'KP. HIU 11', kelas: 'HIU', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-HIU-12', nama: 'KP. HIU 12', kelas: 'HIU', homebase: 'Pangkalan Sibolga', wpp: '571', pangkalan: 'Sibolga' },
  { id: 'KP-HIU-13', nama: 'KP. HIU 13', kelas: 'HIU', homebase: 'Pangkalan Ternate', wpp: '715', pangkalan: 'Ternate' },
  { id: 'KP-HIU-14', nama: 'KP. HIU 14', kelas: 'HIU', homebase: 'Pangkalan Sorong', wpp: '715', pangkalan: 'Sorong' },
  { id: 'KP-HIU-15', nama: 'KP. HIU 15', kelas: 'HIU', homebase: 'Pangkalan Tahuna', wpp: '716', pangkalan: 'Tahuna' },
  { id: 'KP-HIU-16', nama: 'KP. HIU 16', kelas: 'HIU', homebase: 'Pangkalan Ranai', wpp: '711', pangkalan: 'Ranai' },
  { id: 'KP-AKAR-BAHAR-01', nama: 'KP. AKAR BAHAR 01', kelas: 'AKAR_BAHAR', homebase: 'Pangkalan Jakarta', wpp: '712', pangkalan: 'Jakarta' },
  { id: 'KP-HIU-MACAN-01', nama: 'KP. HIU MACAN 01', kelas: 'HIU_MACAN', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-HIU-MACAN-05', nama: 'KP. HIU MACAN 05', kelas: 'HIU_MACAN', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-HIU-03', nama: 'KP. HIU 03', kelas: 'HIU', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-HIU-06', nama: 'KP. HIU 06', kelas: 'HIU', homebase: 'Pangkalan Jakarta', wpp: '712', pangkalan: 'Jakarta' },
  { id: 'KP-HIU-17', nama: 'KP. HIU 17', kelas: 'HIU', homebase: 'Pangkalan Batam', wpp: '711', pangkalan: 'Batam' },
  { id: 'KP-BARAKUDA-02', nama: 'KP. BARAKUDA 02', kelas: 'BARAKUDA', homebase: 'Galangan Jakarta', wpp: '712', pangkalan: 'Jakarta' },
  { id: 'KP-HIU-MACAN-03', nama: 'KP. HIU MACAN 03', kelas: 'HIU_MACAN', homebase: 'Galangan Lamongan', wpp: '712', pangkalan: 'Lamongan' }
];

function master_ensure34KapalBesar() {
  try {
    ensureKapalKelasColumn();
    var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
    if (!sheet) return;
    var rows = sheetToObjects(sheet);
    var existing = {};
    rows.forEach(function (r) {
      existing[String(r.KapalID || '').trim()] = r;
      existing[String(r.Nama || '').trim().toUpperCase()] = r;
    });

    var toAppend = [];
    MASTER_34_KAPAL_BESAR.forEach(function (k) {
      if (!existing[k.id] && !existing[k.nama.toUpperCase()]) {
        toAppend.push([
          k.id, k.nama, k.kelas, k.homebase, true, 'KAPAL_PUSAT', 'BESAR_GT100', 42, k.wpp, k.pangkalan
        ]);
      }
    });

    if (toAppend.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
      SpreadsheetApp.flush();
      Logger.log('[master_ensure34KapalBesar] Menambahkan ' + toAppend.length + ' kapal besar ke master.');
    }
  } catch (e) {
    Logger.log('[master_ensure34KapalBesar] Gagal: ' + e.message);
  }
}

/**
 * Helper internal (tanpa RBAC): apakah kapal boleh dipakai untuk kategori hari
 * operasi tertentu. `SEMUA_KAPAL` = agregat semua kapal, jadi tidak dibatasi.
 * @param {string} kapalId
 * @param {string} hariKategori token OPS_HARI_KATEGORI (bisa kosong)
 * @returns {boolean}
 */
function master_kapalCocokKategori(kapalId, hariKategori) {
  var kat = String(hariKategori || '').trim().toUpperCase();
  if (!kat || kat === 'SEMUA_KAPAL') return true;
  var jenis = master_kapalJenis(kapalId);
  if (!jenis) return true;   // kapal lama tanpa JenisKapal → tidak dibatasi
  return jenis === kat;
}

/**
 * Tambah kapal baru.
 * @param {string} token
 * @param {{kapalId:string, nama:string, kelas:string, homebaseUpt:string, jenisKapal:string, statusAktif:boolean}} params
 */
function master_createKapal(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kapalId     = _reqText(p.kapalId,     'KapalID');
      var nama        = _reqText(p.nama,        'Nama kapal');
      var kelas       = _optText(p.kelas);
      var homebaseUpt = _optText(p.homebaseUpt);
      var statusAktif = _optBool(p.statusAktif, true);

      _mdEnsureKapalJenisOpsi();
      var jenisKapal  = _reqOpsi(p.jenisKapal, 'Jenis kapal', OPSI_KODE.KAPAL_JENIS);

      var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
      ensureKapalJenisColumn();
      if (findRowByField(sheet, 'KapalID', kapalId)) {
        return { success: false, error: 'Kapal dengan ID ' + kapalId + ' sudah terdaftar.' };
      }

      appendRowData(sheet, {
        KapalID: kapalId, Nama: nama, Kelas: kelas,
        Homebase_UPT: homebaseUpt, StatusAktif: statusAktif,
        JenisKapal: jenisKapal
      });

      _mdAuditLog(session.userId, 'CREATE', SHEET_MASTER.KAPAL, kapalId, 'Tambah kapal: ' + nama);
      return { success: true, message: 'Kapal ' + nama + ' berhasil ditambahkan.' };
    });
  } catch (e) {
    Logger.log('[master_createKapal] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Update kapal (field opsional — diisi yang berubah saja).
 * @param {string} token
 * @param {{kapalId:string, nama:string, kelas:string, homebaseUpt:string, jenisKapal:string, statusAktif:boolean}} params
 */
function master_updateKapal(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kapalId = _reqText(p.kapalId, 'KapalID');

      _mdEnsureKapalJenisOpsi();
      var sheet = openMasterSheet(SHEET_MASTER.KAPAL);
      ensureKapalJenisColumn();
      var found = findRowByField(sheet, 'KapalID', kapalId);
      if (!found) return { success: false, error: 'Kapal ' + kapalId + ' tidak ditemukan.' };

      var updates = {};
      if (p.nama !== undefined)        updates.Nama        = _reqText(p.nama, 'Nama kapal');
      if (p.kelas !== undefined)       updates.Kelas       = _optText(p.kelas);
      if (p.homebaseUpt !== undefined) updates.Homebase_UPT = _optText(p.homebaseUpt);
      if (p.statusAktif !== undefined) updates.StatusAktif = _optBool(p.statusAktif, true);
      if (p.jenisKapal !== undefined && String(p.jenisKapal).trim() !== '') {
        updates.JenisKapal = _reqOpsi(p.jenisKapal, 'Jenis kapal', OPSI_KODE.KAPAL_JENIS);
      }

      if (Object.keys(updates).length > 0) {
        updateRowCells(sheet, found.rowIndex, updates);
      }

      _mdAuditLog(session.userId, 'UPDATE', SHEET_MASTER.KAPAL, kapalId,
        'Perbarui kapal: ' + Object.keys(updates).join(', '));
      return { success: true, message: 'Data kapal ' + kapalId + ' diperbarui.' };
    });
  } catch (e) {
    Logger.log('[master_updateKapal] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Impor batch profil armada kapal pengawas dari Excel (.xlsx) berisi hingga 3 sheet:
 * master_kapal, spesifikasi_mesin, dan data_overhaul.
 *
 * @param {string} token
 * @param {{fileName?:string, masterKapal?:Array, spesifikasiMesin?:Array, dataOverhaul?:Array}} payload
 */
function master_importProfilArmada(token, payload) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = payload || {};
      var masterRows = Array.isArray(p.masterKapal) ? p.masterKapal : [];
      var mesinRows = Array.isArray(p.spesifikasiMesin) ? p.spesifikasiMesin : [];
      var overhaulRows = Array.isArray(p.dataOverhaul) ? p.dataOverhaul : [];
      if (!masterRows.length && !mesinRows.length && !overhaulRows.length) {
        return { success: false, error: 'Tidak ada baris data valid dari sheet master_kapal, spesifikasi_mesin, atau data_overhaul.' };
      }

      _mdEnsureKapalJenisOpsi();
      ensureKapalJenisColumn();
      ensureKapalProfilColumns();
      master_ensure34KapalBesar();

      var nowStr = Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd HH:mm:ss');
      var warnings = [];
      var anomalies = [];
      var masterIdSet = {};
      var masterKendaliById = {};
      var shipNameById = {};

      // 1. Batch upsert Master_DB.Kapal
      var kapalUpdated = 0;
      var kapalCreated = 0;
      if (masterRows.length) {
        var kapalSheet = openMasterSheet(SHEET_MASTER.KAPAL);
        var kapalRes = _mdBatchUpsertSheet(kapalSheet, 'KapalID', masterRows, function (row, existingRow, headerMap) {
          var rawName = _mdCleanSingleLine(_mdPickField(row, ['nama_kapal', 'kapal_pengawas', 'nama']));
          if (!rawName) return null;
          var kapalId = _mdCanonicalKapalId(rawName);
          if (!kapalId) return null;

          masterIdSet[kapalId] = true;
          var panjang = _mdParseArmadaNumber(_mdPickField(row, ['panjang_keseluruhan', 'panjang', 'panjangmeter']));
          var lebar = _mdParseArmadaNumber(_mdPickField(row, ['lebar', 'lebarmeter']));
          var tinggi = _mdParseArmadaNumber(_mdPickField(row, ['tinggi', 'tinggimeter']));
          var sarat = _mdParseArmadaNumber(_mdPickField(row, ['sarat', 'saratmeter']));
          var kecepatan = _mdParseArmadaNumber(_mdPickField(row, ['kecepatan_jelajah', 'kecepatan', 'kecepatanknot']));
          var tahun = _mdParseArmadaNumber(_mdPickField(row, ['tahun_pembuatan', 'tahunpembuatan']));
          var kapBbmTeks = _mdCleanStr(_mdPickField(row, ['kapasitas_bbm', 'kapasitasbbmteks']));
          var kapBbmLiter = _mdParseArmadaNumber(kapBbmTeks);
          var konsBbm = _mdParseArmadaNumber(_mdPickField(row, ['konsumsi_bbm', 'konsumsibbmliterjam']));
          var jumlahAbk = _mdParseArmadaNumber(_mdPickField(row, ['jumlah_abk', 'jumlahabk']));
          var material = _mdCleanSingleLine(_mdPickField(row, ['material']));
          var lokasiPembangunan = _mdCleanSingleLine(_mdPickField(row, ['lokasi_pembangunan', 'lokasipembangunan']));
          var akomodasi = _mdCleanStr(_mdPickField(row, ['akomodasi']));
          var navigasi = _mdCleanStr(_mdPickField(row, ['peralatan_navigasi', 'peralatannavigasi']));
          var komunikasi = _mdCleanStr(_mdPickField(row, ['peralatan_komunikasi', 'peralatankomunikasi']));
          var kendali = _mdNormalizePangkalanText(_mdPickField(row, ['kendali_operasi', 'kendalioperasi']));
          var pangkalan = _mdNormalizePangkalanText(_mdPickField(row, ['pangkalan', 'pangkalanhomebase']));
          var wilayahTeks = _mdCleanSingleLine(_mdPickField(row, ['wilayah_operasi', 'wilayahoperasiteks']));
          var wppDefault = _mdExtractFirstWpp(wilayahTeks);

          masterKendaliById[kapalId] = kendali;
          var exKelas = existingRow && headerMap['Kelas'] !== undefined ? String(existingRow[headerMap['Kelas']] || '') : '';
          var clsName = exKelas || _mdInferSeriesFromId(kapalId);
          var resolvedCls = (typeof _dashResolveShipClass === 'function')
            ? _dashResolveShipClass('', clsName, panjang)
            : { kelasKapal: '' };

          var existingNama = existingRow && headerMap['Nama'] !== undefined ? _mdCleanSingleLine(existingRow[headerMap['Nama']]) : '';
          var canonNama = existingNama || ('KP. ' + rawName.replace(/^KP\.?\s*/i, '').trim());
          shipNameById[kapalId] = canonNama;

          var cells = {
            KapalID: kapalId,
            Nama: canonNama,
            Kelas: clsName,
            KelasKapal: resolvedCls.kelasKapal || '',
            PanjangMeter: panjang !== null ? panjang : '',
            LebarMeter: lebar !== null ? lebar : '',
            TinggiMeter: tinggi !== null ? tinggi : '',
            SaratMeter: sarat !== null ? sarat : '',
            KecepatanKnot: kecepatan !== null ? kecepatan : '',
            Material: material,
            LokasiPembangunan: lokasiPembangunan,
            TahunPembuatan: tahun !== null ? Math.round(tahun) : '',
            KapasitasBBMLiter: kapBbmLiter !== null ? kapBbmLiter : '',
            KapasitasBBMTeks: kapBbmTeks,
            KonsumsiBBMLiterJam: konsBbm !== null ? konsBbm : '',
            JumlahABK: jumlahAbk !== null ? Math.round(jumlahAbk) : '',
            Akomodasi: akomodasi,
            PeralatanNavigasi: navigasi,
            PeralatanKomunikasi: komunikasi,
            KendaliOperasi: kendali,
            WilayahOperasiTeks: wilayahTeks,
            ProfilUpdatedAt: nowStr
          };
          if (wppDefault) cells.WPPDefault = wppDefault;
          if (pangkalan) cells.PangkalanHomebase = pangkalan;
          if (!existingRow) {
            cells.Homebase_UPT = kendali || pangkalan;
            cells.StatusAktif = true;
            cells.JenisKapal = 'KAPAL_PUSAT';
          } else {
            var curHome = headerMap['Homebase_UPT'] !== undefined ? _mdCleanSingleLine(existingRow[headerMap['Homebase_UPT']]) : '';
            if (!curHome && (kendali || pangkalan)) cells.Homebase_UPT = kendali || pangkalan;
          }
          return cells;
        });
        kapalUpdated = kapalRes.updated;
        kapalCreated = kapalRes.created;
      }

      // 2. Batch upsert Master_Kapal_Mesin
      var mesinUpserted = 0;
      if (mesinRows.length) {
        var mesinSheet = openMasterSheet(SHEET_MASTER.KAPAL_MESIN);
        var mesinRes = _mdBatchUpsertSheet(mesinSheet, 'KapalID', mesinRows, function (row) {
          var rawName = _mdCleanSingleLine(_mdPickField(row, ['kapal_pengawas', 'nama_kapal', 'nama']));
          if (!rawName) return null;
          var kapalId = _mdCanonicalKapalId(rawName);
          if (!kapalId) return null;

          var pj = _mdNormalizePangkalanText(_mdPickField(row, ['penanggung_jawab', 'penanggungjawab']));
          var jmlMesin = _mdParseArmadaNumber(_mdPickField(row, ['jumlah_mesin', 'jumlahmesin']));
          var canonNama = shipNameById[kapalId] || ('KP. ' + rawName.replace(/^KP\.?\s*/i, '').trim());

          if (masterRows.length && !masterIdSet[kapalId]) {
            warnings.push(canonNama + ' (' + kapalId + ') ada di spesifikasi_mesin namun belum terdaftar di sheet master_kapal.');
          }
          if (masterKendaliById[kapalId] && pj && !_mdKendaliCompatible(masterKendaliById[kapalId], pj)) {
            warnings.push('Perbedaan unit penanggung jawab pada ' + canonNama + ': master_kapal tercatat "' +
              masterKendaliById[kapalId] + '", sedangkan spesifikasi_mesin tercatat "' + pj + '".');
          }

          return {
            KapalID: kapalId,
            NamaKapal: canonNama,
            PenanggungJawab: pj,
            JumlahMesin: jmlMesin !== null ? Math.round(jmlMesin) : '',
            MerkMesinUtama: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_utama'])),
            MerkMesinBantu: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu'])),
            MerkMesinHarbour: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu_harbour'])),
            MerkMesinEmergency: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu_emergency'])),
            UpdatedAt: nowStr,
            UpdatedBy: session.userId
          };
        });
        mesinUpserted = mesinRes.updated + mesinRes.created;
      }

      // 3. Batch upsert TX_Kapal_Overhaul
      var overhaulUpserted = 0;
      if (overhaulRows.length) {
        var ohSheet = openMasterSheet(SHEET_MASTER.KAPAL_OVERHAUL);
        var ohRes = _mdBatchUpsertSheet(ohSheet, 'KapalID', overhaulRows, function (row) {
          var rawName = _mdCleanSingleLine(_mdPickField(row, ['kapal_pengawas', 'nama_kapal', 'nama']));
          if (!rawName) return null;
          var kapalId = _mdCanonicalKapalId(rawName);
          if (!kapalId) return null;
          var canonNama = shipNameById[kapalId] || ('KP. ' + rawName.replace(/^KP\.?\s*/i, '').trim());

          if (masterRows.length && !masterIdSet[kapalId] && !mesinRows.length) {
            warnings.push(canonNama + ' (' + kapalId + ') ada di data_overhaul namun belum terdaftar di sheet master_kapal.');
          }

          var rec = {
            KapalID: kapalId,
            NamaKapal: canonNama,
            PenanggungJawab: _mdNormalizePangkalanText(_mdPickField(row, ['penanggung_jawab'])),
            MerkMesinUtama: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_utama'])),
            DayaMesinUtama: _mdCleanSingleLine(_mdPickField(row, ['daya_mesin_utama'])),
            SeriUtamaKiri: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_utama_kiri'])),
            JamKerjaUtamaKiri: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_utama_kiri'])),
            OverhaulUtamaKiri: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_utama_kiri'])),
            SeriUtamaKanan: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_utama_kanan'])),
            JamKerjaUtamaKanan: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_utama_kanan'])),
            OverhaulUtamaKanan: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_utama_kanan'])),
            MerkMesinBantu: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu'])),
            DayaMesinBantu: _mdCleanSingleLine(_mdPickField(row, ['daya_mesin_bantu'])),
            SeriBantuKiri: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_bantu_kiri'])),
            JamKerjaBantuKiri: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_bantu_kiri'])),
            OverhaulBantuKiri: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_bantu_kiri'])),
            SeriBantuKanan: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_bantu_kanan'])),
            JamKerjaBantuKanan: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_bantu_kanan'])),
            OverhaulBantuKanan: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_bantu_kanan', 'overhaul_terakhri_mesin_bantu_kanan'])),
            MerkMesinHarbour: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu_harbour'])),
            DayaMesinHarbour: _mdCleanSingleLine(_mdPickField(row, ['daya_mesin_bantu_harbour'])),
            SeriHarbourTengah: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_bantu_tengah'])),
            JamKerjaHarbourTengah: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_bantu_tengah'])),
            OverhaulHarbourTengah: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_bantu_tengah'])),
            MerkMesinEmergency: _mdCleanSingleLine(_mdPickField(row, ['merk_mesin_bantu_emergency'])),
            DayaMesinEmergency: _mdCleanSingleLine(_mdPickField(row, ['daya_mesin_bantu_emergency'])),
            SeriEmergencyTengah: _mdCleanSingleLine(_mdPickField(row, ['seri_mesin_bantu_emergency_tengah'])),
            JamKerjaEmergencyTengah: _mdNumOrEmpty(_mdPickField(row, ['jam_kerja_mesin_bantu_emergency_tengah'])),
            OverhaulEmergencyTengah: _mdNumOrEmpty(_mdPickField(row, ['overhaul_terakhir_mesin_bantu_emergency_tengah'])),
            MerkShaftGenerator: _mdCleanSingleLine(_mdPickField(row, ['merk_shaft_generator'])),
            AnomaliCatatan: '',
            UpdatedAt: nowStr,
            UpdatedBy: session.userId
          };

          var rowAnom = _mdDetectOverhaulAnomalies(rec);
          if (rowAnom.length) {
            rec.AnomaliCatatan = rowAnom.join('; ');
            anomalies.push(canonNama + ': ' + rowAnom.join('; '));
          }
          return rec;
        });
        overhaulUpserted = ohRes.updated + ohRes.created;
      }

      SpreadsheetApp.flush();
      var totalAffected = kapalUpdated + kapalCreated + mesinUpserted + overhaulUpserted;
      var msg = 'Impor profil armada selesai (' + totalAffected + ' catatan diproses: ' +
        (kapalUpdated + kapalCreated) + ' profil kapal, ' + mesinUpserted + ' spek mesin, ' +
        overhaulUpserted + ' data overhaul).';
      _mdAuditLog(session.userId, 'IMPORT', SHEET_MASTER.KAPAL, _mdCleanSingleLine(p.fileName) || 'IMPORT_XLSX', msg);

      return {
        success: true,
        message: msg,
        summary: {
          kapalUpdated: kapalUpdated,
          kapalCreated: kapalCreated,
          mesinUpserted: mesinUpserted,
          overhaulUpserted: overhaulUpserted,
          warnings: warnings,
          anomalies: anomalies
        }
      };
    });
  } catch (e) {
    Logger.log('[master_importProfilArmada] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// MASTER KAWASAN KONSERVASI
// ===========================================================================

/**
 * Daftar seluruh kawasan konservasi.
 * @param {string} token
 */
function master_getKawasanList(token) {
  try {
    var session = _mdRequireSession(token);
    _mdAssertRead(session);

    var sheet = openMasterSheet(SHEET_MASTER.KAWASAN_KONSERVASI);
    var rows = sheetToObjects(sheet);

    var data = rows.map(_normalizeKawasan);
    data.sort(function (a, b) { return (a.nama || '').localeCompare(b.nama || ''); });

    return { success: true, data: data };
  } catch (e) {
    Logger.log('[master_getKawasanList] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Tambah kawasan konservasi baru.
 * @param {string} token
 * @param {{kawasanId:string, nama:string, provinsi:string, latitude:number|null, longitude:number|null}} params
 */
function master_createKawasan(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kawasanId = _reqText(p.kawasanId, 'KawasanID');
      var nama      = _reqText(p.nama,      'Nama kawasan');
      var provinsi  = _reqText(p.provinsi,  'Provinsi');
      var lat       = _optNumber(p.latitude);
      var lng       = _optNumber(p.longitude);

      var sheet = openMasterSheet(SHEET_MASTER.KAWASAN_KONSERVASI);
      if (findRowByField(sheet, 'KawasanID', kawasanId)) {
        return { success: false, error: 'Kawasan dengan ID ' + kawasanId + ' sudah terdaftar.' };
      }

      appendRowData(sheet, {
        KawasanID: kawasanId, Nama: nama, Provinsi: provinsi,
        Latitude: lat, Longitude: lng
      });

      _mdAuditLog(session.userId, 'CREATE', SHEET_MASTER.KAWASAN_KONSERVASI, kawasanId, 'Tambah kawasan: ' + nama);
      return { success: true, message: 'Kawasan ' + nama + ' berhasil ditambahkan.' };
    });
  } catch (e) {
    Logger.log('[master_createKawasan] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Update kawasan (field opsional — diisi yang berubah saja).
 * @param {string} token
 * @param {{kawasanId:string, nama:string, provinsi:string, latitude:number|null, longitude:number|null}} params
 */
function master_updateKawasan(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kawasanId = _reqText(p.kawasanId, 'KawasanID');

      var sheet = openMasterSheet(SHEET_MASTER.KAWASAN_KONSERVASI);
      var found = findRowByField(sheet, 'KawasanID', kawasanId);
      if (!found) return { success: false, error: 'Kawasan ' + kawasanId + ' tidak ditemukan.' };

      var updates = {};
      if (p.nama !== undefined)      updates.Nama       = _reqText(p.nama, 'Nama kawasan');
      if (p.provinsi !== undefined)  updates.Provinsi   = _reqText(p.provinsi, 'Provinsi');
      if (p.latitude !== undefined)  updates.Latitude   = _optNumber(p.latitude);
      if (p.longitude !== undefined) updates.Longitude  = _optNumber(p.longitude);

      if (Object.keys(updates).length > 0) {
        updateRowCells(sheet, found.rowIndex, updates);
      }

      _mdAuditLog(session.userId, 'UPDATE', SHEET_MASTER.KAWASAN_KONSERVASI, kawasanId,
        'Perbarui kawasan: ' + Object.keys(updates).join(', '));
      return { success: true, message: 'Data kawasan ' + kawasanId + ' diperbarui.' };
    });
  } catch (e) {
    Logger.log('[master_updateKawasan] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Hapus kawasan (fisik — sheet tidak punya kolom StatusAktif).
 * @param {string} token
 * @param {{kawasanId:string}} params
 */
function master_deleteKawasan(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var kawasanId = _reqText((params || {}).kawasanId, 'KawasanID');

      var sheet = openMasterSheet(SHEET_MASTER.KAWASAN_KONSERVASI);
      var found = findRowByField(sheet, 'KawasanID', kawasanId);
      if (!found) return { success: false, error: 'Kawasan ' + kawasanId + ' tidak ditemukan.' };

      sheet.deleteRow(found.rowIndex);

      _mdAuditLog(session.userId, 'DELETE', SHEET_MASTER.KAWASAN_KONSERVASI, kawasanId, 'Hapus kawasan konservasi.');
      return { success: true, message: 'Kawasan ' + kawasanId + ' dihapus.' };
    });
  } catch (e) {
    Logger.log('[master_deleteKawasan] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// MASTER WPP
// ===========================================================================

/**
 * Daftar WPP (read-only). Jika sheet master WPP belum diisi, mengembalikan
 * referensi statis WPP_NRI (dari wpp_final.geojson) sebagai fallback read-only —
 * tanpa menulis apa pun ke sheet. Tanda `fromFallback` di-set true supaya
 * frontend bisa menampilkan catatan "belum disinkronkan".
 *
 * @param {string} token
 * @returns {{success:boolean, data:Array, fromFallback:boolean}}
 */
function master_getWppList(token) {
  try {
    var session = _mdRequireSession(token);
    _mdAssertRead(session);

    var sheet = openMasterSheet(SHEET_MASTER.WPP);
    var rows = sheetToObjects(sheet);

    var fromFallback = rows.length === 0;
    if (fromFallback) rows = WPP_NRI.slice();

    var data = rows.map(function (row) {
      return { WPPCode: String(row.WPPCode), NamaWilayah: String(row.NamaWilayah) };
    });

    return { success: true, data: data, fromFallback: fromFallback };
  } catch (e) {
    Logger.log('[master_getWppList] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Sinkronisi resmi sheet master WPP dari referensi geospasial WPP_NRI.
 * Idempotent: hanya menambah WPP yang belum ada, tidak menimpa baris yang
 * sudah ada (nama wilayah yang diedit manual tetap dipertahankan).
 *
 * @param {string} token
 * @returns {{success:boolean, added:number, total:number}}
 */
function master_syncWpp(token) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertSuperadmin(session);

      var sheet = openMasterSheet(SHEET_MASTER.WPP);
      var added = 0;

      WPP_NRI.forEach(function (w) {
        if (!findRowByField(sheet, 'WPPCode', w.WPPCode)) {
          appendRowData(sheet, { WPPCode: w.WPPCode, NamaWilayah: w.NamaWilayah });
          added++;
        }
      });

      _mdAuditLog(session.userId, 'SYNC', SHEET_MASTER.WPP, '',
        'Sinkronisasi master WPP dari referensi geospasial: ' + added + ' baris baru.');

      var total = sheetToObjects(sheet).length;
      return {
        success: true,
        message: added > 0
          ? 'WPP disinkronkan: ' + added + ' ditambahkan (total ' + total + ').'
          : 'Master WPP sudah lengkap (total ' + total + '). Tidak ada yang ditambahkan.',
        added: added,
        total: total
      };
    });
  } catch (e) {
    Logger.log('[master_syncWpp] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// OPSI (daftar pilihan dinamis) — PRD §5.11 Master Data
// Kelola nilai enum yang bisa ditambah: Amunisi, BBM, Komponen Personil,
// Kategori Pengawakan (DATA_SCHEMA `Opsi`). Preview & add disediakan ke
// SUPERADMIN + DIREKTUR (sama dengan CRUD Kapal/Kawasan master).
// ===========================================================================

/**
 * Seluruh daftar opsi per grup (detail: label, aktif, urutan) untuk halaman
 * Master Data. Read: semua APPROVED — dropdown modul memakainya juga.
 * @param {string} token
 */
function master_getOpsiJenis(token) {
  try {
    var session = _mdRequireSession(token);
    _mdAssertRead(session);

    var groups = {};
    Object.keys(OPSI_KODE).forEach(function (k) {
      groups[OPSI_KODE[k]] = getOpsiDetail(OPSI_KODE[k]);
    });

    return { success: true, data: { groups: groups, labels: OPSI_GROUP_LABEL, kodeList: Object.keys(OPSI_KODE) } };
  } catch (e) {
    Logger.log('[master_getOpsiJenis] ' + e.message);
    return { success: false, error: e.message };
  }
}

/** true bila `kode` adalah grup Opsi yang dikenal. */
function _opsiKodeValid(kode) {
  return Object.keys(OPSI_KODE).indexOf(String(kode || '')) !== -1;
}

/**
 * Tambah satu nilai baru ke sebuah grup opsi.
 * @param {string} token
 * @param {{kode:string, label:string, labelTampil?:string}} params
 */
function master_addOpsiJenis(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kode  = _reqText(p.kode, 'Kode opsi');
      var label = _reqText(p.label, 'Nama opsi').toUpperCase();
      var labelTampil = String(p.labelTampil || '').trim() || label;
      if (!_opsiKodeValid(kode)) {
        return { success: false, error: 'Kode opsi tidak dikenal.' };
      }
      if (label.length > 40) {
        return { success: false, error: 'Nama opsi maksimal 40 karakter.' };
      }
      if (labelTampil.length > 80) {
        return { success: false, error: 'Tampil sebagai maksimal 80 karakter.' };
      }

      var sheet = ensureOpsiSheet();
      var rows  = sheetToObjects(sheet);
      var maxUrutan = 0;
      var exists = false;
      rows.forEach(function (r) {
        if (String(r['Kode']) === kode) {
          var u = Number(r['Urutan']) || 0;
          if (u > maxUrutan) maxUrutan = u;
          if (String(r['Label']) === label) exists = true;
        }
      });
      if (exists) {
        return { success: false, error: 'Nilai "' + label + '" sudah ada di grup ini.' };
      }

      appendRowData(sheet, {
        'Kode':        kode,
        'Urutan':      maxUrutan + 1,
        'Label':       label,
        'LabelTampil': labelTampil,
        'Aktif':       true,
        'DibuatOleh':  session.userId,
        'DibuatAt':    new Date()
      });
      clearOpsiCache();
      _mdAuditLog(session.userId, 'CREATE', SHEET_MASTER.OPSI, kode,
        'Tambah opsi ' + kode + ' = ' + label);

      return { success: true, message: 'Opsi "' + labelTampil + '" ditambahkan ke ' + (OPSI_GROUP_LABEL[kode] || kode) + '.' };
    });
  } catch (e) {
    Logger.log('[master_addOpsiJenis] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Ubah teks tampilan sebuah nilai opsi (kolom `LabelTampil`). Token `Label`
 * tidak diubah — token itulah yang sudah tersimpan di sheet transaksi.
 * @param {string} token
 * @param {{kode:string, label:string, labelTampil:string}} params
 */
function master_setOpsiLabelTampil(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kode  = _reqText(p.kode, 'Kode opsi');
      var label = _reqText(p.label, 'Nama opsi').toUpperCase();
      var labelTampil = String(p.labelTampil || '').trim() || label;
      if (!_opsiKodeValid(kode)) {
        return { success: false, error: 'Kode opsi tidak dikenal.' };
      }
      if (labelTampil.length > 80) {
        return { success: false, error: 'Tampil sebagai maksimal 80 karakter.' };
      }

      var sheet = ensureOpsiSheet();
      var lastCol = sheet.getLastColumn();
      var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
      var col = headers.indexOf('LabelTampil') + 1;
      if (col < 1) {
        return { success: false, error: 'Kolom LabelTampil belum ada. Jalankan setupSeedOpsi() lebih dulu.' };
      }

      var rows = sheetToObjects(sheet);
      var found = null;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i]['Kode']) === kode && String(rows[i]['Label']) === label) {
          found = i + 2; // baris data (header = 1)
          break;
        }
      }
      if (!found) {
        return { success: false, error: 'Nilai "' + label + '" tidak ditemukan di ' + (OPSI_GROUP_LABEL[kode] || kode) + '.' };
      }
      updateRowCells(sheet, found, { 'LabelTampil': labelTampil });
      clearOpsiCache();
      _mdAuditLog(session.userId, 'UPDATE', SHEET_MASTER.OPSI, kode,
        'Ubah teks tampilan ' + kode + ' = ' + label + ' → "' + labelTampil + '"');

      return { success: true, message: 'Teks tampilan "' + label + '" kini "' + labelTampil + '".' };
    });
  } catch (e) {
    Logger.log('[master_setOpsiLabelTampil] ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * Aktif/nonaktifkan satu nilai (non-aktif = tersembunyi dari dropdown baru;
 * data historis tetap aman).
 * @param {string} token
 * @param {{kode:string, label:string, aktif:boolean}} params
 */
function master_setOpsiJenisAktif(token, params) {
  try {
    return withLock(function () {
      var session = _mdRequireSession(token);
      _mdAssertWrite(session);

      var p = params || {};
      var kode  = _reqText(p.kode, 'Kode opsi');
      var label = _reqText(p.label, 'Nama opsi').toUpperCase();
      var aktif = p.aktif === true || p.aktif === 'true';
      if (!_opsiKodeValid(kode)) {
        return { success: false, error: 'Kode opsi tidak dikenal.' };
      }

      var sheet = ensureOpsiSheet();
      var rows  = sheetToObjects(sheet);
      var found = null;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i]['Kode']) === kode && String(rows[i]['Label']) === label) {
          found = i + 2; // baris data (header = 1)
          break;
        }
      }
      if (!found) {
        return { success: false, error: 'Nilai "' + label + '" tidak ditemukan di ' + (OPSI_GROUP_LABEL[kode] || kode) + '.' };
      }
      updateRowCells(sheet, found, { 'Aktif': aktif });
      clearOpsiCache();
      _mdAuditLog(session.userId, 'UPDATE', SHEET_MASTER.OPSI, kode,
        'Ubah status opsi ' + kode + ' = ' + label + ' → ' + (aktif ? 'aktif' : 'non-aktif'));

      return { success: true, message: 'Opsi "' + label + '" kini ' + (aktif ? 'aktif' : 'non-aktif') + '.' };
    });
  } catch (e) {
    Logger.log('[master_setOpsiJenisAktif] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// HELPER NORMALISASI & VALIDASI
// ===========================================================================

function _normalizeKapal(row) {
  var kelasRaw = String(row['Kelas'] === undefined || row['Kelas'] === null ? '' : row['Kelas']);
  var kelasKapalRaw = String(row['KelasKapal'] === undefined || row['KelasKapal'] === null ? '' : row['KelasKapal']);
  var panjangRaw = _cleanNullableNumber(row['PanjangMeter']);
  var cls = (typeof _dashResolveShipClass === 'function')
    ? _dashResolveShipClass(kelasKapalRaw, kelasRaw, panjangRaw)
    : { kelasKapal: kelasKapalRaw, kelasRomawi: '', kelasLabel: '', panjangMeter: panjangRaw };
  var tahunRaw = _cleanNullableNumber(row['TahunPembuatan']);
  var bbmLiter = _cleanNullableNumber(row['KapasitasBBMLiter']);
  var bbmKons = _cleanNullableNumber(row['KonsumsiBBMLiterJam']);
  var abk = _cleanNullableNumber(row['JumlahABK']);
  var materialStr = _mdCleanSingleLine(row['Material']);
  var updStr = _mdCleanSingleLine(row['ProfilUpdatedAt']);
  return {
    kapalId:             String(row['KapalID']      === undefined || row['KapalID']      === null ? '' : row['KapalID']),
    nama:                String(row['Nama']         === undefined || row['Nama']         === null ? '' : row['Nama']),
    kelas:               kelasRaw,
    kelasKapal:          cls.kelasKapal,
    kelasRomawi:         cls.kelasRomawi,
    kelasLabel:          cls.kelasLabel,
    panjangMeter:        cls.panjangMeter,
    homebaseUpt:         String(row['Homebase_UPT'] === undefined || row['Homebase_UPT'] === null ? '' : row['Homebase_UPT']),
    pangkalanHomebase:   _mdCleanSingleLine(row['PangkalanHomebase']),
    wppDefault:          _mdCleanSingleLine(row['WPPDefault']),
    tahunPembuatan:      tahunRaw,
    kapasitasBbmLiter:   bbmLiter,
    konsumsiBbmLiterJam: bbmKons,
    jumlahAbk:           abk,
    kendaliOperasi:      _mdCleanSingleLine(row['KendaliOperasi']),
    wilayahOperasiTeks:  _mdCleanSingleLine(row['WilayahOperasiTeks']),
    profilUpdatedAt:     updStr,
    hasProfilLengkap:    Boolean(tahunRaw || bbmLiter || materialStr),
    jenisKapal:          String(row['JenisKapal']   === undefined || row['JenisKapal']   === null ? '' : String(row['JenisKapal']).toUpperCase()),
    statusAktif:         row['StatusAktif'] === true || String(row['StatusAktif']) === 'true' ||
                         String(row['StatusAktif']) === 'TRUE' || row['StatusAktif'] === 1
  };
}

function _normalizeKawasan(row) {
  return {
    kawasanId: String(row['KawasanID'] === undefined || row['KawasanID'] === null ? '' : row['KawasanID']),
    nama:      String(row['Nama']      === undefined || row['Nama'] === null ? '' : row['Nama']),
    provinsi:  String(row['Provinsi']  === undefined || row['Provinsi'] === null ? '' : row['Provinsi']),
    latitude:  _cleanNullableNumber(row['Latitude']),
    longitude: _cleanNullableNumber(row['Longitude'])
  };
}

function _cleanNullableNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = parseFloat(v);
  return isNaN(n) ? null : n;
}

function _reqText(val, label) {
  var s = String(val === undefined || val === null ? '' : val).trim();
  if (!s) throw new Error(label + ' wajib diisi.');
  return s;
}

function _optText(val) {
  return String(val === undefined || val === null ? '' : val).trim();
}

/**
 * Wajib diisi DAN harus berupa token yang terdaftar di sheet `Opsi` pada grup
 * enum tertentu (sumber tunggal seluruh enum domain). `getOpsiList` sudah
 * menyimpan hanya `Label` yang punya `LabelTampil` terisi.
 * @param {string} val
 * @param {string} label nama field untuk pesan error
 * @param {string} kode grup enum (OPSI_KODE)
 * @returns {string} token uppercase
 */
function _reqOpsi(val, label, kode) {
  var s = String(val === undefined || val === null ? '' : val).trim().toUpperCase();
  if (!s) throw new Error(label + ' wajib diisi.');
  if (getOpsiList(kode).indexOf(s) === -1) {
    throw new Error(label + ' "' + s + '" tidak valid — pilih dari daftar.');
  }
  return s;
}

function _optBool(val, defaultVal) {
  if (val === undefined || val === null) return defaultVal;
  return val === true || String(val).toLowerCase() === 'true' || val === 1;
}

function _optNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  var n = parseFloat(val);
  if (isNaN(n)) throw new Error('Latitude/Longitude harus berupa angka.');
  return n;
}

// ===========================================================================
// HELPER IMPOR & NORMALISASI PROFIL ARMADA
// ===========================================================================

function _mdCleanStr(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map(function (line) { return line.replace(/[ \t]+/g, ' ').trim(); })
    .filter(function (line, idx, arr) { return line !== '' || (idx > 0 && idx < arr.length - 1); })
    .join('\n')
    .trim();
}

function _mdCleanSingleLine(val) {
  return _mdCleanStr(val).replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

function _mdPickField(obj, keys) {
  if (!obj) return '';
  for (var i = 0; i < keys.length; i++) {
    if (obj[keys[i]] !== undefined && obj[keys[i]] !== null && String(obj[keys[i]]).trim() !== '') {
      return obj[keys[i]];
    }
  }
  return '';
}

function _mdParseArmadaNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return isNaN(raw) ? null : raw;
  var lines = _mdCleanStr(raw).split('\n').filter(function (l) { return l !== ''; });
  if (!lines.length) return null;
  var m = lines[0].match(/\d[\d.,]*/);
  if (!m) return null;
  var tok = m[0];
  var hasDot = tok.indexOf('.') !== -1;
  var hasComma = tok.indexOf(',') !== -1;
  if (hasDot && hasComma) {
    tok = tok.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    tok = tok.replace(',', '.');
  } else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(tok)) {
    tok = tok.replace(/\./g, '');
  }
  var n = parseFloat(tok);
  return isNaN(n) ? null : n;
}

function _mdNumOrEmpty(raw) {
  var n = _mdParseArmadaNumber(raw);
  return n === null ? '' : n;
}

function _mdCanonicalKapalId(rawName) {
  var s = _mdCleanSingleLine(rawName).toUpperCase().replace(/^KP\.?\s*/, '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  var pad2 = function (n) {
    var num = parseInt(n, 10);
    return (num < 10 ? '0' : '') + String(num);
  };
  var m;
  if ((m = s.match(/^ORCA\s*0*(\d+)$/))) return 'KP-ORCA-' + pad2(m[1]);
  if ((m = s.match(/^BARAKUDA\s*0*(\d+)$/))) return 'KP-BARAKUDA-' + pad2(m[1]);
  if ((m = s.match(/^PAUS\s*0*(\d+)$/))) return 'KP-PAUS-' + pad2(m[1]);
  if ((m = s.match(/^AKAR\s+BAHAR(?:\s*0*(\d+))?$/))) return 'KP-AKAR-BAHAR-' + pad2(m[1] || '1');
  if ((m = s.match(/^(?:HIU\s+MACAN\s+TUTUL|H\.?\s*M\.?\s*TUTUL)\s*0*(\d+)$/))) return 'KP-HM-TUTUL-' + pad2(m[1]);
  if ((m = s.match(/^HIU\s+MACAN\s*0*(\d+)$/))) return 'KP-HIU-MACAN-' + pad2(m[1]);
  if ((m = s.match(/^HIU\s*0*(\d+)$/))) return 'KP-HIU-' + pad2(m[1]);
  return 'KP-' + s.replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function _mdInferSeriesFromId(kapalId) {
  if (kapalId.indexOf('KP-ORCA-') === 0) return 'ORCA';
  if (kapalId.indexOf('KP-BARAKUDA-') === 0) return 'BARAKUDA';
  if (kapalId.indexOf('KP-PAUS-') === 0) return 'PAUS';
  if (kapalId.indexOf('KP-HM-TUTUL-') === 0) return 'TUTUL';
  if (kapalId.indexOf('KP-HIU-MACAN-') === 0) return 'HIU_MACAN';
  if (kapalId.indexOf('KP-HIU-') === 0) return 'HIU';
  if (kapalId.indexOf('KP-AKAR-BAHAR-') === 0) return 'AKAR_BAHAR';
  return '';
}

function _mdExtractFirstWpp(raw) {
  var m = _mdCleanSingleLine(raw).match(/\b(57[1-3]|71[1-8])\b/);
  return m ? m[1] : '';
}

function _mdNormalizePangkalanText(raw) {
  var cleaned = _mdCleanSingleLine(raw);
  if (!cleaned) return '';
  return (typeof utils_normPangkalanLabel === 'function')
    ? utils_normPangkalanLabel(cleaned)
    : cleaned;
}

function _mdKendaliCompatible(kendali, pj) {
  var a = String(kendali || '').toLowerCase();
  var b = String(pj || '').toLowerCase();
  if (!a || !b) return true;
  if (a.indexOf('direktorat pengendalian operasi') !== -1 || b.indexOf('dit. poa') !== -1 || b.indexOf('dit poa') !== -1) {
    return (a.indexOf('direktorat') !== -1 && (b.indexOf('dit') !== -1 || b.indexOf('direktorat') !== -1));
  }
  var uA = (typeof utils_findUptPangkalan === 'function') ? utils_findUptPangkalan(a) : null;
  var uB = (typeof utils_findUptPangkalan === 'function') ? utils_findUptPangkalan(b) : null;
  if (uA && uB) return uA.id === uB.id;
  return a === b;
}

function _mdDetectOverhaulAnomalies(rec) {
  var slots = [
    { label: 'Mesin Utama Kiri',   jk: rec.JamKerjaUtamaKiri,       oh: rec.OverhaulUtamaKiri },
    { label: 'Mesin Utama Kanan',  jk: rec.JamKerjaUtamaKanan,      oh: rec.OverhaulUtamaKanan },
    { label: 'Mesin Bantu Kiri',   jk: rec.JamKerjaBantuKiri,       oh: rec.OverhaulBantuKiri },
    { label: 'Mesin Bantu Kanan',  jk: rec.JamKerjaBantuKanan,      oh: rec.OverhaulBantuKanan },
    { label: 'Harbour Generator',  jk: rec.JamKerjaHarbourTengah,   oh: rec.OverhaulHarbourTengah },
    { label: 'Emergency Generator',jk: rec.JamKerjaEmergencyTengah, oh: rec.OverhaulEmergencyTengah }
  ];
  var notes = [];
  for (var i = 0; i < slots.length; i++) {
    var s = slots[i];
    var jk = typeof s.jk === 'number' ? s.jk : null;
    var oh = typeof s.oh === 'number' ? s.oh : null;
    if (oh !== null && jk !== null && oh > 0 && jk > 0 && oh > jk) {
      notes.push(s.label + ': overhaul terakhir (' + oh + ') melebihi jam kerja (' + jk + ')');
    }
    if (jk !== null && jk >= 100000) {
      notes.push(s.label + ': jam kerja outlier (' + jk + ' jam)');
    }
  }
  return notes;
}

function _mdBatchUpsertSheet(sheet, keyCol, rawRows, rowBuilderFn) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) return { updated: 0, created: 0 };
  var matrix = lastRow >= 1 ? sheet.getRange(1, 1, lastRow, lastCol).getValues() : [];
  if (!matrix.length) return { updated: 0, created: 0 };

  var headers = matrix[0].map(function (h) { return String(h || '').trim(); });
  var headerMap = {};
  for (var c = 0; c < headers.length; c++) {
    headerMap[headers[c]] = c;
  }
  var keyIdx = headerMap[keyCol];
  if (keyIdx === undefined) throw new Error('Kolom kunci "' + keyCol + '" tidak ditemukan di sheet.');

  var rowIdxByKey = {};
  for (var r = 1; r < matrix.length; r++) {
    while (matrix[r].length < headers.length) matrix[r].push('');
    var k = String(matrix[r][keyIdx] || '').trim();
    if (k) rowIdxByKey[k] = r;
  }

  var updated = 0;
  var created = 0;
  for (var i = 0; i < rawRows.length; i++) {
    var src = rawRows[i];
    if (!src || typeof src !== 'object') continue;
    var provisionalId = _mdCanonicalKapalId(_mdPickField(src, ['nama_kapal', 'kapal_pengawas', 'nama']));
    var existingIdx = provisionalId && rowIdxByKey[provisionalId] !== undefined ? rowIdxByKey[provisionalId] : -1;
    var existingRow = existingIdx !== -1 ? matrix[existingIdx] : null;
    var obj = rowBuilderFn(src, existingRow, headerMap);
    if (!obj || !obj[keyCol]) continue;

    var idVal = String(obj[keyCol]).trim();
    var targetIdx = rowIdxByKey[idVal] !== undefined ? rowIdxByKey[idVal] : -1;
    if (targetIdx !== -1) {
      var targetRow = matrix[targetIdx];
      Object.keys(obj).forEach(function (colName) {
        if (headerMap[colName] !== undefined) {
          targetRow[headerMap[colName]] = obj[colName];
        }
      });
      updated++;
    } else {
      var newRow = headers.map(function (colName) {
        return obj[colName] !== undefined ? obj[colName] : '';
      });
      rowIdxByKey[idVal] = matrix.length;
      matrix.push(newRow);
      created++;
    }
  }

  if (matrix.length > 1) {
    sheet.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
  }
  return { updated: updated, created: created };
}

// ===========================================================================
// LOG & NOTIFIKASI
// ===========================================================================

function _mdAuditLog(userId, aksi, sheetTarget, rowIdTarget, alasan) {
  try {
    appendRowData(openLogSheet(SHEET_LOG.AUDIT_LOG), {
      'LogID':       'LOG-' + Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase(),
      'UserID':      userId,
      'Aksi':        aksi,
      'SheetTarget': sheetTarget,
      'RowIDTarget': rowIdTarget,
      'Alasan':      alasan,
      'Timestamp':   new Date()
    });
  } catch (e) {
    Logger.log('[_mdAuditLog] ' + e.message);
  }
}