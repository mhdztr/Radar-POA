# REVISI FASE 4 — Transformasi Data Acuan (Dasar Hukum & Glosari), Integrasi Harwat (Lapkonis) & Logistik, Zero Hardcode, & Anonimisasi Demo (Radar POA)

> **Status Dokumen:** Rencana Implementasi Detail (Fase 4 — Tata Kelola, Integrasi Satelit Penuh, & Keamanan Data)  
> **Lingkup Proyek:** `Radar-POA` (`/home/pinefeast/Projects/Radar-POA/`)  
> **ID Revisi Terkait:** `R-7`, `R-8`, `X-1`, `X-2`

---

## 1. Metadata Fase & Konteks Feedback Presentasi

| Atribut | Nilai |
|---|---|
| **Fase / Prioritas** | Fase 4 — **P2 (Governance, Konektor Satelit Harwat/Logistik, & Audit Kebersihan Kode)** |
| **Target Waktu** | Minggu ke-4 pasca presentasi |
| **Stakeholder & PIC** | • Pembicara 1 (Pengarah utama: pertahankan Data Acuan sebagai dasar hukum, kirim file Lapkonis Harwat, hilangkan hardcode, & acak data dummy)<br>• **Kak Najwa** (Pengembang/PIC aplikasi Logistik — `SISTIK`)<br>• Superadmin Dit. POA |
| **Keterkaitan Lintas Aplikasi** | Menyatukan glosari & dasar hukum lintas ekosistem (`SIKAP`, `Nakhoda`, `Radar POA`, `SIAGA/Lapkonis`, `SISTIK`) dan melengkapi status 6 satelit pada Radar POA. |

### Kutipan & Intensi Feedback Presentasi
1. **Pertahankan & Transformasi "Data Acuan" → Dasar Hukum, Tata Naskah, & Glosari (Read-Only bagi Non-Admin):**
   - *Pembicara 2 (Zaki):* *"Lalu berikutnya ada data acuan, Pak... harusnya enggak bisa diubah dari sini, Pak. Ini mungkin akan saya hilangin aja, Pak..."*
   - *Pembicara 1:* *"Yang data acuan itulah yang **dasar hukum**. Misalnya ini kamu masukin nota dinas, apa, **tata naskah dinas nomor berapa tahun berapa**, untuk apa, acuannya... Misalnya untuk BMN acuannya apa, masukin **glosari** aja. **Kalau menurut saya itu jangan dihapus.** Jadi ada acuannya, kayak ada dasarnya lah. Istilahnya aplikasi ini ada dasar ininya. Bagus banget itu."*
   - **Intensi:** **Jangan hapus** menu Data Acuan! Pertahankan dan perkaya dengan tab **Dasar Hukum & Tata Naskah Dinas** serta **Glosari**, lalu **kunci hak editnya** agar hanya `SUPERADMIN` yang dapat mengubah (pengguna lain hanya bisa membaca sebagai referensi resmi).
2. **Integrasi Satelit Harwat (`Lapkonis`) & Kesiapan Adapter Logistik (`SISTIK`):**
   - *Pembicara 2 (Zaki):* *"Lalu logistik, logistik memang masih kosong karena memang dari Kak Najwa belum mengembangkan aplikasinya ya, Pak... Dan Harwat juga saya belum minta datanya, Pak..."*
   - *Pembicara 1:* *"Ada spreadsheet, nanti saya kirim. Mau? ... Dia hanya apa ya, Lapkonis... Nah, itu saya udah kirim. Udah saya kirim nanti kalau mau lihat."*
   - **Intensi:** Hubungkan spreadsheet **Lapkonis (Harwat)** yang sudah dikirim Pembicara 1 ke konektor satelit `SIAGA` di Radar POA, dan siapkan skema/adapter standar untuk satelit **Logistik (`SISTIK`)** Kak Najwa.
3. **Eliminasi Hardcoded Values & Anonimisasi Data Sensitif untuk Demo:**
   - *Pembicara 1:* *"Sama yang hardcoded itu kalau bisa jadiin referensi aja. Yang hardcoded-hardcoded itu, yang angka-angka itu."* & *"Kalau kamu pakai data dummy... karena ada kekhawatiran misalnya datanya sensitif ya, sebenarnya pakai acak data aja dulu. Data diacak aja. Misalnya Orca, jadi namanya Orca 900 kah, Orca apa."*
   - **Intensi:** Audit seluruh angka/daftar statis di kode Radar POA → pindahkan ke tabel referensi (`Master_*` / `Opsi` / `PropertiesService`), dan sediakan generator data demo acak yang aman untuk presentasi eksternal/kampus.

---

## 2. Audit Kondisi Saat Ini (*As-Is*)

| Komponen | Lokasi File Aktual | Kondisi Saat Ini | Gap / Masalah |
|---|---|---|---|
| **Halaman Data Acuan (`MasterData`)** | `html/views/MasterData.html` (baris 1–158), `services/MasterDataService.js` (baris 1–100+) | Memiliki 4 tab: `Kapal`, `Kawasan Konservasi`, `WPP`, `Opsi Daftar`. Pada `MasterDataService.js` baris 54, `_mdAssertWrite` memberi akses tulis ke `SUPERADMIN` + `DIREKTUR`, dan di UI tombol tambah/edit masih muncul bagi yang tidak seharusnya atau membingungkan Zaki saat demo. | **1. Belum ada tab `Dasar Hukum & Tata Naskah` dan `Glosari`.**<br>**2. Hak Edit belum dikunci ketat** sesuai ekspektasi "tidak boleh diubah sembarangan dari sini". |
| **Satelit Harwat (`SIAGA`) & Logistik (`SISTIK`)** | `services/AggregatorService.js` (baris 148–160), `services/RincianService.js` (baris 2617–2618), `services/DashboardService.js` (baris 334–336) | `SIAGA` & `SISTIK` baru membaca `PROP_KEY.SIAGA_SS_ID` / `SISTIK_SS_ID` untuk status `connected`, tetapi **belum ada fungsi `_aggIngestSiaga()` dan `_aggIngestSistik()`**, serta di `_rcKepatuhan` baris 2617–2618 masih hardcoded `connected: false, rows: []`. | Spreadsheet **Lapkonis (Harwat)** dari Pembicara 1 belum di-ingest dan belum muncul di Rincian Armada/Harwat maupun Kepatuhan. |
| **Hardcoded Constants & Seed** | `utils/Constants.js` (`DEFAULT_OPERASI_SS_ID` baris 21, `WPP_NRI`), `services/DashboardService.js` (`FLEET_34_TACTICAL_SEED` baris 708, `rerataNasional: 44`, `rerataPusat: 49` baris 783–786) | Banyak angka rata-rata, daftar kapal, koordinat, dan ID spreadsheet tertulis langsung di kode JS. | Mengubah angka acuan butuh edit & push kode ulang; menyulitkan transparansi sumber. |
| **Data Sensitif Demo** | `services/DashboardService.js`, `tests/fixtures/` | Memakai nama kapal nyata & koordinat/data real operasi di dalam contoh/seed. | Belum ada mode generator data acak (`Orca 900`, dsb.) untuk keperluan demo/penelitian kampus. |

---

## 3. Prasyarat Data & Keputusan Stakeholder

| Item Prasyarat | PIC / Sumber | Strategi Fallback |
|---|---|---|
| **File Spreadsheet Lapkonis (Harwat)** | **Pembicara 1** (sudah dikirim via chat/email kantor) | Rancang **Column Alias Mapper** di `_aggIngestSiagaLapkonis()` (mendukung nama kolom umum Lapkonis: Nama Kapal/KP, Kondisi Teknis/Persentase Kesiapan, Status Laik/Rusak/Docking, Uraian Kerusakan, Tindak Lanjut, Periode Update) + simpan mapping nama sheet/kolom di `Opsi` (`LAPKONIS_MAP`) supaya mudah disesuaikan setelah file dibuka. |
| **Skema Spreadsheet Logistik (`SISTIK`)** | **Kak Najwa** | Definisikan kontrak skema minimal (`TX_Logistik_BBM` / `TX_Logistik_Bekal` & `Master_Stok_Pangkalan`) dan bangun `_aggIngestSistik()` defensif yang mendukung beberapa nama sheet kandidat. |
| **Daftar Awal Dasar Hukum & Glosari** | Pembicara 1 & Timja | Seed awal dasar hukum yang sudah pasti berlaku (Permen KP 13/2025 tentang Tata Naskah Dinas KKP, Manual IKU Dit. POA, PMK Pengelolaan BMN/SAKTI, STCW-F 1995 / Safe Manning) + glosari istilah (SP2D, Akrual, BAST, WPPNRI, KIA, KII, IKOA, AKN, Sijil, Kanibal Hari Operasi). |

---

## 4. Desain Skema Basis Data & Migrasi Self-Healing

### 4.1 Sheet Baru di Master DB: `Master_Dasar_Hukum`

| # | Nama Kolom | Tipe Data | Format Sheet | Nullable | Contoh Nilai | Aturan Bisnis |
|---|---|---|---|---|---|---|
| 1 | `HukumID` | Text (PK) | Plain Text `@` | Tidak | `HKM-001` | ID unik acuan hukum. |
| 2 | `Kategori` | Enum | Text (`CENTER`) | Tidak | `TATA_NASKAH` | `TATA_NASKAH` | `IKU_KINERJA` | `BMN_KEUANGAN` | `PENGAWAKAN` | `OPERASI_ARMADA`. |
| 3 | `JenisPeraturan` | Text | Text (`LEFT`) | Tidak | `Permen KP` | UU / PP / Perpres / Permen KP / Kepdirjen / Nota Dinas. |
| 4 | `NomorTahun` | Text | Plain Text `@` | Tidak | `Nomor 13 Tahun 2025` | Nomor & tahun resmi regulasi. |
| 5 | `JudulTentang` | Text | Wrap Text | Tidak | `Tata Naskah Dinas di Lingkungan KKP` | Judul lengkap peraturan. |
| 6 | `PenerapanDiAplikasi` | Text | Wrap Text | Tidak | `Format kop, penomoran, dan penandatanganan Cetak Laporan & Nota Dinas` | Menjelaskan bagian aplikasi mana yang mengacu pada aturan ini. |
| 7 | `TautanDokumen` | Text (URL) | Text (`LEFT`) | Ya | `https://jdih.kkp.go.id/...` | Tautan JDIH atau Google Drive dokumen. |
| 8 | `IsActive` | Boolean | Text (`CENTER`) | Tidak | `true` | Status berlaku. |

### 4.2 Sheet Baru di Master DB: `Master_Glosari`

| # | Nama Kolom | Tipe Data | Nullable | Contoh Nilai | Aturan Bisnis |
|---|---|---|---|---|---|
| 1 | `GlosariID` | Text (PK) | Tidak | `GLS-001` | ID unik entri glosari. |
| 2 | `Istilah` | Text | Tidak | `IKOA` | Singkatan / istilah teknis. |
| 3 | `Kepanjangan` | Text | Ya | `Indeks Kinerja Operasi Armada` | Kepanjangan resmi. |
| 4 | `Domain` | Enum | Tidak | `OPERASI` | `UMUM` | `ANGGARAN` | `BMN` | `PENGAWAKAN` | `OPERASI`. |
| 5 | `DefinisiRumus` | Text | Tidak | `Indeks gabungan capaian hari operasi dan tindak lanjut target operasi...` | Definisi manusiawi + rumus singkat bila indikator. |
| 6 | `SumberAcuan` | Text | Ya | `Manual IKU Dit. POA` | Rujukan istilah. |

### 4.3 Pengaturan Referensi & Non-Hardcode (`Opsi` & `Master_Konfigurasi`)
- Pindahkan nilai-nilai hardcoded berikut ke `Opsi` (kode grup `SYS_BENCHMARK` & `SAT_CONFIG`):
  - `RERATA_HARI_NASIONAL` *(pengganti angka `44` di `DashboardService.js` baris 783)*
  - `RERATA_HARI_PUSAT` *(pengganti angka `49` di `DashboardService.js` baris 784)*
  - `TARGET_PAKET_KRITIS_HARI` *(pengganti hardcode threshold di `RincianService.js`)*
  - `LAPKONIS_SHEET_NAME` & `SISTIK_SHEET_NAME` *(nama sheet sumber di spreadsheet eksternal agar Admin bisa menyesuaikan tanpa ubah kode!)*
- Pindahkan `DEFAULT_OPERASI_SS_ID` dari `Constants.js` ke fallback baca `PropertiesService` terlebih dahulu (`PROP_KEY.OPERASI_SS_ID`), dan tampilkan sebagai setting editable di **Admin → Konektor Satelit**.

---

## 5. Spesifikasi Backend & Kontrak API RPC

### 5.1 Pembaruan `services/MasterDataService.js` (Data Acuan Read-Only Non-Admin)
1. **Pengetatan RBAC (`_mdAssertSuperadmin`):**
   - `master_createDasarHukum`, `master_updateDasarHukum`, `master_deleteDasarHukum` → **wajib `ROLE.SUPERADMIN` saja**.
   - `master_createGlosari`, `master_updateGlosari`, `master_deleteGlosari` → **wajib `ROLE.SUPERADMIN` saja**.
   - Pertimbangkan mengetatkan mutasi `Kapal`, `Kawasan`, `Opsi` juga ke `SUPERADMIN` (dengan catatan di `MasterDataService.js` baris 54 sesuai arahan presentasi agar Data Acuan tidak diubah-ubah dari tampilan umum).
2. **Endpoint Baca (Semua `APPROVED`):**
   - `master_getDasarHukumList(token, { kategori, search })`
   - `master_getGlosariList(token, { domain, search })`
   - Auto-seed isi awal `Master_Dasar_Hukum` & `Master_Glosari` secara idempoten bila sheet masih kosong.

### 5.2 Konektor Satelit Harwat (`SIAGA` / Lapkonis) & Logistik (`SISTIK`)
1. **`_aggIngestSiagaLapkonis(range, ytdRange)` di `services/AggregatorService.js`:**
   - Cek `PROP_KEY.SIAGA_SS_ID`. Jika kosong → `{ connected: false, source: 'SIAGA', summary: null }`.
   - Jika terhubung → buka sheet yang namanya diambil dari `Opsi.SAT_CONFIG.LAPKONIS_SHEET_NAME` (atau deteksi otomatis sheet pertama yang memiliki kolom nama kapal / kondisi teknis).
   - Petakan secara defensif (alias header):
     - `Kapal`: `['NAMA KAPAL', 'KAPAL', 'KAPAL PENGAWAS', 'NAMA_KAPAL', 'UNIT']`
     - `Kondisi`: `['KONDISI', 'STATUS TEKNIS', 'STATUS', 'KELAIKAN', 'KESIAPAN']`
     - `PersenKesiapan`: `['KESIAPAN_PCT', 'PERSEN', 'NILAI KONDISI', 'SKOR TEKNIS']`
     - `Kendala`: `['KERUSAKAN', 'KETERANGAN', 'CATATAN', 'TINDAK LANJUT']`
   - Hitung metrik agregat: `totalKapalLapkonis`, `laikOperasiCount`, `perbaikanRinganCount`, `rusakDockingCount`, `rataKesiapanTeknisPct`, `lastUpdated`.
2. **`_aggIngestSistikLogistik(range, ytdRange)` di `services/AggregatorService.js`:**
   - Cek `PROP_KEY.SISTIK_SS_ID`. Jika terhubung, baca sheet stok BBM / perbekalan armada untuk menghitung `totalStokBbmLiter`, `realisasiDistribusiLiter`, `pangkalanKritisCount`.
3. **Integrasi ke `services/RincianService.js`:**
   - Pada `_rcArmada()` (baris 1827): gabungkan kolom **Kondisi Teknis (Lapkonis)** dan **Status Perawatan** bila `SIAGA` terhubung!
   - Pada `_rcKepatuhan()` (baris 2617–2618): ganti hardcode `connected: false, rows: []` menjadi pembacaan dinamis dari `SIAGA` & `SISTIK` bila ID spreadsheetnya sudah terkonfigurasi.
   - Tambah domain baru atau sub-seksi pada `rincian_get('armada')` & `rincian_get('logistik')` untuk menampilkan tabel mentah Lapkonis & Logistik secara transparan.

### 5.3 Skrip Generator Data Demo Anonim (`SeedDemoAnon.js` / `tests/fixtures/anon_seed.js`)
- Fungsi `setup_enableAnonDemoMode()` (dilindungi guard `ENV_MODE === 'DEMO'` di `PropertiesService`):
  - Menghasilkan nama kapal samaran acak terstruktur (`KP. ORCA 901`..`906`, `KP. HIU 801`..`817`, `KP. BARAKUDA 701`, dst.), koordinat yang digeser acak dalam radius aman di WPP, nama komandan/personil acak, dan angka kontrak/anggaran sintetis sehingga aman untuk presentasi eksternal maupun penelitian tesis kampus Zaki.

---

## 6. Spesifikasi Frontend, UI/UX & Alur Interaksi

### 6.1 Pembaruan `html/views/MasterData.html` & `html/Script_Main.html`
1. **Navigasi Tab Data Acuan (`#md-tabs`):**
   - Tambah 2 tab baru di depan/utama:
     - `dasar-hukum`: **Dasar Hukum & Tata Naskah**
     - `glosari`: **Glosari & Rumus Indikator**
     - Diikuti tab eksisting: `Kapal`, `Kawasan Konservasi`, `WPP`, `Opsi Daftar`.
2. **Mode Read-Only Ketat bagi Non-Superadmin:**
   - Jika `currentUser.role !== 'SUPERADMIN'`:
     - Tampilkan banner tenang di atas halaman: `"Referensi Resmi Direktorat POA (Mode Baca — Pembaruan hanya dapat dilakukan oleh Super Administrator)."`
     - Sembunyikan total seluruh tombol `Tambah`, `Edit`, `Hapus`, dan `Perbarui` (`display: none` / tidak dirender di DOM!).
   - Jika `currentUser.role === 'SUPERADMIN'`: tampilkan tombol kelola dengan modal CRUD standar `ctl-md`.
3. **Tampilan Tab Dasar Hukum:**
   - Filter kategori (`Semua | Tata Naskah Dinas | IKU & Kinerja | BMN & Keuangan | Pengawakan | Operasi`) + pencarian teks.
   - Kartu/tabel terstruktur: Nomor & Tahun Peraturan | Judul / Tentang | Penerapan dalam Aplikasi | Tautan Dokumen.
4. **Tampilan Tab Glosari:**
   - Pencarian instan + pengelompokan domain (`Anggaran`, `BMN`, `Pengawakan`, `Operasi`, `Umum`) yang menjelaskan setiap istilah & rumus yang muncul di dashboard.

### 6.2 Pembaruan Status Satelit Harwat & Logistik di Ikhtisar (`html/Script_Main.html`)
- Pada **Tabel Monitoring Eksekutif Lintas Satelit** (`executiveGrid`), begitu `SIAGA_SS_ID` (Lapkonis) diisi di **Admin → Konektor Satelit**, status otomatis berubah dari `Menunggu Integrasi` menjadi `Terhubung (Lapkonis)` dan menampilkan persentase kesiapan teknis armada + jumlah kapal perbaikan/docking.
- Hal yang sama berlaku untuk `SISTIK_SS_ID` begitu spreadsheet Logistik Kak Najwa dihubungkan.

---

## 7. Kontrak Integrasi Lintas Aplikasi

- **Data Acuan Terpusat:** `Master_Dasar_Hukum` dan `Master_Glosari` di Radar POA menjadi *single source of truth* acuan regulasi untuk seluruh ekosistem Dit. POA (termasuk Permen KP 13/2025 yang juga diterapkan di SIKAP dan Nakhoda).
- **Konektor Eksternal (Read-Only):** Radar POA **hanya membaca** (`SpreadsheetApp.openById` read-only) spreadsheet Lapkonis (Harwat) dan Logistik (`SISTIK`) — tidak pernah menulis/mengubah file sumber milik timja lain.

---

## 8. Urutan Langkah Implementasi (*Step-by-Step Engineering Checklist*)

1. **Konstanta, Sheet & Guard (`utils/Constants.js`, `data/SheetAccess.js`):**
   - Tambah `MASTER_DASAR_HUKUM` & `MASTER_GLOSARI` ke `SHEET_MASTER` + `_autoCreateMasterSheet()`.
   - Pindahkan nilai benchmark/threshold hardcoded ke `Opsi`.
2. **Backend Data Acuan (`services/MasterDataService.js`):**
   - Tambah seed & CRUD `Master_Dasar_Hukum` & `Master_Glosari`, ketatkan RBAC tulis ke `SUPERADMIN`.
3. **Konektor Harwat Lapkonis & Logistik (`services/AggregatorService.js`, `services/RincianService.js`, `services/DashboardService.js`):**
   - Implementasikan `_aggIngestSiagaLapkonis()` & `_aggIngestSistikLogistik()`.
   - Hubungkan ke `_rcArmada()`, `_rcKepatuhan()`, dan `executiveGrid`.
   - Ganti angka `44`/`49` dan seed statis di `DashboardService.js` agar membaca dari sheet master/Opsi.
4. **Frontend (`html/views/MasterData.html`, `html/Script_Main.html`, `html/views/Admin.html`):**
   - Tambah tab Dasar Hukum & Glosari, enforce read-only UI non-Superadmin, serta tambah field konfigurasi nama sheet Lapkonis/Sistik di `Admin.html`.
5. **Anonimisasi Demo (`tests/fixtures/anon_seed.js` / `SeedDemoAnon.js`) & Pengujian.**

---

## 9. Rencana Pengujian & Kriteria Penerimaan (*QA & UAT*)

### Perintah Verifikasi
```bash
cd /home/pinefeast/Projects/Radar-POA
node lint_ui.js
node --test tests/radar_poa.test.js tests/rincian.test.js tests/looker_mart.test.js tests/print_formal.test.js
node tests/visual_audit.js
```

### Kasus Uji Wajib
1. **RBAC Read-Only Data Acuan:**
   - Login sebagai `DIREKTUR`, `KADIV`, dan `STAF` → buka `#master-data` → tombol Tambah/Edit/Hapus tidak tampil di DOM, dan pemanggilan langsung `master_createDasarHukum()` / `master_createGlosari()` via RPC melempar error `FORBIDDEN`.
   - Login sebagai `SUPERADMIN` → dapat menambah/mengedit Dasar Hukum & Glosari, perubahan tercatat di `Audit_Log`.
2. **Ingest Lapkonis (`SIAGA`) dengan Mock/Sample Sheet:**
   - Isi `SIAGA_SS_ID` dengan spreadsheet uji berstruktur Lapkonis → `_aggIngestSiagaLapkonis()` mengembalikan jumlah kapal laik vs rusak/docking, dan `rincian_get('kepatuhan')` menampilkan status `Terhubung` untuk Harwat.
   - Kosongkan `SIAGA_SS_ID` & `SISTIK_SS_ID` → degradasi aman tanpa error (`connected: false`).
3. **Zero Hardcode Audit:**
   - Ubah `RERATA_HARI_NASIONAL` di `Opsi` dari `44` menjadi `50` → kalkulasi `pctNasional` pada `_dashGetTacticalFleet()` otomatis berubah sesuai nilai `50`.
4. **Anonimisasi Demo:**
   - Jalankan generator data acak di mode `DEMO` → seluruh nama kapal & personel tersamarkan (mis. `KP. ORCA 901`), tidak ada kebocoran data riil.

---

## 10. Risiko, Pitfall Google Apps Script, & Strategi Rollback

| Risiko / Pitfall | Mitigasi Teknis |
|---|---|
| **Spreadsheet Lapkonis Eksternal Tidak Memiliki 10 Kolom `STD_COLS`** | Jangan filter `Status === 'ACTIVE'` secara paksa pada spreadsheet Lapkonis milik timja lain jika kolom `Status` di file mereka berarti kondisi kapal (`Laik`/`Rusak`), bukan status row versioning! Gunakan flag khusus `isExternalFlatSheet = true` di `_aggIngestSiagaLapkonis()`. |
| **Perubahan Struktur Kolom Lapkonis / Logistik di Masa Depan** | Gunakan *header alias array* + konfigurasi nama sheet di `Opsi`, serta kembalikan `qualityNote` bila kolom wajib tidak ditemukan alih-alih melempar exception fatal yang mematikan seluruh dashboard. |
| **Izin Akses Spreadsheet Eksternal (`SpreadsheetApp.openById` Permission Error)** | Bungkus `openById` dalam `try/catch`; jika akun deploy GAS belum diberi akses *Viewer* pada spreadsheet Kak Najwa/Lapkonis, tampilkan pesan diagnostik ramah di panel Admin (`"Belum ada izin akses baca ke Spreadsheet ID ini"`). |
| **Strategi Rollback** | Tab Dasar Hukum & Glosari bersifat aditif; konektor `SIAGA`/`SISTIK` otomatis nonaktif dengan aman jika `SIAGA_SS_ID`/`SISTIK_SS_ID` dikosongkan di **Admin → Konektor Satelit**. |
