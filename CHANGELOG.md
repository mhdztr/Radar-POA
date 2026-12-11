# CHANGELOG.md

## [Integrasi Sumber Data Operasi & Penindakan] — 03 Des 2026
**Status:** Selesai

**Pencapaian:**
- Menghubungkan spreadsheet sumber Operasi (`OPERASI_SS_ID` dengan ID bawaan `1CNpDiiOxG-56Tf6hzU3LiOI-oSoOoDvgV4UW06ilApM`, fallback Drive auto-discovery, & kontrol tautan/putus di `AdminService`) pada `utils/Constants.js` (`SHEET_OPERASI`) dan `data/SheetAccess.js`.
- Menambahkan ingestor `_aggIngestOperasi()` di `services/AggregatorService.js`, metrik WPP & baris `executiveGrid` (`Operasi` -> drill `#rincian` `operasi`) di `services/DashboardService.js`, serta log entri `DATA_KAPAL`, `DATA_RUMPON`, dan `JADWAL_OPERASI` di `services/RiwayatService.js`.
- Membangun domain penuh ke-8 di `services/RincianService.js` (`_rcOperasi`) & `html/Script_Rincian.html` (`Rincian -> Operasi`) lengkap dengan peta GIS sebaran koordinat (`#rc-ops-map`), grafik penindakan per WPP & kategori pelanggaran, 4 tabel lengkap (`Pemeriksaan & Penindakan Kapal Ikan`, `Pemantauan Rumpon & Objek Pengawasan`, `Jadwal Operasi Kapal Pengawas`, `Rekap Kualitas Data Operasi`), integrasi matriks kepatuhan `Operasi`, serta dukungan cetak Nota Dinas resmi + Lampiran (`Script_Print.html`).
- Menambahkan fixture, 2 unit/integration test baru di `tests/rincian.test.js` & `tests/radar_poa.test.js` (total 31 test), serta skenario & gerbang audit Playwright untuk `Rincian -> Operasi` di `tests/visual_audit.js`.

---

## [Fase 10 — Pembenahan Bahasa Non-Teknis, Tab Rincian Pimpinan, Drawer Persetujuan, & Penyederhanaan Form] — 30 Nov 2026
**Status:** Selesai

**Pencapaian:**
- **Bahasa Non-Teknis Menyeluruh (*Plain Indonesian*):** Menghapus istilah teknis (`Satelit`/`Federasi Satelit`/`Konektor Satelit` → `Sumber Data Unit`/`Aplikasi Unit`/`Data Terpadu`, `Tersinkron`/`Sinkronkan` → `Data Terbaru`/`Perbarui Data Sekarang`, `Riwayat Transaksi Terfederasi` → `Riwayat Laporan Masuk`, `Ditimpa` → `Direvisi`, `Dianulir`/`Anulir` → `Dibatalkan`/`Batalkan`, `P3K` → `PPPK` seragam, `YTD` → `s.d. bulan ini` / `Tahun Berjalan`, `Password` → `Kata Sandi`, `Jabatan yang Dilamar` → `Peran / Jabatan`, `Master Data` → `Data Acuan`, `Audit Log` → `Jejak Audit`, `Admin Panel` → `Pengaturan & Akses`, `Unduh CSV` → `Unduh Excel (CSV)`) serta mengubah kode minggu `YYYY-Wnn` menjadi label manusiawi (contoh: `Minggu 2 Jun 2026`).
- **Tab Navigasi `Rincian` Pimpinan:** Menambahkan tab `Rincian` langsung pada bilah navigasi desktop & mobile (eksklusif `SUPERADMIN`, `DIREKTUR`, `KADIV`; tersembunyi untuk `STAF`), menyinkronkan active state `_updateActiveNav('rincian')`, serta menambahkan banner keterangan peran tenang pada `Ikhtisar` mode `STAF`.
- **Perbaikan Drawer Persetujuan (`#dr-drawer`) & UX Sekunder:** Mengubah tabel 5 kolom di drawer persetujuan menjadi kartu vertikal (`.dr-app-list`/`.dr-app-card`) sehingga tombol `Setujui` & `Tolak` tampil penuh tanpa terpotong; menambahkan bantuan lupa kata sandi di layar Masuk, tombol tutup cepat `×` & auto-dismiss navigasi pada toast, suffix `(data terakhir)` pada tabel unit terputus, dan menghapus menu duplikat dari dropdown profil pengguna.
- **Penyederhanaan Form & Dialog Cetak:** Menambahkan tombol tutup `×` & picker berkas khusus berbahasa Indonesia (`Pilih Berkas` + `Tidak ada lampiran berkas`) pada modal Kegiatan, serta melipat opsi lanjutan `#modal-nd-print` (termasuk `Nomor Naskah`) ke dalam `<details id="nd-adv-box">` (**`Pengaturan Lanjutan`**) yang tertutup secara default saat dibuka.
- **Verifikasi QA:** Seluruh assertion `tests/visual_audit.js`, `lint_ui.js` (10/10 PASS), `node --test tests/*.test.js` (29/29 PASS), dan `impeccable detect --json` (`[]`) terverifikasi hijau berikut inspeksi visual 13 screenshot PNG.

---

## [Fase 9 — Sistem Cetak Naskah Dinas Resmi (Permen KP No. 13 Tahun 2025)] — 30 Nov 2026
**Status:** Selesai

**Pencapaian:**
- Membangun modul `html/Script_Print.html` (`NDPrint`) beserta fungsi murni `NDPrint.buildHtml(docSpec, formCfg)` yang merender Naskah Dinas terpisah ke `#nd-print-root` tanpa artefak UI dasbor web.
- Menerapkan standar Tata Naskah Dinas **Permen KP No. 13 Tahun 2025** untuk **Direktorat Pengendalian Operasi Armada (`DJPSDKP.3`)**, Ditjen PSDKP, KKP RI: Kop resmi dengan Logo Ditjen PSDKP & garis ganda *thin-thick*, mode `NOTA DINAS` & `LAPORAN`, konversi bulan Romawi otomatis, dialog pracetak `#modal-nd-print` ber-*Calendar Picker Anti-Ketik Manual* (`#nd-f-tgl`), opsi TTE SRIKANDI `${ttd_pengirim}`, opsi hapus gelar, preferensi lokal per peran, snapshot grafik `<canvas>` PNG, catatan jujur satelit terputus/taktis, baris `JUMLAH` non-kumulatif, dan pemisahan otomatis `LAMPIRAN I` lanskap (`@page nd-land`) untuk tabel lebar `>= 7` kolom.
- Mengintegrasikan tombol `Cetak Nota Dinas` (`32px`) pada seluruh 7 titik cetak (`Ikhtisar`, `Rincian Data`, `Kapal Terbaik`, `Profil Kapal`, `Kegiatan Direktorat`, `Riwayat Laporan`, dan Modal Detail `#modal-hd`).
- Menambahkan 7 unit test di `tests/print_formal.test.js` dan memperluas `tests/visual_audit.js` untuk menguji modal pracetak, isi `#nd-print-root`, `@media print`, serta keluaran `page.pdf({ format: 'A4' })`.

---

## [Fase 8 — Rincian Data (Drill-Down Pimpinan)] — 30 Nov 2026
**Status:** Selesai

**Pencapaian:**
- Menambahkan backend `services/RincianService.js` (`rincian_get(token, domain, filter)`) dan konstanta `RC_DOMAINS`, `RC_THRESHOLD`, serta `RC_LABEL` di `utils/Constants.js` dengan RBAC eksklusif pimpinan (`SUPERADMIN`, `DIREKTUR`, `KADIV`), cache berpotongan (`90.000` karakter per chunk, TTL 15 menit), serialisasi tanggal aman `yyyy-MM-dd`, humanisasi seluruh enum teknis, dan penyaringan ketat data pribadi.
- Membangun 7 domain analitik rinci (`Anggaran`, `Pengadaan`, `Aset BMN`, `Awak Kapal`, `Armada`, `Kegiatan`, `Kepatuhan Lapor`) lengkap dengan **Temuan Kunci** otomatis berbasis ambang kebijakan, grafik interaktif (`opts.onClick`, `opts.stacked`), serta riwayat progres dan tautan bukti.
- Membangun controller & mesin tabel client-side di `html/Script_Rincian.html` dengan gaya `.rc-*` dan `@media print` di `html/Style.html`: pencarian instan, filter dropdown, kolom dapat diurutkan, paginasi 25 baris, detail baris via `#modal-hd`, ekspor CSV pemisah `;` ber-BOM `\uFEFF`, dan tombol **Cetak A4**.
- Menghubungkan titik masuk drill-down dari `Ikhtisar` (`services/DashboardService.js` & `html/Script_Main.html`): KPI headline, tombol `Rincian ›` kartu analitik, klik titik grafik, baris kategori AKN, status & peringkat WPP peta, serta baris `Ringkasan Satelit` (tersembunyi untuk `STAF`).
- Menambahkan fixture (`tests/fixtures/rincian_fixtures.js`), 11 unit test (`tests/rincian.test.js`), serta skenario E2E & audit Playwright lintas viewport (`tests/visual_audit.js`).

---

## [Fase R0 — Penyelarasan Dokumentasi & Kontrak Redesign UI v2.0] — 23 Nov 2026
**Status:** Selesai

**Temuan Critique Playwright & Pembaruan Kontrak:**
- Mengidentifikasi 6 masalah prioritas melalui audit DOM Playwright (`38` marker overlap di peta 34 kapal, `32` distinct background colors & tinggi `3.086px` karena duplikasi 6 kartu divisi di `Ikhtisar`, `brokenControlRows` `26px` vs `32px` pada toolbar header, double-toast popover sync, framing foto login terpotong, bug `(rows || []).map is not a function` & kontradiksi TW I/TW II serta kapal Galangan Juara 1).
- Menetapkan arsitektur **UI Redesign 4 Fase (`R1`–`R4`)** pada `DESIGN.md` v2.0, `PHASES.md`, `PRD.md`, `ARCHITECTURE.md`, `DATA_SCHEMA.md`, `AGENTS.md`, dan `README.md`:
  - Shell **Top Institutional Bar (`56px`) + Floating Bottom Maritime Dock (`#0E1722`)** + Mobile Overflow Sheet.
  - Peta 34 Kapal berikon siluet SVG berbeda per kelas (`KELAS_I`–`KELAS_V`), layout `68/32`, `0` label menumpuk (`markerOverlaps === 0`).
  - Hierarki `Ikhtisar`: Strip 4 KPI tenang, Analitik asimetris `65/35`, dan **1 Tabel Monitoring Eksekutif Lintas Satelit (`executiveGrid`)** (`<= 2.000px`).
  - Standarisasi `Kapal Terbaik` (podium non-Galangan), `Profil Kapal`, dan 5 halaman sekunder beserta **Calendar Picker Anti-Ketik Manual**.

---

## [Auth Upgrade — Auto-Seed Akun Default & Login Multi-Identifier] — 23 Nov 2026
**Status:** Selesai

**Pencapaian:**
- Menambahkan `ensurePusatSpreadsheet()`, `_autoCreateMasterSheet()`, `_ensureSuperadminSeeded()` di `data/SheetAccess.js` dan `setup_seedSuperadmin()` di `Code.js`.
- Memperbarui `auth_login()` di `services/AuthService.js` untuk mendukung login via Email, NIP ternormalisasi, dan alias peran baku dengan proteksi *brute-force lockout* 5x / 15 menit.
- Membersihkan sisa penamaan lama (`Nautika` / `_NAUTIKA_CHARTS`) di backend dan frontend.

---

## [Fase 2 s.d. Fase 4 — Aggregator SIKAP/Nakhoda, Design System Awal, & Dasbor Pimpinan] — 20 Nov 2026
**Status:** Selesai

**Pencapaian:**
- Pembangunan `AggregatorService.js` (SIKAP, Nakhoda, Pusat) dengan `CacheService` 15 menit dan `RiwayatService.js`.
- Implementasi Split Auth 50/50 fotografis dengan Logo Ditjen PSDKP (`html/AuthPhoto.html`), `Style.html`, `Script_Charts.html`, kalimat temuan dinamis, dan harness Playwright `tests/visual_audit.js`.

---

## [Fase 0 & Fase 1 — Initialization, Skills Migration, & Anti-Monolith Cleanup] — 26 Okt 2026
**Status:** Selesai

**Pencapaian:**
- Inisialisasi repositori terpisah untuk Radar POA (`1qLwCu-2tmCuA8_ICOI8SpystzSP25rGyVftvEPKwFS65K-bnBareyFY4`).
- Migrasi 51 design & engineering skills ke `.agents/skills/` dan penghapusan 20 file form input operasional satelit warisan Nautika.
- Pembaruan `AGENTS.md` dengan aturan non-negotiable aggregator-only dan format commit single-line bahasa Inggris.
