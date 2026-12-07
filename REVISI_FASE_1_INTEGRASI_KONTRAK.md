# REVISI FASE 1 — Integrasi Pemantauan Kontrak & Status BAST Lintas Satelit (Radar POA)

> **Status Dokumen:** Siap Eksekusi (Prioritas #1 — Mendampingi Go-Live SIKAP Minggu Depan)  
> **Lingkup Proyek:** `Radar-POA` (`/home/pinefeast/Projects/Radar-POA/`)  
> **ID Revisi Terkait:** `R-1a` (pasangan langsung `SIKAP/REVISI_FASE_1_KONTRAK_STNK.md`)

---

## 1. Metadata Fase & Konteks Feedback Presentasi

| Atribut | Nilai |
|---|---|
| **Fase / Prioritas** | Fase 1 — **P0 (Sinkronisasi Go-Live Kontrak Minggu Depan)** |
| **Target Waktu** | Minggu ke-1 pasca presentasi |
| **Stakeholder & PIC** | • Pembicara 3 (Pimpinan — menugaskan pemantauan kontrak sampai BAST minggu depan)<br>• Pembicara 1 (PIC koordinasi kontrak: **Pak Hamzah, Pak Nanang, Pak Oji**)<br>• Pimpinan Dit. POA (Pengguna halaman `Ikhtisar` & `Rincian Pengadaan`) |
| **Keterkaitan Lintas Aplikasi** | Mengonsumsi kolom baru dari `RadarPOA_SIKAP_DB.TX_Paket_Progres` (yang di-upgrade pada `SIKAP/REVISI_FASE_1_KONTRAK_STNK.md`). |

### Kutipan & Intensi Feedback Presentasi
- *Pembicara 3:* *"Kemudian untuk tadi, eh, kontrak ya... kalau ini kan sampai dengan BAST, ya? Nah, ini datanya itu Pak Hamzah itu masih manual. Excel... tidak terlihat dashboard-nya itu kan, sampai dengan, eh, selesai dan seterusnya. Nah, ini saya minta ini minggu depan langsung aplikasi... bisa kepantau langsung progresnya. Karena ini kita memang butuh buat memantau data-data kontrak ini."*
- *Pembicara 1:* *"Nanti jadi dari kontrak ini hubungannya Pak Hamzah, Pak Nanang, Pak Oji. Nah, ini orang-orang kunci kontrak nih."*
- **Intensi:** Ketika tim Pak Hamzah mengimpor & memperbarui kontrak di **SIKAP** minggu depan, pimpinan Dit. POA di **Radar POA** wajib langsung dapat memantau:
  1. Berapa kontrak yang masih berjalan, sudah BAST, atau melewati target tanggal BAST/selesai kontrak.
  2. Siapa PPK dan PIC kontraknya (`Pak Hamzah`, `Pak Nanang`, `Pak Oji`, dll.), kapan target BAST, nomor & tanggal BAST, serta progres fisik vs keuangan secara akurat (bukan sekadar heuristik bulan).

---

## 2. Audit Kondisi Saat Ini (*As-Is*)

| Komponen | Lokasi File Aktual | Kondisi Saat Ini | Gap / Masalah |
|---|---|---|---|
| **Aggregator SIKAP** | `services/AggregatorService.js` (`_aggIngestSikap`, baris 194–374) | Membaca `SHEET_SIKAP.PAKET_PROGRES` dan `SHEET_SIKAP.MASTER_PAKET`; menghitung jumlah paket per tahap (`PERSIAPAN`..`SELESAI`), total kontrak, dan rata-rata progres fisik. | Belum mengagregasi jumlah paket **Kritis/Terlambat berbasis `TglTargetBAST`**, jumlah **Selesai BAST**, maupun mengelompokkan kontrak per **PIC/PPK**. |
| **Rincian Pengadaan** | `services/RincianService.js` (`_rcPengadaan`, baris 816–1043) | Menentukan `isTelat` hanya jika tahap `PERSIAPAN`/`PEMILIHAN` setelah bulan tertentu (`RC_THRESHOLD.PAKET_TELAT_BULAN`) dan `isKritis` berdasarkan bulan akhir & fisik (`PAKET_KRITIS_BULAN`). | **1. Tidak berbasis tanggal kontrak/BAST nyata:** Tidak membaca `TglKontrak`, `TglSelesaiKontrak`, `TglTargetBAST`, `NomorBAST`, `TglBAST`, `EvidenceBAST`, `PPK`, `PIC_Kontrak`, `AdendumKe`.<br>**2. Nama Paket:** Hanya membaca `Master_Paket`, belum fallback ke `r['NamaPaket']` yang ditulis impor batch SIKAP. |
| **Ikhtisar & Tabel Rincian** | `services/DashboardService.js`, `html/Script_Main.html`, `html/Script_Rincian.html` | Menampilkan ringkasan pengadaan dasar pada tabel eksekutif dan Rincian `#rincian?domain=pengadaan`. | Tidak menyoroti **Status Tenggat Kontrak / BAST** (`Terlambat` vs `Kritis ≤14H` vs `Selesai BAST`) maupun filter PIC/PPK di Rincian Pengadaan. |

---

## 3. Prasyarat Data & Keputusan Stakeholder

| Item | Sumber | Strategi |
|---|---|---|
| **Migrasi kolom baru di `TX_Paket_Progres` SIKAP** | `SIKAP/REVISI_FASE_1_KONTRAK_STNK.md` | **Backward-compatible fallback:** Jika `TglTargetBAST` / `TglSelesaiKontrak` masih kosong pada baris lama, `_rcPengadaan()` tetap memakai heuristik `RC_THRESHOLD` lama agar tidak merusak data historis. |
| **Ambang batas hari kritis kontrak** | Sheet `Opsi` / `Constants.js` | Baca dari `Opsi` (`RC_THRESHOLD.PAKET_KRITIS_HARI`, default `14`), tidak hardcoded mati di dalam logika `RincianService.js`. |

---

## 4. Desain Skema Basis Data & Kontrak Kolom

Radar POA bertindak sebagai **konsumen read-only** terhadap `RadarPOA_SIKAP_DB` (`TX_Paket_Progres` & `Master_Paket`).

### Kolom yang Dibaca dari `SHEET_SIKAP.PAKET_PROGRES`
- **Eksisting:** `RowID`, `DivisiID`, `Periode`, `SubmittedBy`, `Timestamp`, `Status`, `PaketID`, `TahapPekerjaan`, `NilaiKontrak`, `RekananPenyedia`, `NomorKontrak`, `ProgresFisikPct`, `RealisasiKeuangan`, `KendalaKeterangan`, `EvidenceUrl`.
- **Baru (Fase 1 SIKAP):** `NamaPaket`, `PPK`, `PIC_Kontrak`, `TglKontrak`, `TglMulai`, `TglSelesaiKontrak`, `TglTargetBAST`, `NomorBAST`, `TglBAST`, `EvidenceBAST`, `SumberDana`, `AdendumKe`.

### Pembaruan `utils/Constants.js` / `Opsi` di Radar POA
- Pastikan `RC_THRESHOLD` mendukung override dari sheet `Opsi`:
  - `PAKET_KRITIS_HARI`: `14` *(batas sisa hari target BAST dianggap kritis)*.

---

## 5. Spesifikasi Backend & Kontrak API RPC

### 5.1 Pembaruan `services/AggregatorService.js` (`_aggIngestSikap`, baris 194+)
Tambahkan kalkulasi ringkasan kontrak baru pada objek `sikap.paketSummary`:
- `totalPaket`: jumlah paket `ACTIVE`
- `totalNilaiKontrak`: total rupiah kontrak
- `totalRealisasiKeu`: total realisasi keuangan
- `selesaiBastCount`: jumlah paket dengan `TahapPekerjaan` in `['BAST', 'SELESAI']`
- `terlambatCount`: jumlah paket belum BAST/Selesai dengan `TglTargetBAST < today` (atau `TglSelesaiKontrak < today`)
- `kritisCount`: jumlah paket belum BAST/Selesai dengan `0 <= sisaHari <= 14`
- `revisiAdendumCount`: jumlah paket dengan `AdendumKe > 0`
- `onTrackCount`: sisa paket berjalan sesuai jadwal.

### 5.2 Pembaruan `services/DashboardService.js` (`dashboard_getOverview`)
- Sertakan `kontrakHighlight` di payload `executiveGrid` baris Pengadaan / Tata Usaha:
  - Contoh teks status ringkas: `"18 paket · 5 selesai BAST · 2 terlambat"` (dengan tone `crit` jika `terlambatCount > 0`, `warn` jika `kritisCount > 0`, `ok` jika seluruhnya sesuai jadwal).
- Tambahkan ringkasan kontrak di kalimat temuan koma Indonesia (`temuan`) apabila ada kontrak terlambat atau kritis mendekati BAST.

### 5.3 Pembaruan `services/RincianService.js` (`_rcPengadaan`, baris 816–1043)
1. **Resolusi Nama Paket:** `var namaPaket = m.nama !== pid ? m.nama : (String(r['NamaPaket'] || '').trim() || pid);`
2. **Kalkulasi Tenggat Presisi (`_rcComputePaketTenggat`):**
   ```javascript
   function _rcComputePaketTenggat(r, todayDate, kritisHari) {
     var tahap = String(r['TahapPekerjaan'] || '').toUpperCase();
     if (tahap === 'SELESAI' || (tahap === 'BAST' && r['NomorBAST'])) {
       return { code: 'SELESAI_BAST', badge: _rcBadge('Selesai BAST', 'ok'), sisaHari: null };
     }
     var targetStr = _rcYmd(r['TglTargetBAST']) || _rcYmd(r['TglSelesaiKontrak']);
     if (!targetStr) {
       // Fallback ke heuristik lama bila tanggal target belum diisi
       return null;
     }
     var sisa = _rcDaysUntil(targetStr, todayDate);
     if (sisa < 0) return { code: 'TERLAMBAT', badge: _rcBadge('Terlambat ' + Math.abs(sisa) + ' hr', 'crit'), sisaHari: sisa };
     if (sisa <= kritisHari) return { code: 'KRITIS', badge: _rcBadge('Kritis H-' + sisa, 'warn'), sisaHari: sisa };
     return { code: 'ON_TRACK', badge: _rcBadge('H-' + sisa, 'info'), sisaHari: sisa };
   }
   ```
3. **Kolom & Filter Baru di Seksi Utama `_rcPengadaan`:**
   - Tambahkan kolom: `PPK / PIC`, `Target BAST`, `Tenggat`, `Nomor & Tgl BAST`, `Adendum`.
   - Tambahkan filter baru:
     - `pic`: opsi unik dari `PIC_Kontrak` & `PPK`
     - `tenggat`: `Terlambat`, `Kritis`, `Sesuai Jadwal`, `Selesai BAST`
     - `sumberDana`: `RM`, `PNBP`, `ABT`.
4. **Seksi Sekunder Baru: `Paket Kritis & Melewati Target BAST`:**
   - Memilah otomatis daftar kontrak prioritas tinggi (terlambat / kritis ≤ 14 hari / deviasi fisik-keuangan > threshold) agar pimpinan langsung melihat paket mana yang harus dikejar saat rapat.
5. **Temuan Otomatis (`findings[]`):**
   - Tambahkan temuan eksplisit jika `cntTerlambatBast > 0` atau `cntKritisBast > 0`, beserta daftar nama PIC/PPK terkait.

---

## 6. Spesifikasi Frontend, UI/UX & Alur Interaksi

### 6.1 `html/Script_Main.html` (Ikhtisar — Blok Pengadaan / Kontrak)
- Pada **Tabel Monitoring Eksekutif Lintas Satelit** (`executiveGrid`), baris **Pengadaan / Kontrak (SIKAP)** menampilkan pill jumlah paket **Selesai BAST**, **Berjalan**, dan **Kritis/Terlambat** yang ketika diklik langsung membuka `#rincian?domain=pengadaan` dengan filter terkait.
- Pada **Kartu Ringkasan Anggaran & Pengadaan** di Ikhtisar, tampilkan indikator cepat `Kontrak BAST: X / Y paket`.

### 6.2 `html/Script_Rincian.html` (`#rincian?domain=pengadaan`)
- Render kolom `Target BAST`, badge `Tenggat` (`crit`/`warn`/`ok`), kolom `PPK / PIC`, dan tautan dokumen BAST (`EvidenceBAST`) secara manusiawi (tanpa enum mentah `SELESAI_BAST` / `KRITIS`).
- Pastikan saat user mengklik **"Cetak Nota Dinas"** dari halaman Rincian Pengadaan, `NDPrint` menyertakan seksi **Daftar Kontrak Kritis/Terlambat** dan kolom **BAST** dengan tanggal terformat `dd MMM yyyy`.

---

## 7. Kontrak Integrasi Lintas Aplikasi (`SIKAP` → `Radar-POA`)

- Semua tanggal (`TglKontrak`, `TglTargetBAST`, `TglBAST`) dari Google Sheets dapat berupa objek `Date` GAS atau string `yyyy-mm-dd` → **wajib** dikonversi menggunakan `_rcYmd()` sebelum masuk payload RPC `rincian_get()` (karena `google.script.run` gagal menserialisasi objek `Date` mentah di beberapa struktur bersarang!).
- Tidak ada kolom PII pribadi pegawai di `TX_Paket_Progres` (`PPK`/`PIC_Kontrak` adalah nama pejabat/staf penanggung jawab paket pengadaan).

---

## 8. Urutan Langkah Implementasi (*Step-by-Step Engineering Checklist*)

1. **Aggregator (`services/AggregatorService.js`):**
   - Perbarui `_aggIngestSikap()` untuk menghitung `paketSummary` (terlambat, kritis, selesai BAST, adendum).
2. **Dashboard Overview (`services/DashboardService.js`):**
   - Perbarui `executiveGrid` & kalimat temuan di `dashboard_getOverview()` untuk merefleksikan metrik BAST & keterlambatan kontrak.
3. **Drill-Down Pengadaan (`services/RincianService.js`):**
   - Perbarui `_rcPengadaan()` dengan `_rcComputePaketTenggat()`, kolom `PPK`, `PIC_Kontrak`, `TglTargetBAST`, `NomorBAST`, `TglBAST`, seksi prioritas kontrak kritis/terlambat, dan filter baru.
   - Pastikan seluruh token status baru terdaftar di `RC_LABEL` agar terhumanisasi penuh.
4. **Frontend (`html/Script_Main.html`, `html/Script_Rincian.html`, `html/Script_Print.html`):**
   - Perbarui tampilan ringkasan kontrak di Ikhtisar dan humanisasi enum di `Script_Print.html`.
5. **Pengujian (`tests/rincian.test.js`, `tests/fixtures/rincian_fixtures.js`, `tests/print_formal.test.js`).**

---

## 9. Rencana Pengujian & Kriteria Penerimaan (*QA & UAT*)

### Perintah Verifikasi
```bash
cd /home/pinefeast/Projects/Radar-POA
node lint_ui.js
node --test tests/rincian.test.js tests/radar_poa.test.js tests/print_formal.test.js
node tests/visual_audit.js
```

### Kasus Uji Wajib
1. **Fixtures Kontrak Baru (`tests/fixtures/rincian_fixtures.js` & `tests/rincian.test.js`):**
   - Paket A: `Tahap = PELAKSANAAN`, `TglTargetBAST = kemarin` → `statusTenggat` = `Terlambat 1 hr` (tone `crit`), masuk temuan & seksi Kontrak Kritis.
   - Paket B: `Tahap = PELAKSANAAN`, `TglTargetBAST = hari ini + 7 hari` → `Kritis H-7` (tone `warn`).
   - Paket C: `Tahap = BAST`, `NomorBAST = BAST/01/2026`, `TglTargetBAST = kemarin` → `Selesai BAST` (tone `ok`, **tidak** dianggap terlambat).
   - Paket D (baris lama tanpa `TglTargetBAST`): fallback aman tanpa `NaN` / `Invalid Date`.
2. **Serialisasi RPC `rincian_get('pengadaan')`:**
   - Pastikan tidak ada objek `Date` mentah di dalam JSON return (semua tanggal string ISO `yyyy-MM-dd`).
3. **Cetak Nota Dinas & Visual Audit:**
   - `12-rincian-pengadaan-desktop.png` dan cetak Nota Dinas Pengadaan terender rapi tanpa overflow atau token UPPER_SNAKE_CASE mentah.

---

## 10. Risiko, Pitfall Google Apps Script, & Strategi Rollback

| Risiko / Pitfall | Mitigasi Teknis |
|---|---|
| **Objek `Date` GAS Mematahkan `google.script.run`** | Selalu bungkus nilai kolom tanggal dari `TX_Paket_Progres` dengan `_rcYmd()` sebelum menyimpannya ke payload return `rincian_get()`. |
| **Cache 15 Menit Menampilkan Status Kontrak Lama Setelah Pak Hamzah Impor** | Instruksikan operator/pimpinan menggunakan tombol **"Sinkronisasi Sekarang"** (`radar_triggerSyncNow`) setelah selesai impor batch di SIKAP, dan pastikan `_rcCacheGet` otomatis terinvalidasi oleh `RADAR_AGG_VERSION` / `DASH_TX_VERSION`. |
| **Strategi Rollback** | Karena seluruh pembacaan kolom baru menggunakan akses properti defensif (`r['TglTargetBAST'] || ''`), Radar POA tetap berjalan normal meski sheet SIKAP belum dimigrasi atau di-rollback. |
