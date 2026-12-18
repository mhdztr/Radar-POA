/**
 * utils/Constants.js
 * Radar POA — Rekapitulasi Data Strategis POA
 * Direktorat Pengendalian Operasi Armada (Dit. POA), Ditjen PSDKP - KKP RI
 */

// ===========================================================================
// NAMA SPREADSHEET
// ===========================================================================
var SS_NAME = {
  MASTER: 'RadarPOA_Master_DB',
  PUSAT: 'RadarPOA_Pusat_DB',
  LOOKER_MART: 'RadarPOA_Looker_Mart',
  SIKAP: 'RadarPOA_SIKAP_DB',
  NAKHODA: 'RadarPOA_Nakhoda_DB',
  SISTIK: 'RadarPOA_Sistik_DB',
  SIAGA: 'RadarPOA_Siaga_DB',
  OPERASI: 'RadarPOA_Operasi_DB'
};

var DEFAULT_OPERASI_SS_ID = '1CNpDiiOxG-56Tf6hzU3LiOI-oSoOoDvgV4UW06ilApM';
var DEFAULT_IKU_SS_ID = '1xftrRTAxTiWCPXMGKkYk-PMFhamoih9BV6Mued9Sf-o';
var DEFAULT_IKU_SHEET_NAME = 'IKU 2026';
var DEFAULT_IKU_GID = '202602';
var LEGACY_IKU_SS_IDS = ['1eC4pYxFfACznqNEsyGT9Br63SnrGrrYp'];

var SHEET_OPERASI = {
  DATA_KAPAL: 'DATA_KAPAL',
  DATA_RUMPON: 'DATA_RUMPON',
  JADWAL_OPERASI: 'JADWAL_OPERASI',
  REF_PELANGGARAN: 'REF_PELANGGARAN',
  QUALITY_KAPAL: 'QUALITY_KAPAL',
  QUALITY_RUMPON: 'QUALITY_RUMPON'
};

// ===========================================================================
// NAMA SHEET — PUSAT (RadarPOA_Pusat_DB)
// ===========================================================================
var SHEET_PUSAT = {
  KEGIATAN_DIREKTORAT: 'TX_KegiatanDirektorat',
  EVIDENCE: 'TX_Evidence',
  CACHE_SNAPSHOT: 'Cache_Snapshot_Ikhtisar',
  MASTER_IKU: 'Master_IKU',
  IKU_CAPAIAN: 'TX_IKU_Capaian'
};

var SHEET_TX = SHEET_PUSAT;

// ===========================================================================
// NAMA SHEET — SATELIT SIKAP (RadarPOA_SIKAP_DB) & NAKHODA (RadarPOA_Nakhoda_DB)
// ===========================================================================
var SHEET_SIKAP = {
  TATA_USAHA: 'TX_TataUsaha',
  ANGGARAN_RO: 'TX_Anggaran_RO',
  PAKET_PROGRES: 'TX_Paket_Progres',
  PEGAWAI: 'TX_TU_Pegawai',
  PEGAWAI_MASTER: 'Master_Pegawai_POA',
  STANDAR_PELATIHAN: 'Master_Standar_Pelatihan',
  PELATIHAN_PEGAWAI: 'TX_TU_Pelatihan_Pegawai',
  BMN_ASET: 'TX_BMN_Aset',
  BMN_PENGHAPUSAN: 'TX_BMN_Penghapusan',
  MASTER_PAKET: 'Master_Paket'
};

var SHEET_NAKHODA = {
  PENGAWAKAN_AKN: 'TX_Pengawakan_AKN',
  PENGAWAKAN_KEGIATAN: 'TX_Pengawakan_Kegiatan',
  KEGIATAN_PESERTA: 'TX_Kegiatan_Peserta',
  PELATIHAN_AWAK: 'TX_Pelatihan_Awak',
  PENUGASAN_KAPAL: 'TX_Penugasan_Kapal',
  KONFIRMASI_MINGGUAN: 'TX_Konfirmasi_Mingguan',
  MASTER_AWAK: 'Master_Awak',
  MASTER_STANDAR_PELATIHAN: 'Master_Standar_Pelatihan',
  MASTER_SAFE_MANNING: 'Master_SafeManning'
};

// ===========================================================================
// NAMA SHEET — MASTER & LOG
// ===========================================================================
var SHEET_MASTER = {
  KAPAL: 'Kapal',
  KAPAL_MESIN: 'Master_Kapal_Mesin',
  KAPAL_OVERHAUL: 'TX_Kapal_Overhaul',
  KAWASAN_KONSERVASI: 'Kawasan_Konservasi',
  WPP: 'WPP',
  DIVISI: 'Divisi',
  USERS: 'Users',
  OPSI: 'Opsi'
};

var SHEET_LOG = {
  APPROVAL_QUEUE: 'Approval_Queue',
  AUDIT_LOG: 'Audit_Log',
  NOTIFICATIONS: 'Notifications'
};

var SHEET_MART = {
  IKHTISAR_NASIONAL: 'Mart_Ikhtisar_Nasional'
};

// ===========================================================================
// KOLOM STANDAR & ENUM
// ===========================================================================
var STD_COLS = [
  'RowID', 'DivisiID', 'Periode', 'SubmittedBy', 'Timestamp',
  'Status', 'SupersedesRowID', 'VoidReason', 'VoidedBy', 'VoidedAt'
];

var ROLE = {
  SUPERADMIN: 'SUPERADMIN',
  DIREKTUR: 'DIREKTUR',
  KADIV: 'KADIV',
  STAF: 'STAF'
};

var USER_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  NONAKTIF: 'NONAKTIF'
};

var ROW_STATUS = {
  ACTIVE: 'ACTIVE',
  SUPERSEDED: 'SUPERSEDED',
  VOID: 'VOID'
};

var DIVISI_ID = {
  PUSAT: 'PUSAT',
  TU: 'DIV-TU',
  OPS: 'DIV-OPS',
  INTEL: 'DIV-INTEL',
  PANTAU: 'DIV-PANTAU',
  RAWAT: 'DIV-RAWAT',
  LOG: 'DIV-LOG',
  AWAK: 'DIV-AWAK'
};

var DIVISI_DEFAULT_ROWS = [
  ['DIV-TU',     'Sub Bagian Tata Usaha',                                              'Sub Bagian Tata Usaha (SIKAP)',                                    'TU'],
  ['DIV-AWAK',   'Tim Kerja Pengawakan Armada Pengawasan',                            'Tim Kerja Pengawakan Armada Pengawasan (Nakhoda)',                'AWAK'],
  ['DIV-LOG',    'Tim Kerja Penyediaan Logistik Armada Pengawasan',                    'Tim Kerja Penyediaan Logistik Armada Pengawasan (Sistik)',        'LOG'],
  ['DIV-RAWAT',  'Tim Kerja Pemeliharaan dan Perawatan Armada Pengawasan',            'Tim Kerja Pemeliharaan dan Perawatan Armada Pengawasan (Siaga)',  'RAWAT'],
  ['DIV-INTEL',  'Tim Kerja Pengendalian Sistem Informasi Intelijen Kapal Pengawas',  'Tim Kerja Pengendalian Sistem Informasi Intelijen Kapal Pengawas','INTEL'],
  ['DIV-PANTAU', 'Tim Kerja Pelayanan Sistem Pemantauan Kapal Perikanan',             'Tim Kerja Pelayanan Sistem Pemantauan Kapal Perikanan',           'PANTAU'],
  ['DIV-OPS',    'Subdirektorat Operasi Kapal Pengawas dan Pesawat Patroli',          'Subdirektorat Operasi Kapal Pengawas dan Pesawat Patroli',        'OPS']
];

var AKN_KATEGORI_LIST = ['PNS', 'P3K', 'P3K_PARUH_WAKTU', 'PJLP'];

var OPSI_KODE = {
  AMUNISI: 'AMUNISI',
  BBM: 'BBM',
  KOM_PERSONIL: 'KOM_PERSONIL',
  AWAK_KATEGORI: 'AWAK_KATEGORI',
  AWAK_SCOPE: 'AWAK_SCOPE',
  RAWAT_LOKASI: 'RAWAT_LOKASI',
  RAWAT_TAHAP: 'RAWAT_TAHAP',
  RAWAT_KATEGORI: 'RAWAT_KATEGORI',
  OPS_RIKSA_KATEGORI: 'OPS_RIKSA_KATEGORI',
  OPS_HARI_KATEGORI: 'OPS_HARI_KATEGORI',
  KAPAL_JENIS: 'KAPAL_JENIS'
};

var OPSI_GROUP_LABEL = {
  AMUNISI: 'Jenis Amunisi',
  BBM: 'Jenis BBM',
  KOM_PERSONIL: 'Komponen Personil',
  AWAK_KATEGORI: 'Kategori Pengawakan',
  AWAK_SCOPE: 'Scope Pengawakan',
  RAWAT_LOKASI: 'Lokasi Docking',
  RAWAT_TAHAP: 'Tahap Docking',
  RAWAT_KATEGORI: 'Kategori Pekerjaan',
  OPS_RIKSA_KATEGORI: 'Kategori Riksa',
  OPS_HARI_KATEGORI: 'Kategori Hari Operasi',
  KAPAL_JENIS: 'Jenis Kapal'
};

// ===========================================================================
// EVIDENCE — Drive Folder Pusat & Batas Ukuran
// ===========================================================================
var EVIDENCE_ROOT_FOLDER = 'POA_Evidence_Pusat';
var EVIDENCE_LIMIT_BYTES = {
  FILE: 15 * 1024 * 1024,
  VIDEO: 50 * 1024 * 1024
};

// ===========================================================================
// WPP NRI — Referensi Geospasial WPP 571 - 718
// ===========================================================================
var WPP_NRI = [
  { WPPCode: '571', NamaWilayah: 'WPP 571' },
  { WPPCode: '572', NamaWilayah: 'WPP 572' },
  { WPPCode: '573', NamaWilayah: 'WPP 573' },
  { WPPCode: '711', NamaWilayah: 'WPP 711' },
  { WPPCode: '712', NamaWilayah: 'WPP 712' },
  { WPPCode: '713', NamaWilayah: 'WPP 713' },
  { WPPCode: '714', NamaWilayah: 'WPP 714' },
  { WPPCode: '715', NamaWilayah: 'WPP 715' },
  { WPPCode: '716', NamaWilayah: 'WPP 716' },
  { WPPCode: '717', NamaWilayah: 'WPP 717' },
  { WPPCode: '718', NamaWilayah: 'WPP 718' }
];

// ===========================================================================
// 20 UPT PANGKALAN PSDKP (Permen KP Nomor 19 Tahun 2026)
// ===========================================================================
var UPT_PANGKALAN_PSDKP = [
  { id: 'UPT-JKT', nama: 'Pangkalan PSDKP Kelas I Jakarta', singkat: 'Jakarta', kelas: 'Kelas I', kelasNum: 1, lokasi: 'Kota Administrasi Jakarta Utara', wpp: ['711', '712', '713', '571', '572', '573'], satwas: ['Pandeglang', 'Indramayu', 'Serang', 'Cirebon', 'Tegal', 'Sukabumi', 'Pangandaran'], aliases: ['jakarta', 'muara baru', 'cirebon', 'tegal', 'indramayu', 'serang', 'pandeglang', 'sukabumi', 'pangandaran'], lat: -6.1000, lng: 106.8010 },
  { id: 'UPT-BTG', nama: 'Pangkalan PSDKP Kelas I Bitung', singkat: 'Bitung', kelas: 'Kelas I', kelasNum: 1, lokasi: 'Kota Bitung', wpp: ['713', '714', '715', '716', '717', '718'], satwas: ['Manado', 'Gorontalo', 'Palu', 'Mamuju'], aliases: ['bitung', 'manado', 'gorontalo', 'palu', 'mamuju'], lat: 1.4450, lng: 125.1930 },
  { id: 'UPT-ACH', nama: 'Pangkalan PSDKP Kelas II Aceh', singkat: 'Aceh', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Banda Aceh', wpp: ['571', '572'], satwas: ['Aceh Barat', 'Aceh Selatan', 'Langsa', 'Sibolga'], aliases: ['aceh', 'banda aceh', 'lampulo', 'sibolga', 'langsa'], lat: 5.5650, lng: 95.3200 },
  { id: 'UPT-MDN', nama: 'Pangkalan PSDKP Kelas II Medan', singkat: 'Medan', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Medan', wpp: ['571'], satwas: ['Asahan', 'Dumai'], aliases: ['medan', 'belawan', 'asahan', 'dumai'], lat: 3.7880, lng: 98.6900 },
  { id: 'UPT-BTM', nama: 'Pangkalan PSDKP Kelas II Batam', singkat: 'Batam', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Batam', wpp: ['711'], satwas: ['Karimun', 'Jambi', 'Tanjungpinang', 'Bangka', 'Belitung'], aliases: ['batam', 'karimun', 'jambi', 'tanjungpinang', 'bangka', 'belitung'], lat: 1.1190, lng: 104.0530 },
  { id: 'UPT-CLP', nama: 'Pangkalan PSDKP Kelas II Cilacap', singkat: 'Cilacap', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kabupaten Cilacap', wpp: ['573', '712'], satwas: ['Yogyakarta', 'Trenggalek', 'Malang', 'Banyuwangi'], aliases: ['cilacap', 'yogyakarta', 'trenggalek', 'malang', 'banyuwangi'], lat: -7.7340, lng: 109.0200 },
  { id: 'UPT-PTK', nama: 'Pangkalan PSDKP Kelas II Pontianak', singkat: 'Pontianak', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Pontianak', wpp: ['711', '712'], satwas: ['Sambas', 'Kapuas Hulu', 'Ketapang', 'Kotawaringin Barat'], aliases: ['pontianak', 'sambas', 'ketapang', 'kotawaringin'], lat: -0.0390, lng: 109.3220 },
  { id: 'UPT-BLI', nama: 'Pangkalan PSDKP Kelas II Bali', singkat: 'Bali', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Denpasar', wpp: ['713', '573'], satwas: ['Jembrana', 'Lombok Timur', 'Sumbawa'], aliases: ['bali', 'benoa', 'denpasar', 'jembrana', 'lombok', 'sumbawa'], lat: -8.7440, lng: 115.2110 },
  { id: 'UPT-TUL', nama: 'Pangkalan PSDKP Kelas II Tual', singkat: 'Tual', kelas: 'Kelas II', kelasNum: 2, lokasi: 'Kota Tual', wpp: ['714', '718'], satwas: ['Kepulauan Aru', 'Kepulauan Tanimbar', 'Kaimana'], aliases: ['tual', 'aru', 'tanimbar', 'kaimana'], lat: -5.6350, lng: 132.7490 },
  { id: 'UPT-PDG', nama: 'Pangkalan PSDKP Kelas III Padang', singkat: 'Padang', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Padang', wpp: ['711', '712', '572'], satwas: ['Palembang', 'Bandar Lampung', 'Bengkulu'], aliases: ['padang', 'palembang', 'lampung', 'bengkulu'], lat: -0.9471, lng: 100.3630 },
  { id: 'UPT-NTN', nama: 'Pangkalan PSDKP Kelas III Natuna', singkat: 'Natuna', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kabupaten Natuna', wpp: ['711'], satwas: ['Kepulauan Anambas'], aliases: ['natuna', 'ranai', 'anambas'], lat: 3.9450, lng: 108.3830 },
  { id: 'UPT-PTI', nama: 'Pangkalan PSDKP Kelas III Pati', singkat: 'Pati', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kabupaten Pati', wpp: ['712'], satwas: ['Lamongan', 'Surabaya', 'Probolinggo'], aliases: ['pati', 'lamongan', 'surabaya', 'probolinggo'], lat: -6.7487, lng: 111.0380 },
  { id: 'UPT-TRK', nama: 'Pangkalan PSDKP Kelas III Tarakan', singkat: 'Tarakan', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Tarakan', wpp: ['712', '713', '716'], satwas: ['Sebatik', 'Balikpapan', 'Berau', 'Kotabaru', 'Banjarmasin'], aliases: ['tarakan', 'sebatik', 'balikpapan', 'berau', 'kotabaru', 'banjarmasin'], lat: 3.2970, lng: 117.5910 },
  { id: 'UPT-KPG', nama: 'Pangkalan PSDKP Kelas III Kupang', singkat: 'Kupang', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Kupang', wpp: ['713', '714', '573'], satwas: ['Flores Timur', 'Sumba Timur', 'Labuan Bajo'], aliases: ['kupang', 'flores', 'sumba', 'labuan bajo'], lat: -10.1770, lng: 123.5830 },
  { id: 'UPT-MKS', nama: 'Pangkalan PSDKP Kelas III Makassar', singkat: 'Makassar', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Makassar', wpp: ['713', '714'], satwas: ['Kendari', 'Bulukumba'], aliases: ['makassar', 'kendari', 'bulukumba'], lat: -5.1350, lng: 119.4120 },
  { id: 'UPT-THN', nama: 'Pangkalan PSDKP Kelas III Tahuna', singkat: 'Tahuna', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kabupaten Kepulauan Sangihe', wpp: ['716'], satwas: ['Kepulauan Talaud'], aliases: ['tahuna', 'sangihe', 'talaud'], lat: 3.6110, lng: 125.4940 },
  { id: 'UPT-AMB', nama: 'Pangkalan PSDKP Kelas III Ambon', singkat: 'Ambon', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Ambon', wpp: ['714', '715'], satwas: ['Banda', 'Seram'], aliases: ['ambon', 'banda', 'seram'], lat: -3.6950, lng: 128.1810 },
  { id: 'UPT-TTE', nama: 'Pangkalan PSDKP Kelas III Ternate', singkat: 'Ternate', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kota Ternate', wpp: ['714', '715', '716'], satwas: ['Halmahera Selatan', 'Halmahera Tengah', 'Halmahera Utara', 'Kepulauan Sula'], aliases: ['ternate', 'halmahera', 'sula'], lat: 0.7893, lng: 127.3870 },
  { id: 'UPT-BIK', nama: 'Pangkalan PSDKP Kelas III Biak', singkat: 'Biak', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kabupaten Biak Numfor', wpp: ['715', '717'], satwas: ['Sorong', 'Jayapura', 'Manokwari', 'Nabire'], aliases: ['biak', 'sorong', 'jayapura', 'manokwari', 'nabire'], lat: -1.1860, lng: 136.0820 },
  { id: 'UPT-MRK', nama: 'Pangkalan PSDKP Kelas III Merauke', singkat: 'Merauke', kelas: 'Kelas III', kelasNum: 3, lokasi: 'Kabupaten Merauke', wpp: ['718'], satwas: ['Mimika'], aliases: ['merauke', 'mimika'], lat: -8.4932, lng: 140.4018 }
];

function utils_normPangkalanLabel(raw) {
  var s = String(raw === null || raw === undefined ? '' : raw).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.replace(/\bStasiun\s+PSDKP\b/gi, 'Pangkalan PSDKP')
    .replace(/^Stasiun\s+/i, 'Pangkalan ')
    .replace(/\bCIlacap\b/g, 'Cilacap');
}

function utils_findUptPangkalan(rawText) {
  var q = String(rawText || '').trim().toLowerCase();
  if (!q) return null;
  var i, u, j;
  for (i = 0; i < UPT_PANGKALAN_PSDKP.length; i++) {
    u = UPT_PANGKALAN_PSDKP[i];
    if (q.indexOf(u.singkat.toLowerCase()) !== -1) return u;
  }
  for (i = 0; i < UPT_PANGKALAN_PSDKP.length; i++) {
    u = UPT_PANGKALAN_PSDKP[i];
    var aliases = u.aliases || [];
    for (j = 0; j < aliases.length; j++) {
      if (q.indexOf(aliases[j]) !== -1) return u;
    }
  }
  return null;
}

// ===========================================================================
// PROPERTI KEY — PropertiesService
// ===========================================================================
var PROP_KEY = {
  MASTER_SS_ID: 'MASTER_SS_ID',
  PUSAT_SS_ID: 'PUSAT_SS_ID',
  LOG_SS_ID: 'LOG_SS_ID',
  LOOKER_MART_SS_ID: 'LOOKER_MART_SS_ID',
  LOOKER_TRIGGER_ID: 'LOOKER_TRIGGER_ID',
  LOOKER_MART_LAST_SYNC: 'LOOKER_MART_LAST_SYNC',
  SIKAP_SS_ID: 'SIKAP_SS_ID',
  TU_SS_ID: 'TU_SS_ID',
  NAKHODA_SS_ID: 'NAKHODA_SS_ID',
  AWAK_SS_ID: 'AWAK_SS_ID',
  SISTIK_SS_ID: 'SISTIK_SS_ID',
  SIAGA_SS_ID: 'SIAGA_SS_ID',
  OPERASI_SS_ID: 'OPERASI_SS_ID',
  IKU_SS_ID: 'IKU_SS_ID',
  INTEL_SS_ID: 'INTEL_SS_ID',
  PANTAU_SS_ID: 'PANTAU_SS_ID',
  SETUP_COMPLETED: 'SETUP_COMPLETED',
  CARTO_API_KEY: 'CARTO_API_KEY',
  REMINDER_TRIGGER_ID: 'REMINDER_TRIGGER_ID',
  WARM_CACHE_TRIGGER_ID: 'WARM_CACHE_TRIGGER_ID',
  WARM_CACHE_LAST_RUN: 'WARM_CACHE_LAST_RUN'
};

function getCartoApiKey() {
  return PropertiesService.getScriptProperties().getProperty(PROP_KEY.CARTO_API_KEY) || '';
}

function utils_getCartoKey() {
  return getCartoApiKey();
}

function getSpreadsheetIds() {
  var props = PropertiesService.getScriptProperties();
  var masterId = props.getProperty(PROP_KEY.MASTER_SS_ID);
  var pusatId = props.getProperty(PROP_KEY.PUSAT_SS_ID);
  var logId = props.getProperty(PROP_KEY.LOG_SS_ID);
  var resolvedMaster = masterId || pusatId || null;
  var resolvedPusat = pusatId || masterId || null;

  return {
    masterId: resolvedMaster,
    pusatId: resolvedPusat,
    transaksiId: resolvedPusat,
    logId: logId || resolvedMaster || null,
    lookerMartId: props.getProperty(PROP_KEY.LOOKER_MART_SS_ID) || null,
    sikapId: props.getProperty(PROP_KEY.SIKAP_SS_ID) || props.getProperty(PROP_KEY.TU_SS_ID) || null,
    nakhodaId: props.getProperty(PROP_KEY.NAKHODA_SS_ID) || props.getProperty(PROP_KEY.AWAK_SS_ID) || null,
    sistikId: props.getProperty(PROP_KEY.SISTIK_SS_ID) || null,
    siagaId: props.getProperty(PROP_KEY.SIAGA_SS_ID) || null,
    operasiId: props.getProperty(PROP_KEY.OPERASI_SS_ID) || null,
    ikuId: props.getProperty(PROP_KEY.IKU_SS_ID) || null
  };
}

// ===========================================================================
// RINCIAN DATA (DRILL-DOWN PIMPINAN — FASE 8)
// ===========================================================================
var RC_DOMAINS = ['anggaran', 'pengadaan', 'bmn', 'awak', 'armada', 'operasi', 'kegiatan', 'kepatuhan'];

var RC_THRESHOLD = {
  DEVIASI_PAKET_POIN: 10,
  GAP_AKRUAL_POIN: 5,
  PROYEKSI_MIN_PCT: 95,
  SERTIFIKAT_HARI: 90,
  KONTRAK_HARI: 90,
  VERIFIKASI_HARI: 365,
  PAJAK_HARI: 30,
  PAKET_TELAT_BULAN: 6,
  PAKET_KRITIS_BULAN: 10,
  PAKET_KRITIS_FISIK: 50,
  PAKET_KRITIS_HARI: 14,
  MAX_ROWS: 2000,
  KEPATUHAN_MINGGU: 8
};

var RC_LABEL = {
  TAHAP_PAKET: {
    PERSIAPAN: 'Persiapan',
    PEMILIHAN: 'Pemilihan Penyedia',
    KONTRAK: 'Kontrak',
    PELAKSANAAN: 'Pelaksanaan',
    BAST: 'Serah Terima',
    SELESAI: 'Selesai'
  },
  JENIS_PENGADAAN: {
    BARANG: 'Barang',
    KONSTRUKSI: 'Konstruksi',
    KONSULTANSI: 'Konsultansi',
    JASA_LAINNYA: 'Jasa Lainnya'
  },
  KONDISI: {
    BAIK: 'Baik',
    RUSAK_RINGAN: 'Rusak Ringan',
    RUSAK_BERAT: 'Rusak Berat'
  },
  STATUS_ASET: {
    AKTIF: 'Aktif',
    DALAM_PENGHAPUSAN: 'Dalam Penghapusan',
    DIHAPUS: 'Dihapus'
  },
  TAHAP_HAPUS: {
    DRAFT_USULAN: 'Draf Usulan',
    SURAT_USULAN: 'Surat Usulan',
    PERSETUJUAN_KEMENKEU: 'Persetujuan Kemenkeu',
    SK_PENGHAPUSAN: 'SK Penghapusan',
    BAST_SELESAI: 'Selesai',
    DITOLAK: 'Ditolak'
  },
  ALASAN_HAPUS: {
    RUSAK_BERAT: 'Rusak Berat',
    KADALUWARSA: 'Kedaluwarsa',
    HILANG: 'Hilang',
    HIBAH: 'Hibah',
    PENJUALAN_LELANG: 'Penjualan Lelang'
  },
  KATEGORI_PEG: {
    PNS: 'PNS',
    P3K: 'PPPK',
    P3K_PARUH_WAKTU: 'PPPK Paruh Waktu',
    PJLP: 'PJLP',
    MAGANG: 'Magang'
  },
  RUMPUN: {
    DEK: 'Dek',
    MESIN: 'Mesin',
    PENUNJANG: 'Penunjang'
  },
  PENEMPATAN: {
    PUSAT_POA: 'Organik Pusat',
    DIPERBANTUKAN_UPT: 'Diperbantukan UPT'
  },
  STATUS_AKTIF: {
    AKTIF: 'Aktif',
    CUTI: 'Cuti',
    TUGAS_BELAJAR: 'Tugas Belajar',
    MUTASI_KELUAR: 'Mutasi Keluar',
    PENSIUN: 'Pensiun',
    NONAKTIF: 'Nonaktif'
  },
  JENIS_KEG_AWAK: {
    PELATIHAN_TEKNIS: 'Pelatihan Teknis',
    SERTIFIKASI_LAUT: 'Sertifikasi Laut',
    PENYEGARAN_TAKTIK: 'Penyegaran Taktik',
    PEMBINAAN_DISIPLIN: 'Pembinaan Disiplin'
  },
  STATUS_TAKTIS: {
    OPERASIONAL: 'Operasional di Laut',
    SIAP_PANGKALAN: 'Siap di Pangkalan',
    GALANGAN: 'Pemeliharaan Galangan'
  }
};
