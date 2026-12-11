# REVISI FASE 3 — Penggantian Jadwal Operasi (Monitoring 9 Kapal POA), Rumus Baru Kapal Terbaik (Manual IKU), & Peta Nota Dinas Bulanan (Radar POA)

> **Status Dokumen:** Rencana Implementasi Detail (Fase 3 — Keselarasan Proses Bisnis Operasional)  
> **Lingkup Proyek:** `Radar-POA` (`/home/pinefeast/Projects/Radar-POA/`)  
> **ID Revisi Terkait:** `R-3b`, `R-4`, `R-5`, `R-6`

---

## 1. Metadata Fase & Konteks Feedback Presentasi

| Atribut | Nilai |
|---|---|
| **Fase / Prioritas** | Fase 3 — **P1 (Akurasi Data & Aturan Operasi Resmi Dit. POA)** |
| **Target Waktu** | Minggu ke-3 pasca presentasi |
| **Stakeholder & PIC** | • Pembicara 3 (Pimpinan — perumus konsep pemantauan 9 kapal POA, penalti minus Kapal Terbaik, & sumber posisi kapal)<br>• Pembicara 1 (Pengarah kepastian data & penghapusan hardcode)<br>• **Tim Kerja Operasi Armada** (Penyedia Manual IKU IKOA, alokasi hari operasi 9 kapal, & Nota Dinas posisi kapal bulanan) |
| **Keterkaitan Lintas Aplikasi** | Mengonsumsi **Revisi Pagu ke-N** dari `SIKAP` (`REVISI_FASE_3`) serta menyinkronkan posisi/status kapal ke profil kapal (`dashboard_profilKapal`) yang memadukan awak dari `Nakhoda` dan aset BMN dari `SIKAP`. |

### Kutipan & Intensi Feedback Presentasi
1. **Hapus "Jadwal Operasi", Ganti dengan Monitoring Target & Realisasi Hari Operasi (9 Kapal POA):**
   - *Pembicara 2 (Zaki):* *"Ini ada jadwal operasi kapal pengawas yang saya enggak punya, Pak..."*
   - *Pembicara 3:* *"Ya, kalau jadwal memang enggak ada... kalau mau yang tadi itu... mungkin bukan jadwal operasi ya, tapi jadi setiap kapal itu mereka ada **target hari operasinya**. Sudah dibagi... Jadi kapal yang kita miliki itu **9 kapal** nih. Dari 9 kapal itu kan udah terbagi: Orca sekian hari dan sampai dengan Akar Bahar sekian hari. Nah, itu aja dipantau, **dia sudah berapa hari, sisa berapa hari. Nah, nanti akan kelihatan mana kapal yang kanibal. Dia yang makan hari operasi temannya. Ada! Karena yang satu rusak nih. Nah, nanti di ujung itu kasih keterangan, kapal rusak. Jadi dia tidak bisa operasi.**"*
   - **Intensi:** Hapus tabel/referensi "Jadwal Operasi Kapal Pengawas". Gantikan dengan fitur **Monitoring Target & Realisasi Hari Operasi (9 Kapal POA)** lengkap dengan deteksi otomatis kapal **kanibal** (yang realisasinya melebihi target karena mengambil jatah kapal lain) dan keterangan **kapal rusak / tidak bisa operasi**.
2. **Revisi Total Rumus "Kapal Terbaik" Sesuai Manual IKU IKOA:**
   - *Pembicara 3:* *"Kapal terbaik ini kita butuh... Di operasi itu ada **manual IKU yang mengukur tentang Indeks Kinerja Operasi Armada**. Jadi parameternya udah ada di situ. Jadi dia ada **capaian hari operasi** dan yang paling penting itu **tindak lanjut dari target operasi**. Jadi walaupun dia hari operasinya bagus, tapi **dia tidak men-TL rencana operasi atau target operasi, minus.**... Itu, apa, variabel paling gede tuh... Dan **ini pasti kepakai. Yang ini saya yakin pasti kepakai kapal terbaik ini.**"*
   - **Intensi:** Buang rumus dummy saat ini di `DashboardService.js`! Implementasikan perhitungan resmi **Indeks Kinerja Operasi Armada (IKOA)** dengan parameter bobot yang disimpan di sheet referensi (bukan hardcoded), di mana **Tindak Lanjut (TL) Target Operasi** memiliki bobot terbesar dan ketidakpatuhan/tidak men-TL target operasi memberikan **pengurangan skor (minus)**. Juga konsistenkan penamaan **"Kapal Terbaik"** vs **"Kapal Teraktif"**.
3. **Peta Posisi Kapal dari Nota Dinas Resmi Bulanan + Tampil di Cetak Laporan:**
   - *Pembicara 3:* *"Untuk kapal, posisi kapal, itu sebetulnya per bulan itu diterbitkan. Nah, itu bisa diambil dari itu, dari **nota dinas resmi** itu. Posisi kapal di mana, gitu kan."*
   - *Pembicara 1:* *"Ah, ini kalau bisa **masukin petanya** nanti kalau misalnya pas lagi ada ininya, ah, masuk, bisa masuk gitu [ke cetak laporan]. Bagus banget ya."*
   - **Intensi:** Sumber posisi & status kapal pada Peta Taktis berasal dari entri **Nota Dinas Posisi Kapal Bulanan** (bukan `FLEET_34_TACTICAL_SEED` hardcoded), dan **Peta Sebaran Kapal** ikut tercetak tajam di dokumen PDF/Print `NDPrint`.
4. **Tampilkan "Revisi Pagu ke-N" dari SIKAP:**
   - Mengonsumsi data `TX_Revisi_Pagu` dari `SIKAP` Fase 3 untuk ditampilkan di Ikhtisar & Rincian Anggaran Radar POA.

---

## 2. Audit Kondisi Saat Ini (*As-Is*)

| Komponen | Lokasi File Aktual | Kondisi Saat Ini | Gap / Masalah |
|---|---|---|---|
| **Jadwal Operasi** | `services/RincianService.js` (`_rcOperasi` baris 2008, 2184, 2274, 2382; `_rcKepatuhan` baris 2605), `services/RiwayatService.js` (baris 22, 164), `utils/Constants.js` (`SHEET_OPERASI.JADWAL_OPERASI` baris 26) | Membaca sheet `JADWAL_OPERASI` yang tidak memiliki data dan memang dilarang/tidak ada secara operasional. | Harus dihapus/diganti dengan **Monitoring Target & Realisasi Hari Operasi (9 Kapal POA)** agar tidak tampil kosong atau menyalahi prosedur operasi. |
| **Kapal Terbaik** | `services/DashboardService.js` (`dashboard_getScoringKapalTerbaik` baris 824–909), `html/views/KapalTerbaik.html`, `html/Script_Main.html` (baris 2237 `"5 Kapal Layar Teraktif"`) | Menggunakan `FLEET_34_TACTICAL_SEED` dummy dengan formula `kia = idx % 4`, `kii = idx % 3`, dan bobot hardcoded `0.40 normHari + 0.35 normPoin + 0.15 normRiksa + 0.10 normValuasi`. | **1. Sama sekali tidak menghitung TL Target Operasi maupun penalti minus.**<br>**2. Angka dummy hardcoded.**<br>**3. Kerancuan label** antara `"Kapal Terbaik"` (berbasis IKOA) dan `"Kapal Layar Teraktif"` (hanya hari layar). |
| **Peta Taktis & Cetak** | `services/DashboardService.js` (`FLEET_34_TACTICAL_SEED` baris 708, `_dashGetTacticalFleet` baris 745–797), `html/Script_Print.html`, `html/WppGeoData.html` | Posisi `lat`/`lng`/`wpp`/`status` diambil hardcoded dari `FLEET_34_TACTICAL_SEED`. `Script_Print.html` (`NDPrint`) belum merender peta Indonesia/posisi kapal di output PDF. | Tidak terhubung ke **Nota Dinas posisi kapal bulanan** dan belum ada peta visual di dokumen **Cetak Laporan**. |

---

## 3. Prasyarat Data & Keputusan Stakeholder

| Item Prasyarat | PIC / Sumber | Strategi Fallback |
|---|---|---|
| **Dokumen Manual IKU Indeks Kinerja Operasi Armada (IKOA)** | Tim Operasi / Pembicara 3 | Desain tabel parameter **`Ref_Bobot_IKOA`** berbasis sheet sehingga seluruh bobot (% Capaian Hari, % TL Target Operasi, Faktor Penalti Minus per Target Tidak TL, Komponen Tambahan) dapat diisi/disesuaikan persis sesuai Manual IKU tanpa menyentuh kode JavaScript! |
| **Daftar 9 Kapal POA & Alokasi Target Hari Operasi Tahunan** | Tim Operasi / Pembicara 3 | Gunakan filter `JenisKapal = 'KAPAL_PUSAT'` (atau flag `IsKapalPOA = true` di Master `Kapal` — 9 kapal utama POA: Orca 01–06, Barakuda, Paus, Akar Bahar sesuai daftar resmi) + sheet `TX_Hari_Operasi_Kapal` agar dapat di-update langsung. |
| **Sampel Nota Dinas Bulanan Posisi Kapal** | Tim Operasi / Pembicara 3 | Sediakan form input & impor tabel posisi kapal bulanan disertai kolom `NomorNotaDinas`, `TanggalNotaDinas`, dan tautan PDF Nota Dinas di Drive. |

---

## 4. Desain Skema Basis Data & Migrasi Self-Healing (`RadarPOA_Pusat_DB`)

### 4.1 Sheet Baru: `TX_Hari_Operasi_Kapal` (Monitoring 9 Kapal POA & Deteksi Kanibal)

| # | Nama Kolom | Tipe Data | Format Sheet | Nullable | Contoh Nilai | Aturan Bisnis & Validasi |
|---|---|---|---|---|---|---|
| 1–10 | *(STD_COLS)* | — | — | — | `HOP-2026-00001` | `Periode` mengikuti periode update (`YYYY-MM-WW` / `YYYY-MM`). |
| 11 | `Tahun` | Integer | Number `0` | Tidak | `2026` | Tahun anggaran operasi. |
| 12 | `KapalID` | Text (FK) | Plain Text `@` | Tidak | `KP-ORCA-01` | Mengacu `Kapal.KapalID` (ber-flag `IsKapalPOA = true`). |
| 13 | `NamaKapal` | Text | Text (`LEFT`) | Tidak | `KP. ORCA 01` | Snapshot nama kapal. |
| 14 | `TargetHariOperasi` | Number | Number `0` | Tidak | `180` | Jatah alokasi target hari operasi tahunan kapal tsb. |
| 15 | `RealisasiHariOperasi` | Number | Number `0` | Tidak | `195` | Total hari operasi yang sudah dijalani s.d. periode berjalan. |
| 16 | `StatusTeknis` | Enum | Text (`CENTER`) | Tidak | `OPERASIONAL` | `OPERASIONAL` | `SIAP_PANGKALAN` | `RUSAK` | `GALANGAN`. |
| 17 | `AmbilAlokasiDariKapalID` | Text (FK) | Plain Text `@` | Ya | `KP-AKAR-BAHAR-01` | Opsional: kapal rusak yang hari operasinya diambil/dikanibal. |
| 18 | `KeteranganTeknis` | Text | Wrap Text | Ya | `Mengambil 15 hari operasi KP. Akar Bahar 01 yang rusak mesin` | Wajib diisi jika `StatusTeknis = 'RUSAK'` atau `Realisasi > Target`. |

### 4.2 Sheet Baru: `Ref_Bobot_IKOA` (Parameter Rumus Manual IKU — Zero Hardcode)

| # | Nama Kolom | Tipe Data | Contoh Nilai | Keterangan |
|---|---|---|---|---|
| 1 | `ParamKey` | Text (PK) | `BOBOT_TL_TARGET` | Kunci parameter rumus IKOA. |
| 2 | `Label` | Text | `Bobot Tindak Lanjut Target Operasi` | Label tampil di breakdown UI & Dasar Hukum. |
| 3 | `Nilai` | Number | `0.50` | Nilai numerik (contoh default terkalibrasi, di-override sesuai Manual IKU). |
| 4 | `Satuan` | Text | `Bobot (0-1)` / `Poin Penalti` | Satuan parameter. |
| 5 | `Keterangan` | Text | `Variabel paling besar sesuai Manual IKU` | Penjelasan dasar perhitungan. |

**Parameter Baku di `Ref_Bobot_IKOA`:**
- `BOBOT_TL_TARGET` *(default `0.50` — variabel paling besar)*
- `BOBOT_HARI_OPERASI` *(default `0.35`)*
- `BOBOT_HASIL_PEMERIKSAAN` *(default `0.15` — KIA/KII/Rumpon/Riksa)*
- `PENALTI_PER_TARGET_TIDAK_TL` *(default `15` poin minus per target operasi yang diabaikan/tidak di-TL)*
- `MAX_CAP_PENALTI` *(default `60` atau `0` jika tanpa batas sesuai Manual IKU)*
- `MIN_CAPAIAN_HARI_PCT` *(ambang minimum capaian hari)*

### 4.3 Sheet Baru: `TX_Kinerja_Operasi_Kapal` (Data Penilaian Kapal Terbaik per TW)

| # | Nama Kolom | Tipe Data | Nullable | Contoh Nilai | Aturan Bisnis |
|---|---|---|---|---|---|
| 1–10 | *(STD_COLS)* | — | — | `IKOA-2026-0001` | — |
| 11 | `Tahun` | Integer | Tidak | `2026` | Tahun evaluasi. |
| 12 | `Triwulan` | Enum | Tidak | `TW3` | `TW1`..`TW4`. |
| 13 | `KapalID` | Text (FK) | Tidak | `KP-ORCA-02` | Mengacu `Kapal.KapalID`. |
| 14 | `TargetHariTW` | Number | Tidak | `45` | Target hari operasi kapal pada TW terkait. |
| 15 | `RealisasiHariTW` | Number | Tidak | `42` | Realisasi hari layar/operasi pada TW terkait. |
| 16 | `JumlahTargetOperasi` | Integer | Tidak | `5` | Jumlah target/rencana operasi (intercept/target) yang diberikan ke kapal. |
| 17 | `JumlahTLTargetOperasi` | Integer | Tidak | `5` | Jumlah target operasi yang berhasil ditindaklanjuti (di-TL). |
| 18 | `JumlahTargetTidakTL` | Integer | Tidak | `0` | Jumlah target operasi yang matang/diberikan namun **tidak di-TL** (pemicu **minus**!). |
| 19 | `KIA` | Integer | Tidak | `2` | Kapal Ikan Asing yang ditindak. |
| 20 | `KII` | Integer | Tidak | `3` | Kapal Ikan Indonesia yang ditindak. |
| 21 | `Rumpon` | Integer | Tidak | `1` | Penertiban rumpon ilegal. |
| 22 | `VolumeRiksa` | Integer | Tidak | `64` | Total kapal diperiksa. |
| 23 | `StatusOperasiTW` | Enum | Tidak | `OPERASIONAL` | `OPERASIONAL` | `SIAP_PANGKALAN` | `GALANGAN` | `RUSAK`. |
| 24 | `CatatanPenilaian` | Text | Ya | `Seluruh target operasi TW III tertangani` | Catatan verifikasi Tim Operasi. |

### 4.4 Sheet Baru: `TX_Posisi_Kapal_Bulanan` (Berbasis Nota Dinas Bulanan)

| # | Nama Kolom | Tipe Data | Nullable | Contoh Nilai | Aturan Bisnis |
|---|---|---|---|---|---|
| 1–10 | *(STD_COLS)* | — | — | `POS-2026-0001` | `Periode` format `YYYY-MM`. |
| 11 | `PeriodeBulan` | Text | Tidak | `2026-11` | Bulan penerbitan Nota Dinas. |
| 12 | `NomorNotaDinas` | Text | Tidak | `ND-412/DJPSDKP.3/OPS/XI/2026` | Nomor Nota Dinas resmi posisi kapal. |
| 13 | `TanggalNotaDinas` | Date | Tidak | `2026-11-02` | Tanggal terbit Nota Dinas. |
| 14 | `EvidenceNodinURL` | Text (URL) | Ya | `https://drive.google.com/...` | PDF Nota Dinas resmi di Drive. |
| 15 | `KapalID` | Text (FK) | Tidak | `KP-ORCA-01` | Mengacu `Kapal.KapalID`. |
| 16 | `StatusKapal` | Enum | Tidak | `OPERASIONAL` | `OPERASIONAL` | `SIAP_PANGKALAN` | `GALANGAN` | `RUSAK`. |
| 17 | `WPP` | Text | Tidak | `715` | WPPNRI / `Pangkalan` / `Galangan`. |
| 18 | `Pangkalan` | Text | Tidak | `Pangkalan Bitung` | Lokasi sandar / pangkalan. |
| 19 | `Lat` | Number | Tidak | `1.45` | Lintang desimal. |
| 20 | `Lng` | Number | Tidak | `125.18` | Bujur desimal. |

### 4.5 Pembaruan Master `Kapal` (`MasterDataService.js`)
- Tambah kolom opsional `IsKapalPOA` (boolean: `true` untuk 9 kapal POA yang dipantau hari operasinya) dan `TargetHariTahunanDefault` agar daftar 9 kapal tidak hardcoded di JS.

---

## 5. Spesifikasi Backend & Kontrak API RPC

### 5.1 Monitoring Target & Realisasi Hari Operasi 9 Kapal (`RincianService.js` & `DashboardService.js`)
- **Hapus total** pembacaan `SHEET_OPERASI.JADWAL_OPERASI` di:
  - `services/RincianService.js` (`_rcOperasi` baris 2008, 2184, 2274, 2382; `_rcKepatuhan` baris 2605).
  - `services/RiwayatService.js` (baris 22, 164).
- **Ganti dengan helper `_dashGetHariOperasi9Kapal(tahun)`:**
  - Membaca `TX_Hari_Operasi_Kapal` (baris `ACTIVE` tahun berjalan).
  - Untuk setiap kapal:
    - `sisaHari = target - realisasi` (bila negatif → `sisaHari = 0`, `lebihHari = Math.abs(target - realisasi)`).
    - `isKanibal = realisasi > target` (atau `Boolean(AmbilAlokasiDariKapalID)`).
    - `isRusak = statusTeknis === 'RUSAK'`.
    - `statusLabel`: `'Kanibal (+' + lebihHari + ' hr)'` | `'Rusak — Tidak Bisa Operasi'` | `'Sesuai Target'` | `'Sisa ' + sisaHari + ' hr'`.
  - Hitung KPI agregat 9 Kapal: `totalTargetHari`, `totalRealisasiHari`, `totalSisaHari`, `jumlahKapalKanibal`, `jumlahKapalRusak`.
- Buat endpoint CRUD `operasi_getHariOperasi(token, tahun)` & `operasi_saveHariOperasi(token, payload)` *(RBAC: `SUPERADMIN`, `DIREKTUR`, `KADIV`, `STAF` Operasi)*.

### 5.2 Rumus Resmi "Kapal Terbaik" IKOA (`services/DashboardService.js → dashboard_getScoringKapalTerbaik`)
1. Muat bobot & penalti secara dinamis dari `Ref_Bobot_IKOA` (`_dashLoadBobotIkoa()`).
2. Muat entri `TX_Kinerja_Operasi_Kapal` untuk `(year, triwulan)`.
3. Hitung skor per kapal $k$:
   - **Capaian Hari Operasi (% capped 100 atau sesuai aturan IKU):**
     $$C_{\text{hari}} = \min\!\left(100,\; \frac{\text{RealisasiHariTW}}{\max(1, \text{TargetHariTW})} \times 100\right)$$
   - **Tindak Lanjut Target Operasi (% — Variabel Terbesar):**
     $$C_{\text{TL}} = \begin{cases} 100 & \text{jika } \text{JumlahTargetOperasi} = 0 \text{ dan tidak ada target terlewat} \\ \dfrac{\text{JumlahTLTargetOperasi}}{\text{JumlahTargetOperasi}} \times 100 & \text{lainnya} \end{cases}$$
   - **Komponen Penindakan & Pemeriksaan (`C_hasil`):** dinormalisasi $0..100$ berdasarkan poin `(15*KIA + 5*KII + 3*Rumpon + Riksa)` terhadap maksimum armada pada TW tsb.
   - **Skor Bruto Positif:**
     $$S_{\text{bruto}} = (w_{\text{hari}} \cdot C_{\text{hari}}) + (w_{\text{TL}} \cdot C_{\text{TL}}) + (w_{\text{hasil}} \cdot C_{\text{hasil}})$$
   - **Penalti Minus (Tidak Men-TL Target Operasi):**
     $$P_{\text{minus}} = \text{JumlahTargetTidakTL} \times \text{PENALTI\_PER\_TARGET\_TIDAK\_TL}$$
   - **Skor Akhir:**
     $$S_{\text{akhir}} = \text{round}\!\left(S_{\text{bruto}} - P_{\text{minus}},\; 1\right)$$
     *(Catatan: `S_akhir` **boleh bernilai negatif/minus** apabila `JumlahTargetTidakTL` besar, persis mencerminkan pernyataan pimpinan: "kagak gerak dia. Udah, minus.")*
4. **Eligibility Podium Top 3:** Kapal berstatus `GALANGAN` atau `RUSAK` tetap tercatat di tabel leaderboard dengan keterangan status, namun **tidak masuk Podium Top 3**.
5. Sediakan endpoint `operasi_saveKinerjaKapalTW(token, payload)` & impor batch Excel kinerja operasi dari Tim Operasi.

### 5.3 Posisi Kapal Berbasis Nota Dinas Bulanan (`_dashGetTacticalFleet` & `posisiKapal_*`)
- Buat `operasi_getPosisiBulanan(token, periodeBulan)` & `operasi_savePosisiBulanan(token, payload)` (bisa input batch semua kapal sekaligus dalam 1 Nota Dinas + upload/link Drive PDF Nota Dinas).
- Di `_dashGetTacticalFleet()`:
  1. Ambil snapshot terbaru dari `TX_Posisi_Kapal_Bulanan` (`Status = 'ACTIVE'`, `PeriodeBulan` terkini).
  2. Gabungkan metadata kelas & panjang dari `Master_Kapal`.
  3. Kembalikan metadata sumber di `data`: `sumberPosisi: { mode: 'NOTA_DINAS' | 'FALLBACK_MASTER', nomorNotaDinas, tanggalNotaDinas, periodeBulan, evidenceUrl }`.

### 5.4 Konsumsi Revisi Pagu ke-N dari SIKAP (`R-3b`)
- Di `AggregatorService.js` (`_aggIngestSikap`) dan `RincianService.js` (`_rcAnggaran`): baca `TX_Revisi_Pagu` (degradasi aman jika sheet belum ada di SIKAP) dan sertakan `revisiKeAktif`, `nomorDipaAktif`, serta tabel seksi **"Riwayat Revisi Pagu DIPA"**.

---

## 6. Spesifikasi Frontend, UI/UX & Peta di Cetak Laporan

### 6.1 Pembaruan Ikhtisar & Rincian Operasi (`html/Script_Main.html`, `html/Script_Rincian.html`)
1. **Ikhtisar — Widget Monitoring 9 Kapal POA (Target vs Realisasi Hari Operasi):**
   - Menampilkan progress bar perbandingan `Realisasi / Target` untuk 9 kapal POA.
   - Badge merah/oranye otomatis **"Kanibal +X hr"** jika `realisasi > target` dan badge abu-abu/merah **"Rusak — Tidak Bisa Operasi"** di kolom paling kanan.
   - Menghilangkan seluruh teks/kartu **"Jadwal Operasi"** di Ikhtisar, Rincian Operasi, dan Rincian Kepatuhan.
2. **Ikhtisar — Badge Sumber Nota Dinas pada Peta Taktis:**
   - Di pojok kartu peta: tampilkan chip sumber, mis. `Sumber: ND-412/DJPSDKP.3/OPS/XI/2026 (Nov 2026)` (atau `Mode Data Awal — Menunggu Nota Dinas` bila belum ada entri Nota Dinas).
   - Ubah label `"5 Kapal Layar Teraktif"` (`Script_Main.html` baris 2237) menjadi `"5 Kapal Terbaik (Skor IKOA)"` agar selaras dengan halaman **Kapal Terbaik**.

### 6.2 Pembaruan Halaman `KapalTerbaik.html` (`html/views/KapalTerbaik.html` & `html/Script_Main.html`)
- Tambahkan **Baris Formula Transparan** di atas leaderboard yang membaca bobot dari `Ref_Bobot_IKOA`: e.g. `Skor = (50% TL Target Ops) + (35% Capaian Hari Ops) + (15% Penindakan) − (15 poin × Target Tidak TL)`.
- Kolom Leaderboard baru: `Peringkat | Kapal & Kelas | Target/Realisasi Hari | Target Ops & TL | Tidak TL (Penalti -) | Penindakan | Skor Akhir`.
- Angka penalti & skor minus ditampilkan dengan warna merah (`text-crit`) dan tanda minus eksplisit (`-15,0`).
- Tambah tombol **"Input / Impor Data IKOA TW"** bagi admin/operator Operasi.

### 6.3 Peta Sebaran Kapal di Cetak Laporan (`html/Script_Print.html` — `R-6`)
- **Masalah Teknis Leaflet saat Print/PDF:** Tile peta eksternal Leaflet (OSM/Carto) sering gagal dimuat atau terpotong saat `window.print()` / `page.pdf()` karena masalah asynchronous tile loading & CORS canvas taint.
- **Solusi Deterministik (Inline SVG Vector Map):**
  - Tambahkan fungsi `_ndRenderFleetMapSvg(fleetPoints, wppGeoJson)` di `html/Script_Print.html`:
    - Membaca data batas poligon WPPNRI/Indonesia lokal yang sudah tersedia di `html/WppGeoData.html` (`window.WPP_GEO_DATA`).
    - Memproyeksikan koordinat `(lng: 94..142, lat: -12..7)` secara matematis (Equirectangular aspect-corrected untuk ekuator Indonesia) ke `<svg viewBox="0 0 820 340">`.
    - Merender siluet wilayah WPPNRI + **titik posisi kapal** (berwarna sesuai Kelas/Status: Operasional = hijau/biru tua, Pangkalan = biru muda, Galangan/Rusak = kuning/merah) + legenda + label **Nomor Nota Dinas Sumber**.
  - Peta SVG ini tertanam langsung di HTML `#nd-print-root` saat dialog pracetak dibuka → **100% muncul instan, tajam vektor, tanpa internet/CORS, dan tercetak sempurna di PDF A4!**

---

## 7. Kontrak Integrasi Lintas Aplikasi

- **SIKAP → Radar POA:** `TX_Revisi_Pagu` (`RevisiKe`, `NomorDIPA`, `TanggalRevisi`) dibaca secara read-only di `_aggIngestSikap()` & `_rcAnggaran()`.
- **Operasi (Pusat) → Profil Kapal:** Status `RUSAK` / `OPERASIONAL` dan posisi dari `TX_Posisi_Kapal_Bulanan` memperkaya `dashboard_profilKapal()` bersama data awak `Nakhoda` dan BMN `SIKAP`.

---

## 8. Urutan Langkah Implementasi (*Step-by-Step Engineering Checklist*)

1. **Konstanta & Skema (`utils/Constants.js`, `data/SheetAccess.js`, `DATA_SCHEMA.md`):**
   - Tambah `TX_Hari_Operasi_Kapal`, `Ref_Bobot_IKOA`, `TX_Kinerja_Operasi_Kapal`, `TX_Posisi_Kapal_Bulanan` di `SHEET_PUSAT` & `_autoCreatePusatSheet()`.
   - Hapus penggunaan `JADWAL_OPERASI` dari logika aktif.
2. **Backend Operasi, Hari Operasi, Kapal Terbaik & Peta (`services/DashboardService.js`, `services/RincianService.js`, `services/RiwayatService.js`, `services/AggregatorService.js`):**
   - Implementasikan CRUD & query 9 Kapal POA (`operasi_getHariOperasi`, `operasi_saveHariOperasi`).
   - Refactor `dashboard_getScoringKapalTerbaik()` memakai rumus IKOA + penalti minus dari `Ref_Bobot_IKOA`.
   - Refactor `_dashGetTacticalFleet()` memprioritaskan `TX_Posisi_Kapal_Bulanan` (Nota Dinas).
   - Ganti seksi Jadwal Operasi di `_rcOperasi()` & `_rcKepatuhan()` dengan **Target & Realisasi Hari Operasi 9 Kapal (Deteksi Kanibal & Rusak)**.
   - Integrasikan `TX_Revisi_Pagu` dari SIKAP di `_aggIngestSikap()` & `_rcAnggaran()`.
3. **Frontend & Peta Cetak (`html/Script_Main.html`, `html/views/KapalTerbaik.html`, `html/Script_Rincian.html`, `html/Script_Print.html`):**
   - Implementasikan UI Monitoring 9 Kapal POA (badge Kanibal/Rusak), modal input Nota Dinas posisi kapal & data IKOA TW, perombakan tabel `KapalTerbaik.html`, serta generator peta inline SVG `_ndRenderFleetMapSvg()` di `Script_Print.html`.
4. **Unit Test & Audit Visual (`tests/radar_poa.test.js`, `tests/print_formal.test.js`, `tests/rincian.test.js`, `tests/visual_audit.js`).**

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
1. **Penalti Minus pada Rumus Kapal Terbaik (`tests/radar_poa.test.js`):**
   - Kapal A: Hari operasi 100%, `JumlahTargetOperasi = 3`, `JumlahTLTargetOperasi = 3`, `JumlahTargetTidakTL = 0` → skor tinggi positif.
   - Kapal B: Hari operasi 100%, `JumlahTargetOperasi = 3`, `JumlahTLTargetOperasi = 0`, `JumlahTargetTidakTL = 3` → terkena penalti `-45`, skor akhir anjlok (atau minus) di bawah kapal yang rajin men-TL target!
   - Kapal C (`GALANGAN` / `RUSAK`) → tidak masuk Podium Top 3.
2. **Deteksi Kanibal & Rusak (9 Kapal POA):**
   - Kapal 1 target `100` hari, realisasi `120` hari → flag `isKanibal = true`, label `Kanibal (+20 hr)`.
   - Kapal 2 `StatusTeknis = 'RUSAK'` → flag `isRusak = true`, kolom keterangan menampilkan alasan rusak & pengalihan.
3. **Peta Nota Dinas Bulanan & Cetak SVG PDF (`tests/print_formal.test.js` & `tests/visual_audit.js`):**
   - Simpan data `TX_Posisi_Kapal_Bulanan` dengan `NomorNotaDinas = 'ND-999/TEST'` → `_dashGetTacticalFleet` mengembalikan posisi baru + nomor Nodin.
   - `NDPrint.buildHtml()` untuk halaman `ikhtisar` menyertakan `<svg class="nd-fleet-map-svg">` beserta pin kapal dan nomor Nota Dinas; file PDF `13a-ikhtisar-a4.pdf` terender tanpa kotak kosong.
4. **Ketidakberadaan "Jadwal Operasi":**
   - `rincian_get('operasi')` tidak lagi mengembalikan seksi `jadwal` dan menggantinya dengan seksi `hariOperasi9Kapal`.

---

## 10. Risiko, Pitfall Google Apps Script, & Strategi Rollback

| Risiko / Pitfall | Mitigasi Teknis |
|---|---|
| **Ukuran HTML PDF Bertambah karena Koordinat GeoJSON di SVG** | Simplifikasi/desimasi titik poligon daratan/WPP dari `WppGeoData.html` saat dirender di SVG (presisi `0.1` derajat sudah sangat tajam untuk lebar A4 180mm, menjaga SVG < 35 KB). |
| **Perubahan Bobot Manual IKU oleh Tim Operasi di Tengah Tahun** | Karena seluruh bobot dibaca dari `Ref_Bobot_IKOA`, penyesuaian rumus cukup dilakukan melalui edit angka di tabel referensi (atau UI Pengaturan Bobot oleh Superadmin) tanpa redeploy kode. |
| **Strategi Rollback** | Selama `TX_Kinerja_Operasi_Kapal` / `TX_Posisi_Kapal_Bulanan` belum terisi data riil, service tetap memiliki fallback terstruktur dengan indikator status jelas `"Menunggu Input Nota Dinas / Data Operasi"` agar tampilan tidak kosong/error. |
