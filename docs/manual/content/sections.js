/**
 * docs/manual/content/sections.js
 * Naskah lengkap Buku Panduan Pengguna Radar POA (v1.0, 2026) — 11 Bab.
 * Seluruh ilustrasi menggunakan tangkapan layar asli 2x Retina dari aplikasi Radar POA
 * tanpa diagram kotak-panah dekoratif, dengan bahasa kerja ASN Dit. POA yang ringkas dan lugas.
 */

module.exports = {
  meta: {
    appName: 'RADAR POA',
    appSubtitle: 'Rekapitulasi Data Strategis',
    docTitle: 'Buku Panduan Pengguna',
    version: 'Versi 1.0',
    edition: 'Edisi 2026',
    year: '2026',
    unit: 'Direktorat Pengendalian Operasi Armada',
    eselon1: 'Direktorat Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan',
    ministry: 'Kementerian Kelautan dan Perikanan Republik Indonesia',
    address: 'Gedung Mina Bahari IV Lantai 11, Jl. Medan Merdeka Timur No. 16, Jakarta Pusat 10110',
    contact: 'Telepon (021) 3519070 (Lacak) · ditjenpsdkp@kkp.go.id · www.kkp.go.id'
  },

  sections: [
    // =========================================================================
    // BAB 01
    // =========================================================================
    {
      id: 'pengenalan',
      num: '01',
      tocTitle: 'Mengenal Radar POA dan Ekosistem Data',
      heading: 'Mengenal Radar POA dan Ekosistem Data',
      pageBreakBefore: false,
      body: `
        <p><strong>Radar POA</strong> (Rekapitulasi Data Strategis POA) adalah portal pemantauan eksekutif tingkat direktorat pada Direktorat Pengendalian Operasi Armada (Dit. POA), Direktorat Jenderal PSDKP, Kementerian Kelautan dan Perikanan RI. Aplikasi ini menghimpun ringkasan kinerja dari seluruh aplikasi unit kerja ke dalam satu dasbor pimpinan yang terukur dan siap cetak.</p>

        <div class="note-box">
          <p><strong>Prinsip Agregator.</strong> Radar POA tidak digunakan untuk mencatat transaksi operasional harian seperti input SP2D, data awak kapal, atau mutasi BMN. Pencatatan teknis harian tetap dilakukan di masing-masing aplikasi unit. Formulir input di Radar POA dikhususkan bagi <strong>Kegiatan Direktorat</strong> serta pengelolaan <strong>Target dan Realisasi IKU</strong>.</p>
        </div>

        <h3 id="sec-1-1" data-toc-code="1.1" data-toc-title="Sumber Data Lintas Aplikasi Unit">Sumber Data Lintas Aplikasi Unit</h3>
        <p>Secara berkala, peladen Radar POA membaca Google Sheets milik tiap unit kerja secara baca-saja, menyaring baris yang berstatus aktif, lalu menyimpannya di memori cache selama 15 menit agar dasbor terbuka cepat tanpa membebani berkas sumber.</p>

        <div class="table-block" data-table-title="Daftar Sumber Data Unit dalam Ekosistem Radar POA">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:24%">Sumber Data</th>
                <th style="width:22%">Unit Pengelola</th>
                <th style="width:54%">Data Strategis yang Dikonsolidasikan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>SIKAP / PATRA</strong></td>
                <td>Subbagian Tata Usaha</td>
                <td>Pagu DIPA, realisasi SP2D dan akrual, paket pengadaan, kepegawaian, serta inventaris dan penghapusan BMN.</td>
              </tr>
              <tr>
                <td><strong>Nakhoda</strong></td>
                <td>Timja Pengawakan</td>
                <td>Postur awak kapal (PNS, PPPK, PPPK Paruh Waktu, PJLP), papan sijil 34 kapal pengawas, dan sertifikat STCW-F.</td>
              </tr>
              <tr>
                <td><strong>Operasi &amp; Pemantauan</strong></td>
                <td>Subdit Operasi &amp; Pemantauan</td>
                <td>Titik penindakan kapal ikan (KII dan KIA), penertiban rumpon/ponton, dan jadwal operasi armada.</td>
              </tr>
              <tr>
                <td><strong>Sistik &amp; Siaga</strong></td>
                <td>Timja Logistik &amp; Harwat</td>
                <td>Siap integrasi untuk stok BBM, amunisi, serta jadwal pemeliharaan galangan (docking).</td>
              </tr>
              <tr>
                <td><strong>Pusat (Radar POA)</strong></td>
                <td>Direktorat POA</td>
                <td>Kegiatan Direktorat lintas unit, Target dan Realisasi IKU multi-tahun, Data Acuan kapal, serta Looker Studio Mart.</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 1.</span> Daftar Sumber Data Unit dalam Ekosistem Radar POA</div>
        </div>

        <h3 id="sec-1-2" data-toc-code="1.2" data-toc-title="Peran Pengguna dan Kewenangan Akses">Peran Pengguna dan Kewenangan Akses</h3>
        <p>Setiap pengguna masuk memakai akun resmi yang telah disetujui administrator. Menu dan tombol aksi menyesuaikan otomatis dengan empat peran baku pada Tabel 2.</p>

        <div class="table-block" data-table-title="Matriks Hak Akses Empat Peran Pengguna Radar POA">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:32%">Fitur / Menu</th>
                <th class="t-ctr" style="width:15%">Staf</th>
                <th class="t-ctr" style="width:17%">Kepala Divisi</th>
                <th class="t-ctr" style="width:18%">Direktur</th>
                <th class="t-ctr" style="width:18%">Super Admin</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Ikhtisar, Peta 34 Kapal, &amp; Mode Presentasi</strong></td>
                <td class="t-ctr">Baca</td>
                <td class="t-ctr">Baca &amp; Telusur</td>
                <td class="t-ctr">Penuh</td>
                <td class="t-ctr">Penuh</td>
              </tr>
              <tr>
                <td><strong>Rincian Data (8 Domain) &amp; Unduh CSV</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Penuh</td>
                <td class="t-ctr">Penuh</td>
                <td class="t-ctr">Penuh</td>
              </tr>
              <tr>
                <td><strong>Kegiatan Direktorat (Catat, Revisi, Batal)</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Penuh</td>
                <td class="t-ctr">Penuh</td>
                <td class="t-ctr">Penuh</td>
              </tr>
              <tr>
                <td><strong>Kelola IKU Multi-Tahun &amp; Kunci TW</strong></td>
                <td class="t-ctr">Baca Saja</td>
                <td class="t-ctr">Input &amp; Kunci</td>
                <td class="t-ctr">Penuh &amp; Buka</td>
                <td class="t-ctr">Penuh &amp; Buka</td>
              </tr>
              <tr>
                <td><strong>Kapal Terbaik, Profil Kapal, &amp; Riwayat</strong></td>
                <td class="t-ctr">Baca</td>
                <td class="t-ctr">Baca &amp; Cetak</td>
                <td class="t-ctr">Baca &amp; Cetak</td>
                <td class="t-ctr">Baca &amp; Cetak</td>
              </tr>
              <tr>
                <td><strong>Cetak Naskah Dinas (Nota / Surat Dinas)</strong></td>
                <td class="t-ctr">Sesuai Layar</td>
                <td class="t-ctr">Semua + Preset</td>
                <td class="t-ctr">Semua + Preset</td>
                <td class="t-ctr">Semua + Preset</td>
              </tr>
              <tr>
                <td><strong>Data Acuan &amp; Impor Armada (.xlsx)</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Kelola</td>
                <td class="t-ctr">Penuh</td>
              </tr>
              <tr>
                <td><strong>Pengaturan &amp; Akses (Akun, Sumber, Mart)</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Persetujuan</td>
                <td class="t-ctr">Seluruh 4 Tab</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 2.</span> Matriks Hak Akses Empat Peran Pengguna Radar POA</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 02
    // =========================================================================
    {
      id: 'akses-navigasi',
      num: '02',
      tocTitle: 'Masuk Sistem, Pendaftaran Akun, dan Navigasi',
      heading: 'Masuk Sistem, Pendaftaran Akun, dan Navigasi',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-2-1" data-toc-code="2.1" data-toc-title="Masuk ke Radar POA dan Proteksi Keamanan">Masuk ke Radar POA dan Proteksi Keamanan</h3>
        <p>Saat tautan web Radar POA dibuka, layar menampilkan foto personel Ditjen PSDKP di sisi kiri dan formulir autentikasi di sisi kanan. Anda dapat masuk menggunakan alamat email dinas (@kkp.go.id) maupun NIP 18 digit tanpa spasi.</p>

        <ol class="step-list">
          <li>Ketik alamat email dinas atau NIP Anda pada kolom <strong>Email / NIP</strong>.</li>
          <li>Masukkan <strong>Kata Sandi</strong>, lalu tekan tombol <strong>Masuk</strong>.</li>
          <li>Bila lupa kata sandi, hubungi Super Administrator Direktorat untuk penyetelan ulang.</li>
        </ol>

        <div class="note-box is-warn">
          <p><strong>Penguncian Otomatis 15 Menit.</strong> Kesalahan memasukkan kata sandi sebanyak 5 kali berturut-turut akan mengunci percobaan masuk sementara selama 15 menit untuk melindungi data strategis pimpinan.</p>
        </div>

        <div class="figure-block" data-figure-title="Layar Masuk Radar POA">
          <img class="shot" src="screenshots/01_login_desktop.png" alt="Layar Masuk Radar POA">
          <div class="fig-cap"><span class="fig-code">Gambar 1.</span> Layar Masuk Radar POA</div>
        </div>

        <h3 id="sec-2-2" data-toc-code="2.2" data-toc-title="Pendaftaran Akun Baru (OTP Email dan Persetujuan)">Pendaftaran Akun Baru (OTP Email dan Persetujuan)</h3>
        <p>Pegawai yang belum memiliki akun dapat mengklik tautan <strong>Daftar Akun</strong> di bawah formulir masuk. Pendaftaran melalui dua tahap verifikasi: kode OTP yang dikirim ke email dinas, kemudian persetujuan oleh Direktur atau Super Administrator.</p>

        <div class="figure-block" data-figure-title="Formulir Pendaftaran Akun Baru Radar POA">
          <img class="shot" src="screenshots/02_register_modal.png" alt="Formulir Pendaftaran Akun Baru">
          <div class="fig-cap"><span class="fig-code">Gambar 2.</span> Formulir Pendaftaran Akun Baru Radar POA</div>
        </div>

        <h3 id="sec-2-3" data-toc-code="2.3" data-toc-title="Navigasi Desktop, Status Sumber Data, dan Tampilan Ponsel">Navigasi Desktop, Status Sumber Data, dan Tampilan Ponsel</h3>
        <p>Pada layar komputer, Radar POA memakai header dua tingkat agar ruang peta dan tabel tampil lapang tanpa bilah samping permanen. Tingkat atas memuat lambang Ditjen PSDKP, tombol status sumber data, pintasan notifikasi, dan profil akun; tingkat kedua memuat tab halaman utama.</p>

        <p>Klik status <strong>Data Terbaru</strong> di pojok kanan atas untuk memeriksa keterhubungan keenam sumber data unit (Pusat, SIKAP, Nakhoda, Operasi, Sistik, dan Siaga). Gunakan tombol <strong>Perbarui Data Sekarang</strong> bila Anda ingin menarik data segar melampaui batas cache 15 menit.</p>

        <div class="figure-block" data-figure-title="Panel Status Koneksi Sumber Data Unit">
          <img class="shot is-popover" src="screenshots/04_sync_popover.png" alt="Panel Status Sumber Data Unit">
          <div class="fig-cap"><span class="fig-code">Gambar 3.</span> Panel Status Koneksi Sumber Data Unit</div>
        </div>

        <p>Pada ponsel (lebar layar 768 px ke bawah), bilah tab atas beralih otomatis menjadi bilah tab bawah berisi empat menu utama dan tombol <strong>Lainnya</strong> untuk membuka lembar menu lanjutan.</p>

        <div class="figure-block" data-figure-title="Tampilan Ponsel (Ikhtisar dan Lembar Menu Lainnya)">
          <div class="fig-pair">
            <img class="shot" src="screenshots/11a_overview_mobile.png" alt="Ikhtisar Tampilan Ponsel">
            <img class="shot" src="screenshots/11b_mobile_sheet.png" alt="Lembar Menu Lainnya di Ponsel">
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 4.</span> Tampilan Ponsel (Kiri: Ikhtisar dan Bilah Bawah; Kanan: Lembar Menu Lainnya)</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 03
    // =========================================================================
    {
      id: 'ikhtisar-iku-peta',
      num: '03',
      tocTitle: 'Dasbor Ikhtisar, IKU Multi-Tahun, dan Peta Taktis',
      heading: 'Dasbor Ikhtisar, IKU Multi-Tahun, dan Peta Taktis',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-3-1" data-toc-code="3.1" data-toc-title="Filter Periode Global, 4 KPI Nasional, dan Panel IKU">Filter Periode Global, 4 KPI Nasional, dan Panel IKU</h3>
        <p>Halaman <strong>Ikhtisar</strong> tampil otomatis setelah masuk. Di pojok kanan atas judul tersedia pengatur periode global (Bulanan atau Rentang Tanggal berkalender terkunci), tombol <strong>Cetak Laporan</strong>, dan tombol <strong>Present</strong> untuk layar rapat.</p>
        <p>Di bawah judul terdapat empat kartu KPI strategis nasional: Serapan SP2D, Postur Awak Kapal, Kesiapan Armada, dan Kegiatan Direktorat. Bagi pimpinan, mengklik kartu KPI langsung membuka halaman Rincian domain terkait.</p>

        <div class="figure-block" data-figure-title="Dasbor Ikhtisar: Strip 4 KPI Nasional dan Panel IKU Cut-Off Triwulan">
          <img class="shot" src="screenshots/03_overview_top.png" alt="Dasbor Ikhtisar Atas dan Panel IKU">
          <div class="fig-cap"><span class="fig-code">Gambar 5.</span> Dasbor Ikhtisar: Strip 4 KPI Nasional dan Panel IKU Cut-Off Triwulan</div>
        </div>

        <h3 id="sec-3-2" data-toc-code="3.2" data-toc-title="Detail Analisis IKU, Kelola Target Multi-Tahun, dan Mode Presentasi">Detail Analisis IKU, Kelola Target Multi-Tahun, dan Mode Presentasi</h3>
        <p>Panel <strong>Indikator Kinerja Utama (IKU)</strong> merangkum capaian cut-off triwulan aktif. Klik <strong>Lihat Detail</strong> untuk memeriksa capaian per indikator, grafik tren kuartalan, serta catatan evaluasi triwulan.</p>

        <div class="figure-block" data-figure-title="Dialog Detail dan Analisis Capaian IKU Triwulan">
          <img class="shot" src="screenshots/05_iku_detail_modal.png" alt="Modal Detail IKU">
          <div class="fig-cap"><span class="fig-code">Gambar 6.</span> Dialog Detail dan Analisis Capaian IKU Triwulan</div>
        </div>

        <p>Untuk memperbarui target tahunan, menambah indikator baru, mengisi realisasi triwulan, atau mengunci cut-off final, pimpinan dan admin dapat membuka tombol <strong>Kelola IKU</strong>.</p>

        <div class="figure-block" data-figure-title="Dialog Kelola Target, Realisasi, dan Kunci Cut-Off IKU Multi-Tahun">
          <img class="shot" src="screenshots/06_iku_manage_modal.png" alt="Modal Kelola IKU Multi-Tahun">
          <div class="fig-cap"><span class="fig-code">Gambar 7.</span> Dialog Kelola Target, Realisasi, dan Kunci Cut-Off IKU Multi-Tahun</div>
        </div>

        <p>Saat paparan rapat pimpinan atau tampilan TV ruang kendali, klik tombol <strong>Present</strong> di pojok kanan atas Ikhtisar. Sistem beralih ke <strong>Mode Presentasi</strong> berlayar penuh tanpa bilah menu; tekan tombol <strong>Keluar Present</strong> atau tombol Esc untuk kembali ke layar kerja.</p>

        <div class="figure-block" data-figure-title="Mode Presentasi untuk Rapat Pimpinan dan Layar Ruang Kendali">
          <img class="shot" src="screenshots/07_present_mode.png" alt="Mode Presentasi Radar POA">
          <div class="fig-cap"><span class="fig-code">Gambar 8.</span> Mode Presentasi untuk Rapat Pimpinan dan Layar Ruang Kendali</div>
        </div>

        <h3 id="sec-3-3" data-toc-code="3.3" data-toc-title="Peta Taktis 34 Kapal (Kelas I–V) dan 20 UPT Pangkalan PSDKP">Peta Taktis 34 Kapal (Kelas I–V) dan 20 UPT Pangkalan PSDKP</h3>
        <p>Peta Taktis menampilkan sebaran seluruh <strong>34 kapal pengawas</strong> di 11 WPPNRI (571 s.d. 718) bersama daftar 5 WPP teratas di sisi kanan. Setiap kapal memakai siluet resmi sesuai kelasnya (Tabel 3) dengan tiga warna status taktis: biru maritim untuk <strong>Operasional di Laut</strong>, hijau untuk <strong>Siap di Pangkalan</strong>, dan kuning kecokelatan untuk <strong>Pemeliharaan Galangan</strong>.</p>

        <div class="table-block" data-table-title="Klasifikasi Lima Kelas Kapal Pengawas pada Peta Taktis">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:16%">Kelas</th>
                <th style="width:20%">Panjang Kapal</th>
                <th style="width:64%">Seri Armada &amp; Cakupan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Kelas I</strong></td>
                <td>&gt; 60 meter</td>
                <td>KP. ORCA 01 s.d. KP. ORCA 06 (6 kapal pengawas samudra).</td>
              </tr>
              <tr>
                <td><strong>Kelas II</strong></td>
                <td>40–60 meter</td>
                <td>Seri KP. Paus, KP. Barakuda, KP. H.M. Tutul, dan KP. Hiu Macan (10 kapal).</td>
              </tr>
              <tr>
                <td><strong>Kelas III</strong></td>
                <td>28–40 meter</td>
                <td>Seri KP. HIU 01 s.d. KP. HIU 17 (17 kapal).</td>
              </tr>
              <tr>
                <td><strong>Kelas IV</strong></td>
                <td>18–28 meter</td>
                <td>KP. AKAR BAHAR 01 (1 kapal).</td>
              </tr>
              <tr>
                <td><strong>Kelas V</strong></td>
                <td>&lt; 18 meter</td>
                <td>Speedboat pengawas (ditambahkan dinamis melalui Data Acuan).</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 3.</span> Klasifikasi Lima Kelas Kapal Pengawas pada Peta Taktis</div>
        </div>

        <p>Arahkan kursor pada siluet kapal untuk melihat ringkasan kelas dan WPP; klik siluet untuk membuka kartu detail beserta pintasan ke Profil Kapal. Gunakan tombol filter status dan kelas di atas peta untuk menyaring tampilan.</p>

        <div class="figure-block" data-figure-title="Peta Taktis 34 Kapal Pengawas dan Daftar WPPNRI Teratas">
          <img class="shot" src="screenshots/08_overview_map_fleet.png" alt="Peta Taktis 34 Kapal Pengawas">
          <div class="fig-cap"><span class="fig-code">Gambar 9.</span> Peta Taktis 34 Kapal Pengawas dan Daftar WPPNRI Teratas</div>
        </div>

        <p>Aktifkan tombol <strong>Pangkalan PSDKP (20)</strong> di pojok peta untuk menampilkan lapisan 20 UPT Pangkalan PSDKP (Permen KP Nomor 19 Tahun 2026). Mengklik penanda pangkalan menampilkan wilayah kerja laut, daftar Satwas, dan armada yang berpangkalan di lokasi tersebut.</p>

        <div class="figure-block" data-figure-title="Lapisan 20 UPT Pangkalan PSDKP dan Kartu Detail Pangkalan">
          <img class="shot" src="screenshots/09_overview_map_pangkalan.png" alt="Lapisan 20 UPT Pangkalan PSDKP">
          <div class="fig-cap"><span class="fig-code">Gambar 10.</span> Lapisan 20 UPT Pangkalan PSDKP dan Kartu Detail Pangkalan</div>
        </div>

        <h3 id="sec-3-4" data-toc-code="3.4" data-toc-title="Analitik Anggaran vs Postur Awak dan Monitoring Lintas Unit">Analitik Anggaran vs Postur Awak dan Monitoring Lintas Unit</h3>
        <p>Bagian bawah Ikhtisar menyandingkan grafik serapan anggaran SP2D vs Akrual (SIKAP) dengan postur awak kapal menurut empat kategori baku (Nakhoda), diikuti tabel Monitoring Lintas Unit Kerja. Bila salah satu aplikasi unit belum terhubung, statusnya ditampilkan jujur sebagai Menunggu Integrasi atau Terputus.</p>

        <div class="figure-block" data-figure-title="Analitik Anggaran, Postur Awak Kapal, dan Tabel Monitoring Lintas Unit">
          <img class="shot" src="screenshots/10_overview_analytics_grid.png" alt="Analitik 65/35 dan Tabel Lintas Unit">
          <div class="fig-cap"><span class="fig-code">Gambar 11.</span> Analitik Anggaran, Postur Awak Kapal, dan Tabel Monitoring Lintas Unit</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 04
    // =========================================================================
    {
      id: 'rincian-data',
      num: '04',
      tocTitle: 'Penelusuran Rincian Data Pimpinan (8 Domain)',
      heading: 'Penelusuran Rincian Data Pimpinan (8 Domain)',
      pageBreakBefore: true,
      body: `
        <p>Menu <strong>Rincian</strong> khusus tersedia bagi Super Administrator, Direktur, dan Kepala Divisi. Halaman ini dapat dibuka langsung dari bilah tab maupun melalui klik (drill-down) pada kartu KPI, daftar AKN, WPP teratas, atau baris unit kerja di Ikhtisar.</p>

        <div class="table-block" data-table-title="Ringkasan Delapan Domain Strategis pada Halaman Rincian Data">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:20%">Tab Domain</th>
                <th style="width:18%">Sumber Unit</th>
                <th style="width:62%">Isi Analitik dan Tabel Rincian Utama</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Anggaran</strong></td>
                <td>SIKAP (TU)</td>
                <td>Rincian Output (RO), ketersediaan dana, rekap bulanan SP2D vs Akrual, riwayat laporan mingguan, dan catatan revisi pagu DIPA.</td>
              </tr>
              <tr>
                <td><strong>2. Pengadaan</strong></td>
                <td>SIKAP (TU)</td>
                <td>Daftar paket pengadaan aktif, PPK/PIC, pemantauan target BAST, deviasi progres fisik vs keuangan, serta riwayat progres per paket.</td>
              </tr>
              <tr>
                <td><strong>3. Aset BMN</strong></td>
                <td>SIKAP (TU)</td>
                <td>Inventaris kondisi BMN (Baik, Rusak Ringan, Rusak Berat), jatuh tempo STNK kendaraan dinas, dan progres berkas penghapusan BMN.</td>
              </tr>
              <tr>
                <td><strong>4. Awak Kapal</strong></td>
                <td>Nakhoda &amp; SIKAP</td>
                <td>Tren komposisi AKN 4 kategori, sertifikat STCW-F kedaluwarsa/segera habis, akhir kontrak, serta disparitas data SIKAP–Nakhoda.</td>
              </tr>
              <tr>
                <td><strong>5. Armada</strong></td>
                <td>Pusat, Nakhoda, SIKAP</td>
                <td>Daftar 34 kapal menurut kelas dan kesiapan, hari layar, status galangan, serta tautan langsung menuju Profil Kapal.</td>
              </tr>
              <tr>
                <td><strong>6. Operasi</strong></td>
                <td>Aplikasi Operasi</td>
                <td>Peta sebaran penindakan kapal ikan (KII dan KIA), penertiban rumpon/ponton, jadwal operasi, dan indikator kualitas data.</td>
              </tr>
              <tr>
                <td><strong>7. Kegiatan</strong></td>
                <td>Pusat (Radar POA)</td>
                <td>Daftar agenda strategis Direktorat sesuai periode berjalan beserta jumlah lampiran risalah yang terunggah.</td>
              </tr>
              <tr>
                <td><strong>8. Kepatuhan Lapor</strong></td>
                <td>Seluruh Unit</td>
                <td>Matriks kepatuhan pengiriman laporan mingguan tujuh unit kerja selama 8 minggu terakhir.</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 4.</span> Ringkasan Delapan Domain Strategis pada Halaman Rincian Data</div>
        </div>

        <h3 id="sec-4-1" data-toc-code="4.1" data-toc-title="Domain Anggaran, Pengadaan, dan Modal Detail Baris">Domain Anggaran, Pengadaan, dan Modal Detail Baris</h3>
        <p>Setiap domain memuat strip indikator, daftar Temuan Kunci otomatis, grafik analitik, dan tabel berpaginasi 25 baris yang dilengkapi pencarian, sortir kolom, serta tombol <strong>Unduh Excel (CSV)</strong>.</p>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Anggaran">
          <img class="shot" src="screenshots/12_rincian_anggaran.png" alt="Rincian Domain Anggaran">
          <div class="fig-cap"><span class="fig-code">Gambar 12.</span> Halaman Rincian Domain Anggaran</div>
        </div>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Pengadaan">
          <img class="shot" src="screenshots/13_rincian_pengadaan.png" alt="Rincian Domain Pengadaan">
          <div class="fig-cap"><span class="fig-code">Gambar 13.</span> Halaman Rincian Domain Pengadaan</div>
        </div>

        <p>Klik baris mana pun pada tabel rincian untuk membuka modal detail riwayat progres dan informasi lengkap baris tersebut beserta pintasan cetak langsung.</p>

        <div class="figure-block" data-figure-title="Modal Detail Baris Paket Pengadaan dan Riwayat Progres">
          <img class="shot" src="screenshots/16_modal_detail_baris.png" alt="Modal Detail Baris Paket Pengadaan">
          <div class="fig-cap"><span class="fig-code">Gambar 14.</span> Modal Detail Baris Paket Pengadaan dan Riwayat Progres</div>
        </div>

        <h3 id="sec-4-2" data-toc-code="4.2" data-toc-title="Domain Operasi dan Kepatuhan Lapor">Domain Operasi dan Kepatuhan Lapor</h3>
        <p>Domain <strong>Operasi</strong> menampilkan peta interaktif titik pemeriksaan KII, KIA, dan objek rumpon/ponton lengkap dengan lapisan 20 pangkalan PSDKP.</p>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Operasi (Peta Penindakan KII, KIA, dan Rumpon)">
          <img class="shot" src="screenshots/14_rincian_operasi.png" alt="Rincian Domain Operasi">
          <div class="fig-cap"><span class="fig-code">Gambar 15.</span> Halaman Rincian Domain Operasi (Peta Penindakan KII, KIA, dan Rumpon)</div>
        </div>

        <p>Sementara itu, domain <strong>Kepatuhan Lapor</strong> menyajikan matriks kedisiplinan pelaporan mingguan tujuh unit kerja dalam delapan minggu terakhir.</p>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Kepatuhan Lapor Lintas Unit">
          <img class="shot" src="screenshots/15_rincian_kepatuhan.png" alt="Rincian Domain Kepatuhan Lapor">
          <div class="fig-cap"><span class="fig-code">Gambar 16.</span> Halaman Rincian Domain Kepatuhan Lapor Lintas Unit</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 05
    // =========================================================================
    {
      id: 'kapal-terbaik-profil',
      num: '05',
      tocTitle: 'Kapal Terbaik dan Profil Kapal Pengawas',
      heading: 'Kapal Terbaik dan Profil Kapal Pengawas',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-5-1" data-toc-code="5.1" data-toc-title="Podium 3 Besar dan Peringkat 34 Kapal">Podium 3 Besar dan Peringkat 34 Kapal</h3>
        <p>Menu <strong>Kapal Terbaik</strong> menampilkan evaluasi kinerja triwulanan 34 kapal pengawas berdasarkan hari layar, capaian pemeriksaan, dan kesiapan armada. Pilih Triwulan (TW I–IV) dan Tahun pada kanan atas untuk membandingkan kinerja antarperiode.</p>

        <div class="note-box">
          <p><strong>Kelayakan Podium.</strong> Kapal yang sedang menjalani pemeliharaan galangan tidak masuk Podium 3 Besar agar penghargaan hanya diberikan kepada kapal yang berstatus Operasional di Laut atau Siap di Pangkalan. Kapal galangan tetap tercatat di tabel peringkat lengkap.</p>
        </div>

        <div class="figure-block" data-figure-title="Halaman Kapal Terbaik: Podium 3 Besar dan Tabel Peringkat 34 Kapal">
          <img class="shot" src="screenshots/17_kapal_terbaik.png" alt="Halaman Kapal Terbaik">
          <div class="fig-cap"><span class="fig-code">Gambar 17.</span> Halaman Kapal Terbaik: Podium 3 Besar dan Tabel Peringkat 34 Kapal</div>
        </div>

        <h3 id="sec-5-2" data-toc-code="5.2" data-toc-title="Profil Kapal: Spesifikasi, Overhaul Mesin, Awak, dan BMN">Profil Kapal: Spesifikasi, Overhaul Mesin, Awak, dan BMN</h3>
        <p>Mengklik nama kapal dari Peta Taktis, Kapal Terbaik, atau Rincian Armada akan membuka <strong>Profil Kapal</strong>. Layar ini menyatukan status operasional, spesifikasi dimensi dan kapasitas BBM, status jam kerja serta overhaul permesinan, daftar awak aktif (Nakhoda), dan aset BMN melekat (SIKAP).</p>

        <div class="figure-block" data-figure-title="Halaman Profil Kapal KP. ORCA 01">
          <img class="shot" src="screenshots/18_profil_kapal.png" alt="Halaman Profil Kapal KP. ORCA 01">
          <div class="fig-cap"><span class="fig-code">Gambar 18.</span> Halaman Profil Kapal KP. ORCA 01</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 06
    // =========================================================================
    {
      id: 'kegiatan-direktorat',
      num: '06',
      tocTitle: 'Modul Eksklusif Kegiatan Direktorat',
      heading: 'Modul Eksklusif Kegiatan Direktorat',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-6-1" data-toc-code="6.1" data-toc-title="Daftar Kegiatan, Pencarian, dan Filter Status">Daftar Kegiatan, Pencarian, dan Filter Status</h3>
        <p>Agenda pimpinan lintas unit kerja dicatat melalui menu <strong>Kegiatan</strong> (khusus Super Administrator, Direktur, dan Kepala Divisi). Bagian atas menampilkan ringkasan jumlah kegiatan periode berjalan dan akumulasi tahunan, diikuti kotak pencarian serta tab filter status (Semua, Aktif, Direvisi, Dibatalkan).</p>

        <div class="figure-block" data-figure-title="Halaman Daftar Kegiatan Direktorat">
          <img class="shot" src="screenshots/19_kegiatan_list.png" alt="Halaman Daftar Kegiatan Direktorat">
          <div class="fig-cap"><span class="fig-code">Gambar 19.</span> Halaman Daftar Kegiatan Direktorat</div>
        </div>

        <h3 id="sec-6-2" data-toc-code="6.2" data-toc-title="Mencatat, Merevisi, dan Membatalkan Kegiatan">Mencatat, Merevisi, dan Membatalkan Kegiatan</h3>
        <ol class="step-list">
          <li>Klik tombol <strong>Catat Kegiatan</strong> di kanan atas tabel untuk membuka dialog formulir.</li>
          <li>Isi <strong>Judul Kegiatan</strong>, lalu pilih <strong>Tanggal</strong> langsung dari kalender pop-up (kolom tanggal dikunci dari ketik manual).</li>
          <li>Tuliskan ringkasan notula pada <strong>Deskripsi</strong> serta daftar unit/pejabat pada <strong>Pihak yang Hadir</strong>.</li>
          <li>Unggah foto atau PDF risalah melalui <strong>Pilih Berkas</strong> (atau centang opsi tanpa lampiran), lalu klik <strong>Simpan Kegiatan</strong>.</li>
        </ol>

        <div class="figure-block" data-figure-title="Dialog Catat Kegiatan Direktorat">
          <img class="shot" src="screenshots/20_kegiatan_form_modal.png" alt="Dialog Catat Kegiatan Direktorat">
          <div class="fig-cap"><span class="fig-code">Gambar 20.</span> Dialog Catat Kegiatan Direktorat</div>
        </div>

        <div class="note-box is-warn">
          <p><strong>Jejak Audit Permanen.</strong> Saat entri aktif direvisi, catatan lama berubah menjadi Direvisi dan seluruh berkas lampiran disalin otomatis ke catatan baru. Jika dibatalkan, alasan pembatalan wajib diisi dan nama pejabat pelaksana terekam permanen.</p>
        </div>
      `
    },

    // =========================================================================
    // BAB 07
    // =========================================================================
    {
      id: 'riwayat-notifikasi',
      num: '07',
      tocTitle: 'Riwayat Laporan Masuk dan Pusat Notifikasi',
      heading: 'Riwayat Laporan Masuk dan Pusat Notifikasi',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-7-1" data-toc-code="7.1" data-toc-title="Riwayat Laporan Masuk Lintas Unit">Riwayat Laporan Masuk Lintas Unit</h3>
        <p>Menu <strong>Riwayat</strong> menghimpun kronologi laporan masuk dari Kegiatan Direktorat, SIKAP, Nakhoda, dan Operasi pada periode terpilih. Strip atas merangkum total kiriman, baris aktif, baris direvisi, dan baris dibatalkan. Klik baris mana pun untuk membaca rinciannya.</p>

        <div class="figure-block" data-figure-title="Halaman Riwayat Laporan Masuk Lintas Unit Kerja">
          <img class="shot" src="screenshots/21_riwayat.png" alt="Halaman Riwayat Laporan Masuk">
          <div class="fig-cap"><span class="fig-code">Gambar 21.</span> Halaman Riwayat Laporan Masuk Lintas Unit Kerja</div>
        </div>

        <h3 id="sec-7-2" data-toc-code="7.2" data-toc-title="Pusat Notifikasi Pengguna">Pusat Notifikasi Pengguna</h3>
        <p>Ikon lonceng di bilah atas menampilkan jumlah pemberitahuan belum dibaca (permohonan aktivasi akun baru, pembatalan agenda, atau status sinkronisasi data mart). Klik ikon tersebut untuk membuka daftar <strong>Notifikasi</strong> dan gunakan tombol <strong>Tandai Semua Dibaca</strong> bila sudah ditindaklanjuti.</p>

        <div class="figure-block" data-figure-title="Halaman Pusat Notifikasi Pengguna">
          <img class="shot" src="screenshots/21b_notifikasi.png" alt="Halaman Notifikasi Radar POA">
          <div class="fig-cap"><span class="fig-code">Gambar 22.</span> Halaman Pusat Notifikasi Pengguna</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 08
    // =========================================================================
    {
      id: 'cetak-naskah-dinas',
      num: '08',
      tocTitle: 'Sistem Cetak Naskah Dinas Resmi (Permen KP 13/2025)',
      heading: 'Sistem Cetak Naskah Dinas Resmi (Permen KP 13/2025)',
      pageBreakBefore: true,
      body: `
        <p>Seluruh tujuh titik cetak di Radar POA (Ikhtisar, Rincian 8 domain, Kapal Terbaik, Profil Kapal, Kegiatan Direktorat, Riwayat, dan modal detail baris) menghasilkan <strong>Naskah Dinas resmi</strong> berhuruf Arial 12 pt, margin arsip Ditjen PSDKP (18 mm atas; 20 mm kanan, bawah, dan kiri), serta seragam dengan aturan persuratan pada SIKAP/PATRA.</p>

        <h3 id="sec-8-1" data-toc-code="8.1" data-toc-title="Struktur Wajib Dua Lapis (Halaman 1 Pengantar dan Lampiran)">Struktur Wajib Dua Lapis (Halaman 1 Pengantar dan Lampiran)</h3>
        <ol class="step-list">
          <li><strong>Halaman 1 (Pengantar Bersih + TTD):</strong> Hanya berisi kop resmi, kepala naskah, dua paragraf pengantar yang menyampaikan laporan terlampir, blok tanda tangan pejabat (44%/56%), dan tembusan opsional. Tidak diisi tabel angka maupun grafik.</li>
          <li><strong>Halaman 2 dst. (Lampiran I + TTD):</strong> Memuat isi laporan sebenarnya—ringkasan capaian, catatan pelaksanaan, grafik visual, serta tabel rincian—diawali header kanan atas (Lampiran I, Nomor, Tanggal) dan ditutup blok tanda tangan lagi.</li>
          <li><strong>Lampiran II+ (Lanskap Otomatis + TTD):</strong> Tabel rincian lebar (7 kolom atau lebih / lebih dari 15 baris) otomatis dipisahkan ke halaman lanskap A4/F4 dengan header tabel berulang, baris JUMLAH, dan blok tanda tangan penutup.</li>
        </ol>

        <h3 id="sec-8-2" data-toc-code="8.2" data-toc-title="Pilihan Bentuk Naskah dan Aturan Kop SIKAP">Pilihan Bentuk Naskah dan Aturan Kop SIKAP</h3>
        <p>Klik tombol <strong>Cetak Laporan</strong> untuk membuka dialog pracetak. Bidang pokok tampil langsung di muka, sedangkan Nomor Naskah, Ukuran Kertas A4/F4, Delegasi a.n./u.b., Mode TTE SRIKANDI, Kop Surat, dan Tembusan tersusun rapi di dalam <strong>Pengaturan Lanjutan</strong>.</p>

        <div class="table-block" data-table-title="Perbedaan Empat Bentuk Naskah Dinas dan Aturan Kop">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:27%">Bentuk Naskah</th>
                <th style="width:35%">Aturan Kop &amp; Logo (Selaras SIKAP)</th>
                <th style="width:38%">Susunan Lampiran</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Nota Dinas</strong> (Internal)</td>
                <td>Kop teks hitam rata tengah tanpa logo KKP dan tanpa alamat; kepala Yth., Dari, Lampiran, Hal, Tanggal.</td>
                <td>Lampiran I: Ringkasan, Catatan, Grafik, &amp; Tabel + TTD (+ Lampiran II+ lanskap bila lebar).</td>
              </tr>
              <tr>
                <td><strong>Surat Dinas</strong> (Eksternal)</td>
                <td>Kop resmi berlogo KKP 36 mm, teks biru #0000FF, alamat 10 pt; kepala Nomor/Tanggal kanan, Sifat, Lampiran, Hal, Yth./di Tempat.</td>
                <td>Lampiran I: Ringkasan, Catatan, Grafik, &amp; Tabel + TTD (+ Lampiran II+ lanskap bila lebar).</td>
              </tr>
              <tr>
                <td><strong>Nota Dinas + Format A–D</strong></td>
                <td>Kop internal hitam tanpa logo dan tanpa alamat (identik Nota Dinas).</td>
                <td>Lampiran I berformat A. Pendahuluan, B. Materi Laporan, C. Simpulan, D. Penutup + TTD.</td>
              </tr>
              <tr>
                <td><strong>Surat Dinas + Format A–D</strong></td>
                <td>Kop resmi berlogo KKP 36 mm dan alamat lengkap (identik Surat Dinas).</td>
                <td>Lampiran I berformat A. Pendahuluan s.d. D. Penutup + TTD (+ Lampiran II+ bila lebar).</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 5.</span> Perbedaan Empat Bentuk Naskah Dinas dan Aturan Kop</div>
        </div>

        <div class="figure-block" data-figure-title="Dialog Pengaturan Cetak Laporan dengan Cakupan Per Divisi">
          <img class="shot" src="screenshots/22_cetak_modal.png" alt="Dialog Pengaturan Cetak Laporan">
          <div class="fig-cap"><span class="fig-code">Gambar 23.</span> Dialog Pengaturan Cetak Laporan dengan Cakupan Per Divisi</div>
        </div>

        <h3 id="sec-8-3" data-toc-code="8.3" data-toc-title="Perbandingan Hasil Cetak Nota Dinas, Surat Dinas, dan Lampiran">Perbandingan Hasil Cetak Nota Dinas, Surat Dinas, dan Lampiran</h3>
        <p>Gambar 24 membandingkan hasil cetak aktual Halaman 1 antara Nota Dinas Internal (tanpa logo) dan Surat Dinas Resmi (berlogo KKP 36 mm), sedangkan Gambar 25 memperlihatkan Halaman 2 Lampiran tempat isi laporan disajikan beserta tanda tangan penutup.</p>

        <div class="figure-block" data-figure-title="Perbandingan Hasil Cetak Halaman 1: Nota Dinas Internal vs Surat Dinas Berlogo KKP">
          <div class="fig-pair">
            <img class="shot" src="screenshots/23a_cetak_nota_dinas.png" alt="Hasil Cetak Halaman 1 Nota Dinas">
            <img class="shot" src="screenshots/23b_cetak_surat_dinas.png" alt="Hasil Cetak Halaman 1 Surat Dinas Berlogo KKP">
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 24.</span> Perbandingan Halaman 1 (Kiri: Nota Dinas Tanpa Logo; Kanan: Surat Dinas Berlogo KKP 36 mm)</div>
        </div>

        <div class="figure-block" data-figure-title="Contoh Halaman 2 Lampiran Laporan dengan Header Kanan Atas dan Blok TTD">
          <img class="shot is-portrait" src="screenshots/23c_cetak_lampiran.png" alt="Hasil Cetak Halaman 2 Lampiran Laporan">
          <div class="fig-cap"><span class="fig-code">Gambar 25.</span> Contoh Halaman 2 Lampiran Laporan dengan Header Kanan Atas dan Blok TTD</div>
        </div>

        <div class="note-box">
          <p><strong>Simpan PDF Bersih &amp; TTE SRIKANDI.</strong> Pada jendela cetak browser, pilih Save as PDF dan nonaktifkan opsi <strong>Headers and footers</strong> agar URL/tanggal browser tidak tercetak di tepi kertas. Untuk penandatanganan elektronik SRIKANDI, aktifkan mode <strong>Penanda TTE SRIKANDI</strong> di Pengaturan Lanjutan.</p>
        </div>
      `
    },

    // =========================================================================
    // BAB 09
    // =========================================================================
    {
      id: 'data-acuan',
      num: '09',
      tocTitle: 'Pengelolaan Data Acuan (Armada, Kawasan, dan WPPNRI)',
      heading: 'Pengelolaan Data Acuan (Armada, Kawasan, dan WPPNRI)',
      pageBreakBefore: true,
      body: `
        <p>Menu <strong>Data Acuan</strong> (khusus Super Administrator dan Direktur) menjadi referensi terpusat lintas unit kerja. Perubahan pada Data Acuan berlaku langsung pada pemetaan armada, peringkat Kapal Terbaik, dan halaman Profil Kapal.</p>

        <div class="table-block" data-table-title="Tiga Tab Referensi pada Menu Data Acuan">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:24%">Tab Referensi</th>
                <th style="width:76%">Fungsi dan Pengelolaan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Kapal</strong></td>
                <td>Mengelola daftar seluruh kapal pengawas (Kelas I–V), pangkalan asal, dan status aktif. Gunakan <strong>Tambah Kapal</strong> untuk input satuan atau <strong>Impor Profil Armada (.xlsx)</strong> untuk memperbarui dimensi, kapasitas BBM, dan data mesin secara massal dari berkas Excel resmi.</td>
              </tr>
              <tr>
                <td><strong>2. Kawasan Konservasi</strong></td>
                <td>Mengelola daftar kawasan konservasi perairan (kode, nama, provinsi, dan koordinat lintang/bujur).</td>
              </tr>
              <tr>
                <td><strong>3. WPP</strong></td>
                <td>Menyimpan 11 Wilayah Pengelolaan Perikanan (WPP 571 s.d. 718). Super Administrator dapat menekan <strong>Perbarui Daftar WPP</strong> untuk menyelaraskan acuan resmi.</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 6.</span> Tiga Tab Referensi pada Menu Data Acuan</div>
        </div>

        <div class="figure-block" data-figure-title="Halaman Data Acuan Tab Kapal Pengawas dan Tombol Impor Excel">
          <img class="shot" src="screenshots/24_master_data.png" alt="Halaman Data Acuan Kapal">
          <div class="fig-cap"><span class="fig-code">Gambar 26.</span> Halaman Data Acuan Tab Kapal Pengawas dan Tombol Impor Excel</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 10
    // =========================================================================
    {
      id: 'pengaturan-akses',
      num: '10',
      tocTitle: 'Pengaturan dan Akses (Akun, Sumber Unit, dan Looker Mart)',
      heading: 'Pengaturan dan Akses (Akun, Sumber Unit, dan Looker Mart)',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-10-1" data-toc-code="10.1" data-toc-title="Persetujuan Registrasi, Manajemen Pengguna, dan Jejak Audit">Persetujuan Registrasi, Manajemen Pengguna, dan Jejak Audit</h3>
        <p>Permohonan akun baru memunculkan notifikasi di bagian atas Ikhtisar serta masuk ke tab <strong>Persetujuan Registrasi</strong>. Pada tab <strong>Pengguna</strong> (khusus Super Administrator), admin dapat mengubah peran, memindahkan unit kerja, menonaktifkan akun (langsung menghentikan sesi aktif), atau menyetel ulang kata sandi. Seluruh aktivitas administratif terekam kronologis pada tab <strong>Jejak Audit</strong>.</p>

        <div class="figure-block" data-figure-title="Halaman Pengaturan dan Akses — Tab Manajemen Pengguna">
          <img class="shot" src="screenshots/25_admin_users.png" alt="Pengaturan dan Akses Manajemen Pengguna">
          <div class="fig-cap"><span class="fig-code">Gambar 27.</span> Halaman Pengaturan dan Akses — Tab Manajemen Pengguna</div>
        </div>

        <h3 id="sec-10-2" data-toc-code="10.2" data-toc-title="Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache">Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache</h3>
        <p>Pada tab <strong>Sumber Data Unit</strong>, Super Administrator cukup menempelkan alamat (URL) Google Sheets masing-masing aplikasi unit (SIKAP, Nakhoda, Operasi, Sistik, Siaga, atau Looker Mart) lalu menekan <strong>Simpan Konfigurasi</strong>.</p>

        <ol class="step-list">
          <li><strong>Looker Studio Mart:</strong> Klik <strong>Sinkronkan Data Mart</strong> untuk memperbarui tabel datar bersih (bebas baris direvisi/dibatalkan), atau aktifkan jadwal otomatis harian pukul 06.00 WIB.</li>
          <li><strong>Pre-Warmer Cache:</strong> Aktifkan jadwal otomatis setiap 15 menit (atau klik <strong>Hangatkan Cache</strong>) agar waktu muat dasbor pimpinan tetap instan.</li>
        </ol>

        <div class="figure-block" data-figure-title="Tab Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache">
          <img class="shot" src="screenshots/26_admin_sumber_looker.png" alt="Tab Sumber Data Unit dan Looker Studio">
          <div class="fig-cap"><span class="fig-code">Gambar 28.</span> Tab Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 11
    // =========================================================================
    {
      id: 'kendala-kontak',
      num: '11',
      tocTitle: 'Penanganan Kendala Umum dan Kontak Pengelola',
      heading: 'Penanganan Kendala Umum dan Kontak Pengelola',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-11-1" data-toc-code="11.1" data-toc-title="Daftar Solusi Cepat Masalah Harian">Daftar Solusi Cepat Masalah Harian</h3>
        <p>Sebelum menghubungi administrator, periksa daftar kendala umum berikut karena sebagian besar dapat langsung diselesaikan secara mandiri.</p>

        <div class="table-block" data-table-title="Daftar Kendala Umum dan Langkah Penyelesaian Cepat">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:27%">Kendala di Layar</th>
                <th style="width:31%">Penyebab Umum</th>
                <th style="width:42%">Langkah Penyelesaian</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Kolom tanggal tidak bisa diketik manual</strong></td>
                <td>Seluruh kolom tanggal memang dikunci agar format tanggal seragam dan bebas salah ketik.</td>
                <td>Klik kotak tanggal atau ikon kalender di sisi kanan kolom, lalu pilih tanggal dari kalender pop-up.</td>
              </tr>
              <tr>
                <td><strong>Tab Rincian, Kegiatan, atau Pengaturan tidak terlihat</strong></td>
                <td>Akun masih berstatus Staf atau belum dialihkan ke peran pimpinan/admin.</td>
                <td>Hubungi Super Administrator untuk memeriksa peran akun pada menu Pengaturan &amp; Akses.</td>
              </tr>
              <tr>
                <td><strong>Angka Ikhtisar belum berubah setelah update SIKAP/Nakhoda</strong></td>
                <td>Dasbor masih menampilkan salinan cache 15 menit terakhir agar pemuatan tetap cepat.</td>
                <td>Klik status <strong>Data Terbaru</strong> di pojok kanan atas, lalu tekan <strong>Perbarui Data Sekarang</strong>.</td>
              </tr>
              <tr>
                <td><strong>Salah satu aplikasi unit berstatus Terputus</strong></td>
                <td>URL Google Sheets unit belum diatur atau belum diberi akses baca pada berkas tersebut.</td>
                <td>Minta Super Administrator memeriksa tautan dan izin baca pada Pengaturan &amp; Akses → Sumber Data Unit.</td>
              </tr>
              <tr>
                <td><strong>Tercetak URL atau tanggal browser di tepi hasil PDF</strong></td>
                <td>Opsi Headers and footers pada dialog cetak Chrome/Edge masih aktif.</td>
                <td>Buka More settings pada dialog cetak browser, lalu hilangkan centang <strong>Headers and footers</strong>.</td>
              </tr>
              <tr>
                <td><strong>Logo KKP tidak muncul pada Nota Dinas</strong></td>
                <td>Sesuai Permen KP 13/2025 dan aturan SIKAP, Nota Dinas internal memakai kop hitam tanpa logo.</td>
                <td>Pilih bentuk naskah <strong>Surat Dinas</strong> bila memerlukan naskah berlogo KKP 36 mm lengkap dengan alamat.</td>
              </tr>
              <tr>
                <td><strong>Akun terkunci sementara saat masuk</strong></td>
                <td>Terjadi 5 kali kesalahan kata sandi berturut-turut.</td>
                <td>Tunggu 15 menit lalu coba kembali, atau hubungi Super Administrator untuk setel ulang kata sandi.</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 7.</span> Daftar Kendala Umum dan Langkah Penyelesaian Cepat</div>
        </div>

        <h3 id="sec-11-2" data-toc-code="11.2" data-toc-title="Dukungan Teknis dan Catatan Versi Dokumen">Dukungan Teknis dan Catatan Versi Dokumen</h3>
        <p>Apabila memerlukan bantuan teknis di luar daftar di atas, penambahan tautan sumber data unit baru, atau penyetelan ulang akun, hubungi pengelola sistem melalui saluran resmi berikut:</p>

        <div class="contact-card">
          <div class="cc-row"><span class="cc-k">Unit Pengelola</span><span class="cc-v">Direktorat Pengendalian Operasi Armada (Dit. POA)</span></div>
          <div class="cc-row"><span class="cc-k">Instansi</span><span class="cc-v">Direktorat Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan (Ditjen PSDKP), Kementerian Kelautan dan Perikanan RI</span></div>
          <div class="cc-row"><span class="cc-k">Alamat Kantor</span><span class="cc-v">Gedung Mina Bahari IV Lantai 11, Jl. Medan Merdeka Timur No. 16, Jakarta Pusat 10110</span></div>
          <div class="cc-row"><span class="cc-k">Telepon &amp; Surel</span><span class="cc-v">(021) 3519070 (Lacak) · ditjenpsdkp@kkp.go.id · www.kkp.go.id</span></div>
          <div class="cc-row"><span class="cc-k">Edisi Panduan</span><span class="cc-v">Versi 1.0 · Edisi 2026</span></div>
        </div>

        <div class="table-block" data-table-title="Riwayat Pembaruan Buku Panduan Pengguna Radar POA">
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:14%">Versi</th>
                <th style="width:20%">Tanggal Terbit</th>
                <th style="width:66%">Ringkasan Pembaruan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>v1.0</strong></td>
                <td>Desember 2026</td>
                <td>Terbitan perdana panduan lengkap Radar POA: Ikhtisar, IKU Multi-Tahun, Mode Presentasi, Peta 34 Kapal (Kelas I–V) dan 20 Pangkalan PSDKP, Rincian 8 Domain, Kapal Terbaik dan Profil Kapal, Kegiatan Direktorat, Riwayat, Notifikasi, Cetak Naskah Dinas 2-Lapis selaras SIKAP, Data Acuan, serta Pengaturan dan Akses.</td>
              </tr>
            </tbody>
          </table>
          <div class="tbl-cap"><span class="tbl-code">Tabel 8.</span> Riwayat Pembaruan Buku Panduan Pengguna Radar POA</div>
        </div>
      `
    }
  ]
};
