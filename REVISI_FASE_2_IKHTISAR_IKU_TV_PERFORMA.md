# REVISI FASE 2 — Optimasi Performa Loading, Modul IKU Cut-off Triwulan, Mode Layar TV Pak Dir, & Kejelasan Label (Radar POA)

> **Status Dokumen:** Rencana Implementasi Detail (Prioritas #2 — Tayang di TV Ruang Direktur)  
> **Lingkup Proyek:** `Radar-POA` (`/home/pinefeast/Projects/Radar-POA/`)  
> **ID Revisi Terkait:** `R-1`, `R-2`, `R-3`, `R-8b`

---

## 1. Metadata Fase & Konteks Feedback Presentasi

| Atribut | Nilai |
|---|---|
| **Fase / Prioritas** | Fase 2 — **P0/P1 (Kesiapan Display TV Pimpinan & Rapat Triwulanan)** |
| **Target Waktu** | Minggu ke-2 pasca presentasi |
| **Stakeholder & PIC** | • Pembicara 3 (Pimpinan — menugaskan panel IKU & display permanen di TV Pak Dir)<br>• Pembicara 1 (Pengarah ringkasan eksekutif paling mengerucut)<br>• Timja Renprog / Pengelola IKU Dit. POA |
| **Keterkaitan Lintas Aplikasi** | Mempercepat agregasi data dari `SIKAP`, `Nakhoda`, `Operasi`, dan `Pusat` ke halaman **Ikhtisar** & **Mode TV**, serta menyertakan **IKU Triwulan** ke dalam mesin cetak `Script_Print.html` (`NDPrint`). |

### Kutipan & Intensi Feedback Presentasi
1. **Performa Loading Sangat Lambat (Kritis):**
   - *Pembicara 2 (Zaki):* *"Memang agak lama ya, Pak, karena memang Google service-nya. Ini agak lama banget, Pak, sebentar ya, Pak. Karena memang dia loading, loading dari 3 spreadsheet sekaligus, Pak. Empat... Masyaallah Rabbi. Entar ya, Pak, ini memang datanya banyak jadi mungkin nge-load-nya agak lama, Pak."*
   - **Intensi:** Waktu buka **Ikhtisar** maupun **Rincian Armada / Awal Load** saat presentasi terasa sangat lambat karena membaca 4 spreadsheet secara sinkron saat cache kosong/expired. Harus dipangkas ke **< 1,5 detik** melalui **3-Tier Caching + Background Pre-Warmer** dan deduplikasi pembacaan satelit di `RincianService.js`.
2. **Tambahkan IKU (Indikator Kinerja Utama) dengan Cut-Off Triwulan:**
   - *Pembicara 3:* *"Tapi, eh, ini bisa diini ya, maksudnya tambahkan, eh, indikator kinerja kita... KPI... IKU. Ya, jadi progresnya sampai dengan... itu kan **per triwulan cut off-nya**, ya, lebih enak gitu. **Jadi enggak gerak-gerak.** Terakhir triwulan 3, kan? Nah, itu bisa dimasukin. Nanti triwulan keempatnya baru nanti."*
   - **Intensi:** Ikhtisar & Cetak Laporan wajib menampilkan **IKU Dit. POA** yang angkanya dikunci (*cut-off snapshot*) per **Triwulan (TW I, II, III, IV)** sehingga angka konsisten saat rapat pimpinan (default saat ini menampilkan s.d. **TW III**, lalu **TW IV** saat akhir tahun).
3. **Mode Tayang Permanen di TV Ruang Pak Dir (Ikhtisar Mengerucut):**
   - *Pembicara 3:* *"Satu yang paling penting ini nih: ikhtisar ini nih. Ini yang akan selalu saya pakai, Pak Dir pakai nih. Ini yang Pak Dir minta buat ditampilin... Jadi di TV-nya Pak Dir nanti ini akan tersorot terus itu."*
   - *Pembicara 1:* *"Ketika dia summary sudah mengerucut semua..."*
   - **Intensi:** Sediakan **Mode Layar TV (`#tv`)** tanpa menu kompleks, font besar berjarak baca 3–5 meter, kontras tajam, menampilkan metrik kunci paling mengerucut + IKU + Peta Kapal + Kontrak + Hari Operasi, dan *auto-refresh* senyap setiap 15 menit.
4. **Kejelasan Label "WPPNRI Terpadat":**
   - *Pembicara 3:* *"Terpadat itu apa? Terpadat kasusnya?"*
   - *Pembicara 2 (Zaki):* *"Iya, terpadat kasusnya, Pak, terbanyak kasus pelanggarannya, Pak."*
   - **Intensi:** Ganti label ambigu `"WPPNRI Terpadat"` menjadi `"WPPNRI Kasus Pelanggaran Terbanyak"` agar pimpinan langsung paham tanpa perlu bertanya.

---

## 2. Audit Kondisi Saat Ini (*As-Is*)

| Komponen | Lokasi File Aktual | Kondisi Saat Ini | Root Cause Masalah / Gap |
|---|---|---|---|
| **Mesin Agregasi** | `services/AggregatorService.js` (`agg_collectAll` baris 100–165) | Memakai `CacheService.getScriptCache()` (TTL `900` detik = 15 menit). Jika cache kosong/evicted GAS, `agg_collectAll()` memanggil `_aggIngestSikap`, `_aggIngestNakhoda`, `_aggIngestPusat`, `_aggIngestOperasi` secara **sinkron** (~10–25 detik!). | **1. Cold-Cache Penalty:** `CacheService` sering ter-evict sebelum 15 menit atau saat user membuka di pagi hari; tidak ada background warm-up cron dan tidak ada *Level-2 persistent snapshot* di sheet.<br>**2. Tidak ada Batas 100 KB Guard di `RADAR_AGG_V...`:** Jika payload agregasi mendekati/melebihi 100 KB, `cache.put()` diam-diam gagal di GAS! |
| **Pembacaan Rincian** | `services/RincianService.js` (`_rcArmada` baris 1827, `_rcOperasi` baris 1996, `_rcAwak` baris 1362, dll.) | Setiap panggilan `rincian_get(domain)` memanggil `readSatelliteRows(...)` langsung ke spreadsheet SIKAP/Nakhoda/Operasi. | Meskipun `AggregatorService` sudah pernah membaca sheet yang sama, `RincianService` **membuka ulang** spreadsheet satelit yang sama sehingga memakan waktu lama saat buka Rincian Armada/Awak/Operasi. |
| **Modul IKU** | Seluruh codebase `Radar-POA` | **Belum ada** sheet `Master_IKU` / `TX_IKU_Capaian`, belum ada `IkuService.js`, dan belum ada panel IKU di Ikhtisar maupun Cetak Laporan. | Pimpinan tidak bisa memantau capaian IKU per TW secara terkunci (*cut-off*). |
| **Mode TV Pak Dir** | `html/Index.html`, `html/Style.html`, `html/Script_Main.html` | Hanya ada layout desktop normal (dengan two-tier header `56px + 44px` & kontrol filter) dan mobile bottom bar. | Belum ada mode layar TV 16:9 full-bleed auto-refresh untuk monitor ruang Direktur. |
| **Label WPP** | `html/Script_Main.html` (baris 1774, 2192) | Tertulis `"WPPNRI Terpadat & Armada Aktif"` dan `"5 WPPNRI Penindakan Terpadat"`. | Kata `"Terpadat"` membingungkan (terpadat kapal atau terpadat kasus?). |

---

## 3. Prasyarat Data & Keputusan Stakeholder

| Item Prasyarat | PIC / Sumber | Strategi Fallback |
|---|---|---|
| **Daftar resmi IKU Dit. POA (Kode, Nama, Satuan, Target TW I–IV, Realisasi s.d. TW III)** | Pembicara 3 / Timja Renprog | Buat sheet `Master_IKU` & `TX_IKU_Capaian` beserta **UI Kelola IKU** di Radar POA + seed awal 4–6 IKU utama berbasis data kinerja Dit. POA (dapat langsung di-edit operator tanpa ubah kode). |
| **Resolusi Layar TV ruang Pak Dir** | Tim IT / Umum Dit. POA | Desain layout Mode TV responsif terhadap rasio 16:9 (`1920×1080` dan `1366×768` / 4K scaling) tanpa scroll vertikal berlebih (muat 1 layar penuh). |

---

## 4. Desain Skema Basis Data & Migrasi Self-Healing (`RadarPOA_Pusat_DB`)

### 4.1 Sheet Baru: `Cache_Snapshot_Ikhtisar` (Tier-2 Persistent Cache)

| # | Nama Kolom | Tipe Data | Format Sheet | Nullable | Keterangan |
|---|---|---|---|---|---|
| 1 | `SnapshotKey` | Text (PK) | Plain Text `@` | Tidak | Contoh: `AGG_DEFAULT_2026_12` atau `SAT_SIKAP_BMN_ASET`. |
| 2 | `ChunkIndex` | Integer | Number `0` | Tidak | `0..N` (memecah JSON per **45.000 karakter** — aman di bawah limit 50.000 char per sel Google Sheets!). |
| 3 | `TotalChunks` | Integer | Number `0` | Tidak | Total chunk untuk key tersebut. |
| 4 | `PayloadChunk` | Text | Plain Text | Tidak | Potongan string JSON. |
| 5 | `AggVersion` | Text | Plain Text `@` | Tidak | Versi agregasi & transaksi saat snapshot dibuat. |
| 6 | `UpdatedAt` | DateTime | `yyyy-mm-dd hh:mm:ss` | Tidak | Timestamp pembaruan terakhir oleh background warmer / sync manual. |

### 4.2 Sheet Baru: `Master_IKU`

| # | Nama Kolom | Tipe Data | Format Sheet | Nullable | Contoh Nilai | Aturan Bisnis |
|---|---|---|---|---|---|---|
| 1 | `IkuID` | Text (PK) | Plain Text `@` | Tidak | `IKU-2026-01` | ID unik indikator kinerja. |
| 2 | `Tahun` | Integer | Number `0` | Tidak | `2026` | Tahun anggaran/kinerja. |
| 3 | `KodeIKU` | Text | Plain Text `@` | Tidak | `IKU-01` | Kode resmi sesuai Renstra/PK Direktur. |
| 4 | `NamaIKU` | Text | Wrap Text | Tidak | `Indeks Kinerja Operasi Armada (IKOA)` | Nama resmi IKU. |
| 5 | `Satuan` | Text | Text (`CENTER`) | Tidak | `Indeks` / `%` / `Hari` / `Kapal` | Satuan pengukuran. |
| 6 | `TargetTW1` | Number | `#,##0.##` | Tidak | `75` | Target kumulatif s.d. Triwulan I. |
| 7 | `TargetTW2` | Number | `#,##0.##` | Tidak | `80` | Target kumulatif s.d. Triwulan II. |
| 8 | `TargetTW3` | Number | `#,##0.##` | Tidak | `85` | Target kumulatif s.d. Triwulan III. |
| 9 | `TargetTW4` | Number | `#,##0.##` | Tidak | `90` | Target tahunan / s.d. Triwulan IV. |
| 10 | `PIC_DivisiID` | Text (FK) | Plain Text `@` | Ya | `DIV-OPS` | Unit kerja penanggung jawab. |
| 11 | `SumberManual` | Text | Wrap Text | Ya | `Manual IKU Dit. POA 2026` | Referensi dokumen manual IKU. |
| 12 | `Urutan` | Integer | Number `0` | Tidak | `1` | Urutan tampil di Ikhtisar & TV Mode. |
| 13 | `IsActive` | Boolean | Text (`CENTER`) | Tidak | `true` | Status aktif di tahun berjalan. |

### 4.3 Sheet Baru: `TX_IKU_Capaian` (Cut-Off Snapshot per Triwulan)

| # | Nama Kolom | Tipe Data | Format Sheet | Nullable | Contoh Nilai | Aturan Bisnis & Validasi |
|---|---|---|---|---|---|---|
| 1–10 | *(STD_COLS)* | — | — | — | `IKC-2026-00001` | `Status = 'ACTIVE' / 'SUPERSEDED' / 'VOID'`. |
| 11 | `IkuID` | Text (FK) | Plain Text `@` | Tidak | `IKU-2026-01` | Mengacu `Master_IKU.IkuID`. |
| 12 | `Tahun` | Integer | Number `0` | Tidak | `2026` | Tahun kinerja. |
| 13 | `Triwulan` | Enum | Text (`CENTER`) | Tidak | `TW3` | `TW1`, `TW2`, `TW3`, `TW4`. |
| 14 | `TanggalCutOff` | Date | `yyyy-mm-dd` | Tidak | `2026-09-30` | Tanggal cut-off resmi akhir triwulan. |
| 15 | `Realisasi` | Number | `#,##0.##` | Tidak | `84.2` | Angka realisasi resmi saat cut-off triwulan. |
| 16 | `PersenCapaian` | Number (%) | `0.0` | Tidak | `99.1` | `(Realisasi / TargetTW_n) * 100` (atau rumus polaritas bila ada). |
| 17 | `StatusCutOff` | Enum | Text (`CENTER`) | Tidak | `FINAL_LOCKED` | `DRAFT` (masih dapat diedit) atau `FINAL_LOCKED` (terkunci permanen saat rapat, "tidak gerak-gerak"). |
| 18 | `CatatanAnalisis` | Text | Wrap Text | Ya | `Kendala cuaca gelombang tinggi di WPP 718` | Narasi capaian & kendala untuk laporan pimpinan. |
| 19 | `LockedBy` | Text | Text (`LEFT`) | Ya | `USR-DIREKTUR-001` | Pejabat yang mengunci cut-off TW. |
| 20 | `LockedAt` | DateTime | `yyyy-mm-dd hh:mm:ss` | Ya | `2026-10-05 14:00:00` | Waktu penguncian cut-off. |

### 4.4 Pembaruan `utils/Constants.js` & `data/SheetAccess.js`
- Tambah di `SHEET_PUSAT`:
  - `CACHE_SNAPSHOT: 'Cache_Snapshot_Ikhtisar'`
  - `MASTER_IKU: 'Master_IKU'`
  - `IKU_CAPAIAN: 'TX_IKU_Capaian'`
- Tambah `PROP_KEY.WARM_CACHE_TRIGGER_ID` untuk manajemen trigger otomatis di Admin Panel.

---

## 5. Spesifikasi Backend & Kontrak API RPC

### 5.1 Arsitektur 3-Tier Caching & Background Pre-Warmer (`AggregatorService.js` & `RincianService.js`)

#### A. Chunked Cache Helper (`_aggCachePutChunked` / `_aggCacheGetChunked`)
- Mengatasi limit **100 KB per item `CacheService`**: pecah JSON menjadi potongan `85.000` karakter (`key + '_n'`, `key + '_0..k'`), persis pola `_rcCachePut` di `RincianService.js`!

#### B. Tier-2 Sheet Snapshot (`_aggSnapshotRead` / `_aggSnapshotWrite`)
- Saat `agg_collectAll(filter, forceRefresh)` berjalan:
  1. **Tier 1 (RAM `CacheService`, target `< 100ms`):** Cek `_aggCacheGetChunked(cacheKey)`. Jika hit dan `!forceRefresh`, return langsung.
  2. **Tier 2 (Sheet `Cache_Snapshot_Ikhtisar`, target `< 900ms`):** Jika Tier 1 miss & `!forceRefresh`, baca snapshot terbaru dari `Cache_Snapshot_Ikhtisar` yang umurnya ≤ `30` menit (atau tampilkan snapshot terakhir sambil menandai `meta.staleFallback = true` jika > 30 menit lalu trigger refresh non-blocking jika perlu, **atau** gunakan untuk default filter bulanan terkini). Warm Tier 1 dari Tier 2.
  3. **Tier 3 (Full Satellite Fetch):** Buka 4 spreadsheet satelit, hitung ulang agregasi, lalu tulis ke **Tier 1** dan **Tier 2** (hanya untuk filter default agar sheet snapshot tetap ramping!).

#### C. Background Pre-Warmer (`radar_scheduledWarmCache()`)
- Fungsi trigger terjadwal setiap **10 menit** (atau **15 menit** sesuai pilihan Superadmin di `Admin.html`):
  - Memanggil `agg_collectAll(defaultMonthlyFilter, true)` + mengisi cache raw satelit untuk domain populer (`armada`, `anggaran`, `awak`, `operasi`, `pengadaan`).
  - Efeknya: saat pimpinan membuka aplikasi atau TV Pak Dir me-refresh setiap 15 menit, **Tier 1 selalu panas (cache hit 100%)** → loading Ikhtisar & Rincian turun dari ~15 detik menjadi **< 1,5 detik**!

#### D. Shared Satellite Read Cache di `RincianService.js`
- Buat wrapper `_rcReadSatCached(satKeys, sheetName, required)` di `RincianService.js`:
  - Menyimpan hasil `readSatelliteRows` (hanya kolom yang dipakai / baris aktif) ke chunked `CacheService` dengan kunci berbasis `_aggGetVersion() + '_' + _dashTxVer()` selama `900` detik.
  - Sehingga membuka `Rincian Armada` (`_rcArmada`), `Rincian Awak` (`_rcAwak`), dan `Rincian Operasi` (`_rcOperasi`) tidak lagi membuka ulang spreadsheet yang sama berkali-kali!

### 5.2 Service Baru: `services/IkuService.js`
1. **`iku_getDashboard(token, { tahun, triwulan })`**
   - **RBAC:** Semua user `APPROVED`.
   - Jika `triwulan` tidak dikirim, otomatis pilih **triwulan tertinggi yang memiliki data `FINAL_LOCKED`** (mis. `TW3`), atau triwulan berjalan.
   - Mengembalikan:
     - `tahun`, `triwulanAktif` (`'TW3'`), `triwulanLabel` (`'Triwulan III (Cut-Off 30 Sep 2026)'`), `statusCutOff` (`'FINAL_LOCKED'` | `'DRAFT'`), `rataCapaianPct`.
     - `availableTriwulan`: status tiap TW (`TW1`..`TW4` apakah `FINAL_LOCKED`, `DRAFT`, atau `BELUM_ADA`).
     - `items[]`: `{ ikuId, kodeIku, namaIku, satuan, targetTw, realisasi, persenCapaian, statusWarna ('ok'|'warn'|'crit'), statusCutOff, catatanAnalisis, picDivisi }`.
2. **`iku_saveMaster(token, payload)`** *(RBAC: `SUPERADMIN`, `KADIV`)*
   - Tambah/ubah target TW I–IV untuk IKU di `Master_IKU` + `Audit_Log`.
3. **`iku_saveCapaian(token, { tahun, triwulan, tanggalCutOff, entries: [...] })`** *(RBAC: `SUPERADMIN`, `DIREKTUR`, `KADIV`, `STAF`)*
   - **Guard Ketat:** Tolak perubahan jika `StatusCutOff` untuk `(tahun, triwulan)` tersebut sudah `FINAL_LOCKED` (kecuali `SUPERADMIN` / `DIREKTUR` membuka kunci secara eksplisit dengan alasan di `Audit_Log`).
   - Hitung `PersenCapaian` otomatis, supersede baris `DRAFT` lama, tulis batch baru.
4. **`iku_lockTriwulan(token, { tahun, triwulan, lock: true|false, alasan })`** *(RBAC: `SUPERADMIN`, `DIREKTUR`, `KADIV`)*
   - Mengunci snapshot TW (`FINAL_LOCKED`) agar angka stabil saat rapat dan tidak berubah-ubah.
   - Otomatis panggil `_aggBumpVersion()` agar Ikhtisar & TV Mode langsung menampilkan status terkunci.

### 5.3 Pembaruan `DashboardService.js` (`dashboard_getOverview`)
- Sertakan objek `ikuSummary` (hasil `iku_getDashboard` untuk tahun berjalan & TW cut-off final terakhir) di dalam payload `dashboard_getOverview()` sehingga Ikhtisar & TV Mode mendapat seluruh data dalam **1 panggilan RPC tunggal**!

---

## 6. Spesifikasi Frontend, UI/UX & Mode TV Pak Dir

### 6.1 Widget Panel IKU Cut-Off Triwulan di Ikhtisar (`html/Index.html` & `html/Script_Main.html`)
- Penempatan strategis di Ikhtisar: tepat di bawah Top 4 KPI Cards (atau terintegrasi rapi sebelum Peta & Grafik) sebagai **Kartu/Strip IKU Direktorat POA**:
  - **Header Panel:** Judul `"Capaian Indikator Kinerja Utama (IKU)"`, badge status **`Cut-off TW III · Terkunci`** (ikon gembok SVG, warna hijau/biru tenang), serta **Selector Triwulan `TW I | TW II | TW III | TW IV`** (`ctl-sm`) dan tombol **"Kelola / Input IKU"** (membuka modal input bagi operator/admin).
  - **Isi Panel:** Grid kartu/tabel ringkas 4–6 IKU utama menampilkan `Kode`, `Nama IKU`, `Realisasi / Target TW`, `Progress Bar Linear`, dan `% Capaian` dengan angka tabular (`tnum`).
- Integrasi ke **Cetak Laporan (`html/Script_Print.html`)**:
  - Pada adapter `ikhtisar` di `NDPrint`, sertakan seksi **Tabel Capaian IKU Cut-off Triwulan** lengkap dengan catatan analisis per IKU dan keterangan status kunci (`Cut-off per tanggal ...`).

### 6.2 Mode Layar TV Pak Dir (`#tv` — `html/Index.html`, `html/Style.html`, `html/Script_Main.html`)
- **Pemicu:** Tombol **"Mode TV"** (`#btn-enter-tv-mode`) di toolbar kanan atas Ikhtisar + dukungan URL hash `#tv` (dapat di-bookmark langsung di browser TV ruang Pak Dir!).
- **Desain Layout 16:9 Single-Screen (Zero Scroll di `1920×1080`):**
  - Menyembunyikan Two-Tier Header, Mobile Bottom Bar, dan kontrol filter sekunder.
  - Menampilkan **TV Top Bar Tipis (`44px`)**: Logo PSDKP + `"RADAR POA — KOKPIT EKSEKUTIF DIREKTORAT POA"` | Jam WIB real-time | Badge Status Sinkronisasi & Cut-Off IKU | Tombol keluar `"Keluar Mode TV"`.
  - **Grid Utama TV (3 Kolom / 2 Baris Proporsional):**
    1. **Baris Atas:** 4 Kartu KPI Eksekutif diperbesar (font angka `32–36px` `tnum`): Serapan Anggaran (+ badge Revisi ke-N), Kontrak & BAST, Kesiapan Armada (34 Kapal & 9 Kapal POA), Indeks Ketersediaan Awak.
    2. **Baris Tengah Kiri (55%):** Peta Taktis Sebaran Kapal Pengawas (Leaflet tinggi optimal, auto-fit Indonesia) + **Strip Ringkasan Penindakan (KIA, KII, WPPNRI Kasus Pelanggaran Terbanyak)**.
    3. **Baris Tengah Kanan (45%):** **Panel IKU Cut-off Triwulan** (highlight TW aktif) + **Ringkasan 6 Satelit & Progres Kontrak BAST**.
  - **Auto-Refresh Senyap:** `setInterval` setiap `15 * 60 * 1000` ms memanggil `radar_getExecutiveDashboard` secara diam-diam tanpa kedipan layar penuh, dan menjaga sesi/layar tetap terjaga.

### 6.3 Perbaikan Label & Kejelasan Bahasa (`html/Script_Main.html`)
- Baris `1774`: ubah `'WPPNRI Terpadat &amp; Armada Aktif'` → `'WPPNRI Kasus Terbanyak &amp; Armada Aktif'`.
- Baris `2192`: ubah `'5 WPPNRI Penindakan Terpadat'` → `'5 WPPNRI Kasus Pelanggaran Terbanyak'`.
- Tambahkan unit jelas (`"kasus"`, `"unit"`, `"paket"`, `"hari"`) di setiap sub-label agar tidak menimbulkan pertanyaan makna saat dipresentasikan.

---

## 7. Kontrak Integrasi Lintas Aplikasi

- `Cache_Snapshot_Ikhtisar` dan `_rcReadSatCached` **tidak mengubah** format data yang dibaca dari `SIKAP`, `Nakhoda`, maupun `Operasi`.
- Setiap kali **Admin** menekan **"Sinkronisasi Sekarang"** (`radar_triggerSyncNow`), backend wajib:
  1. Increment `RADAR_AGG_VERSION` & `DASH_TX_VERSION`.
  2. Hapus/timpa entri `Cache_Snapshot_Ikhtisar` untuk periode aktif.
  3. Mengembalikan data segar terbaru ke UI.

---

## 8. Urutan Langkah Implementasi (*Step-by-Step Engineering Checklist*)

1. **Skema & Konstanta (`utils/Constants.js`, `data/SheetAccess.js`, `DATA_SCHEMA.md`):**
   - Tambah `CACHE_SNAPSHOT`, `MASTER_IKU`, `IKU_CAPAIAN` ke `SHEET_PUSAT` dan `_autoCreatePusatSheet()`.
2. **Service IKU (`services/IkuService.js`):**
   - Implementasikan `iku_getDashboard`, `iku_saveMaster`, `iku_saveCapaian`, `iku_lockTriwulan` + seed awal IKU referensi.
3. **Optimasi Caching & Pre-Warmer (`services/AggregatorService.js`, `services/RincianService.js`, `services/AdminService.js`):**
   - Implementasikan `_aggCachePutChunked` / `_aggCacheGetChunked`, Tier-2 `Cache_Snapshot_Ikhtisar`, `radar_scheduledWarmCache()`, manajemen trigger warmer di `AdminService.js`, dan `_rcReadSatCached()` di `RincianService.js`.
4. **Integrasi Dashboard (`services/DashboardService.js`):**
   - Sertakan `ikuSummary` di `dashboard_getOverview()`.
5. **Frontend (`html/Index.html`, `html/Style.html`, `html/Script_Main.html`, `html/Script_Print.html`, `html/views/Admin.html`):**
   - Tambah Panel IKU + Modal Input/Kunci TW I–IV.
   - Tambah **Mode Layar TV (`#tv`)** di `Index.html` / `Style.html` / `Script_Main.html`.
   - Perbarui label `"WPPNRI Kasus Pelanggaran Terbanyak"` & tambahkan seksi IKU ke `NDPrint` (`Script_Print.html`).
   - Tambah toggle **"Pre-Warmer Cache Otomatis (Tiap 10 Menit)"** di panel Admin.

---

## 9. Rencana Pengujian & Kriteria Penerimaan (*QA & UAT*)

### Perintah Verifikasi
```bash
cd /home/pinefeast/Projects/Radar-POA
node lint_ui.js
node --test tests/radar_poa.test.js tests/rincian.test.js tests/print_formal.test.js
node tests/visual_audit.js
```

### Kasus Uji Wajib
1. **Cut-Off Lock IKU Triwulan:**
   - Simpan capaian `TW3` sebagai `DRAFT`, lalu panggil `iku_lockTriwulan(..., { triwulan: 'TW3', lock: true })`.
   - Coba ubah angka `TW3` melalui `iku_saveCapaian` → backend wajib menolak dengan pesan bahwa `TW3` berstatus `FINAL_LOCKED`.
   - Pindah switcher UI ke `TW3` vs `TW4` → data `TW3` tetap identik dan tampil konsisten di Ikhtisar serta PDF cetak `NDPrint`.
2. **Uji Caching 3-Tier & Chunking > 100 KB:**
   - Simulasikan payload agregasi berukuran `180 KB` → `_aggCachePutChunked` memecah menjadi 3 chunk dan `_aggCacheGetChunked` merekonstruksi kembali secara utuh tanpa error `CacheService` max length.
   - Simulasikan `CacheService` kosong sementara `Cache_Snapshot_Ikhtisar` terisi → `agg_collectAll` mengembalikan data dari Tier-2 tanpa membuka 4 spreadsheet satelit.
3. **Visual Audit Mode TV (`1920×1080` & `1366×768`):**
   - Navigasi ke `#tv` di Playwright → pastikan tidak ada scrollbar vertikal (`scrollHeight <= innerHeight`), seluruh kartu IKU, KPI, peta, dan jam WIB terbaca jelas tanpa overlap.

---

## 10. Risiko, Pitfall Google Apps Script, & Strategi Rollback

| Risiko / Pitfall | Mitigasi Teknis |
|---|---|
| **Limit 50.000 Karakter per Sel Google Sheets (`Cache_Snapshot_Ikhtisar`)** | Pecah payload JSON pada batas aman **`45.000` karakter** per baris chunk di `Cache_Snapshot_Ikhtisar`. |
| **Eksekusi `radar_scheduledWarmCache()` Melebihi Kuota Trigger Harian GAS** | Jalankan setiap **15 menit** (96 eksekusi/hari, ~25 detik total/hari — sangat aman di bawah batas kuota trigger Apps Script 90 menit/hari), dan gunakan `LockService` `tryLock(1000)` agar trigger tidak bertumpuk bila eksekusi sebelumnya belum selesai. |
| **Memory Leak pada Mode TV yang Menyala 24 Jam di Browser** | Pada auto-refresh Mode TV, **destroy** instance Chart.js lama (`chart.destroy()`) dan bersihkan layer marker Leaflet sebelum me-render data baru agar RAM browser TV tidak bocor setelah berhari-hari menyala. |
| **Strategi Rollback** | Jika Mode TV atau Pre-Warmer bermasalah, trigger warmer dapat dimatikan 1 klik dari Admin Panel dan `#tv` tidak memengaruhi rute standar `#overview`. |
