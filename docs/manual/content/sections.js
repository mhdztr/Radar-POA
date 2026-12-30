/**
 * docs/manual/content/sections.js
 * Naskah lengkap Buku Panduan Pengguna Radar POA (v1.0, 2026) — 11 Bab.
 * Gaya bahasa: bahasa kerja ASN Dit. POA yang lugas, bebas jargon pengembang,
 * dilengkapi 3 diagram vektor SVG tajam (Ekosistem Dit. POA, 5 Kelas Siluet Kapal,
 * dan Anatomi Cetak Naskah Dinas 2-Lapis Permen KP No. 13 Tahun 2025).
 */

const SVG_ECOSYSTEM = `
<div class="diagram-card">
  <svg viewBox="0 0 680 236" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagram aliran data ekosistem Radar POA">
    <defs>
      <marker id="arr-ink" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#6B7280"/>
      </marker>
      <marker id="arr-accent" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#A66B1A"/>
      </marker>
    </defs>

    <!-- Quiet sentence-case column headers -->
    <g font-family="Public Sans, Noto Sans, sans-serif">
      <text x="16" y="18" font-size="8.5" font-weight="500" fill="#6B7280">Sumber data unit (baca-saja)</text>
      <text x="272" y="18" font-size="8.5" font-weight="500" fill="#111827">Pusat agregasi</text>
      <text x="502" y="18" font-size="8.5" font-weight="500" fill="#6B7280">Keluaran pimpinan</text>
      <line x1="16" y1="25" x2="210" y2="25" stroke="#E2E7EE" stroke-width="0.8"/>
      <line x1="272" y1="25" x2="438" y2="25" stroke="#111827" stroke-width="0.9"/>
      <line x1="502" y1="25" x2="664" y2="25" stroke="#E2E7EE" stroke-width="0.8"/>

      <!-- Left column: 5 unit sources (quiet neutral surfaces, zero rainbow left-stripes) -->
      <rect x="16" y="34" width="194" height="30" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="26" y="47" font-size="8.6" font-weight="500" fill="#111827">SIKAP / PATRA (Tata Usaha)</text>
      <text x="26" y="58" font-size="7.3" fill="#6B7280">Pagu, SP2D, akrual, pengadaan, BMN</text>

      <rect x="16" y="70" width="194" height="30" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="26" y="83" font-size="8.6" font-weight="500" fill="#111827">Nakhoda (Pengawakan)</text>
      <text x="26" y="94" font-size="7.3" fill="#6B7280">Postur AKN, sijil 34 kapal, STCW-F</text>

      <rect x="16" y="106" width="194" height="30" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="26" y="119" font-size="8.6" font-weight="500" fill="#111827">Operasi &amp; Pemantauan</text>
      <text x="26" y="130" font-size="7.3" fill="#6B7280">Penindakan KII/KIA, rumpon, jadwal</text>

      <rect x="16" y="142" width="194" height="30" rx="4" fill="#F6F8FA" stroke="#D8DFE8" stroke-width="0.85" stroke-dasharray="3,2"/>
      <text x="26" y="155" font-size="8.6" font-weight="500" fill="#4B5563">Sistik &amp; Siaga (siap integrasi)</text>
      <text x="26" y="166" font-size="7.3" fill="#6B7280">Logistik BBM/amunisi &amp; docking harwat</text>

      <rect x="16" y="178" width="194" height="30" rx="4" fill="#FFFFFF" stroke="#A66B1A" stroke-width="0.9"/>
      <text x="26" y="191" font-size="8.6" font-weight="500" fill="#111827">Kegiatan Pusat &amp; IKU</text>
      <text x="26" y="202" font-size="7.3" fill="#6B7280">Input eksklusif pimpinan &amp; target TW</text>
    </g>

    <!-- Connectors left -> center -->
    <g fill="none" stroke="#9CA3AF" stroke-width="0.95" marker-end="url(#arr-ink)">
      <path d="M 210 49 C 242 49, 240 100, 270 100"/>
      <path d="M 210 85 C 242 85, 242 111, 270 111"/>
      <path d="M 210 121 L 270 121"/>
      <path d="M 210 157 C 242 157, 242 132, 270 132" stroke="#CBD5E1" stroke-dasharray="3,2"/>
      <path d="M 210 193 C 242 193, 240 144, 270 144" stroke="#A66B1A" marker-end="url(#arr-accent)"/>
    </g>

    <!-- Single focal core node -->
    <rect x="272" y="64" width="166" height="114" rx="5" fill="#0D2436"/>
    <line x1="272" y1="64" x2="272" y2="178" stroke="#A66B1A" stroke-width="2.5"/>
    <g font-family="Public Sans, Noto Sans, sans-serif">
      <text x="286" y="87" font-size="7.6" font-weight="500" fill="#D6A95F">Konsolidasi terpadu</text>
      <text x="286" y="105" font-size="13" font-weight="600" fill="#FFFFFF">Radar POA</text>
      <line x1="286" y1="115" x2="424" y2="115" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="0.8"/>
      <text x="286" y="131" font-size="7.6" fill="#CBD5E1">Cache memori 15 menit</text>
      <text x="286" y="145" font-size="7.6" fill="#CBD5E1">Pre-warmer terjadwal</text>
      <text x="286" y="159" font-size="7.6" fill="#CBD5E1">Hak akses 4 peran baku</text>
    </g>

    <!-- Connectors center -> right -->
    <g fill="none" stroke="#9CA3AF" stroke-width="0.95" marker-end="url(#arr-ink)">
      <path d="M 438 94 C 468 94, 468 62, 500 62"/>
      <path d="M 438 121 L 500 121"/>
      <path d="M 438 148 C 468 148, 468 180, 500 180"/>
    </g>

    <!-- Right column: 3 outputs (uniform quiet cards) -->
    <g font-family="Public Sans, Noto Sans, sans-serif">
      <rect x="502" y="38" width="162" height="46" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="513" y="54" font-size="8.6" font-weight="500" fill="#111827">Dasbor, peta &amp; rincian</text>
      <text x="513" y="66" font-size="7.3" fill="#6B7280">Ikhtisar, IKU, mode presentasi,</text>
      <text x="513" y="76" font-size="7.3" fill="#6B7280">dan penelusuran 8 domain</text>

      <rect x="502" y="98" width="162" height="46" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="513" y="114" font-size="8.6" font-weight="500" fill="#111827">Naskah dinas resmi</text>
      <text x="513" y="126" font-size="7.3" fill="#6B7280">Nota Dinas &amp; Surat Dinas KKP</text>
      <text x="513" y="136" font-size="7.3" fill="#6B7280">Permen KP 13/2025 + lampiran</text>

      <rect x="502" y="158" width="162" height="46" rx="4" fill="#FFFFFF" stroke="#D8DFE8" stroke-width="0.85"/>
      <text x="513" y="174" font-size="8.6" font-weight="500" fill="#111827">Looker Studio Mart</text>
      <text x="513" y="186" font-size="7.3" fill="#6B7280">Tabel datar bersih harian</text>
      <text x="513" y="196" font-size="7.3" fill="#6B7280">(bebas baris direvisi/batal)</text>
    </g>

    <text x="16" y="226" font-family="Public Sans, Noto Sans, sans-serif" font-size="7.3" fill="#6B7280">Input operasional harian tetap dicatat pada aplikasi unit; Radar POA hanya menginput Kegiatan Direktorat dan target/realisasi IKU.</text>
  </svg>
</div>`;

const SVG_SHIP_CLASSES = `
<div class="diagram-card">
  <svg viewBox="0 0 680 166" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Legenda siluet resmi 5 kelas kapal pengawas dan status taktis">
    <g font-family="Public Sans, Noto Sans, sans-serif">
      <text x="16" y="17" font-size="8.5" font-weight="500" fill="#4B5563">Klasifikasi siluet kapal pengawas (Kelas I s.d. Kelas V)</text>
      <line x1="16" y1="24" x2="664" y2="24" stroke="#E2E7EE" stroke-width="0.8"/>

      <!-- Kelas I -->
      <rect x="16" y="32" width="123" height="80" rx="4" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.8"/>
      <g transform="translate(38, 43) scale(2.05)">
        <path d="M2.5 16.5 L30 16.5 L34.5 11.2 L23.5 11.2 L21.5 8 L17.3 8 L17.3 3.2 L15.8 3.2 L15.8 8 L13.5 8 L12.5 6.2 L11.8 6.2 L11.8 1.8 L10.4 1.8 L10.4 6.2 L9 6.2 L8 11.2 L2.5 11.2 Z" fill="#0D2436" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" paint-order="stroke fill"/>
        <line x1="5" y1="13" x2="29" y2="13" stroke="#D6A95F" stroke-width="1" stroke-linecap="round"/>
      </g>
      <text x="77.5" y="91" text-anchor="middle" font-size="8.6" font-weight="500" fill="#111827">Kelas I (&gt; 60 m)</text>
      <text x="77.5" y="102" text-anchor="middle" font-size="7.2" fill="#6B7280">KP. ORCA 01&#8211;06 (6)</text>

      <!-- Kelas II -->
      <rect x="147" y="32" width="123" height="80" rx="4" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.8"/>
      <g transform="translate(175, 47) scale(2.1)">
        <path d="M2 13.5 L25 13.5 L28.8 9 L20 9 L18 6.4 L13.2 6.4 L13.2 2.2 L11.6 2.2 L11.6 6.4 L8.2 6.4 L7 9 L2 9 Z" fill="#0D2436" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" paint-order="stroke fill"/>
      </g>
      <text x="208.5" y="91" text-anchor="middle" font-size="8.6" font-weight="500" fill="#111827">Kelas II (40&#8211;60 m)</text>
      <text x="208.5" y="102" text-anchor="middle" font-size="7.2" fill="#6B7280">Paus, Barakuda, Tutul</text>

      <!-- Kelas III -->
      <rect x="278" y="32" width="123" height="80" rx="4" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.8"/>
      <g transform="translate(312, 49) scale(2.05)">
        <path d="M2 12.5 L21.5 12.5 L24.5 8.5 L16 8.5 L13.8 5.2 L9.5 5.2 L9.5 2.5 L8.2 2.5 L8.2 5.5 L6.5 8.5 L2 8.5 Z" fill="#0D2436" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" paint-order="stroke fill"/>
      </g>
      <text x="339.5" y="91" text-anchor="middle" font-size="8.6" font-weight="500" fill="#111827">Kelas III (28&#8211;40 m)</text>
      <text x="339.5" y="102" text-anchor="middle" font-size="7.2" fill="#6B7280">Seri KP. HIU 01&#8211;17 (17)</text>

      <!-- Kelas IV -->
      <rect x="409" y="32" width="123" height="80" rx="4" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.8"/>
      <g transform="translate(448, 52) scale(2.0)">
        <path d="M1.8 11 L17.8 11 L20.8 7.4 L13.5 7.4 L11.5 4.8 L6.2 4.8 L5 7.4 L1.8 7.4 Z" fill="#0D2436" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" paint-order="stroke fill"/>
      </g>
      <text x="470.5" y="91" text-anchor="middle" font-size="8.6" font-weight="500" fill="#111827">Kelas IV (18&#8211;28 m)</text>
      <text x="470.5" y="102" text-anchor="middle" font-size="7.2" fill="#6B7280">KP. AKAR BAHAR 01 (1)</text>

      <!-- Kelas V -->
      <rect x="540" y="32" width="124" height="80" rx="4" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.8"/>
      <g transform="translate(583, 54) scale(1.95)">
        <path d="M1.8 10 L16 10 L18.8 6.8 L11 6.8 L9.2 4.4 L5.2 4.4 L3.5 6.8 L1.8 6.8 Z" fill="#0D2436" stroke="#FFFFFF" stroke-width="1" stroke-linejoin="round" paint-order="stroke fill"/>
      </g>
      <text x="602" y="91" text-anchor="middle" font-size="8.6" font-weight="500" fill="#111827">Kelas V (&lt; 18 m)</text>
      <text x="602" y="102" text-anchor="middle" font-size="7.2" fill="#6B7280">Speedboat pengawas</text>

      <!-- Quiet inline status legend (no heavy boxed pills) -->
      <line x1="16" y1="126" x2="664" y2="126" stroke="#E2E7EE" stroke-width="0.8"/>
      <text x="16" y="145" font-size="8" font-weight="500" fill="#6B7280">Status taktis di peta:</text>

      <circle cx="136" cy="142" r="4" fill="#0B4F6C"/>
      <text x="146" y="145" font-size="8.2" fill="#1F2937">Operasional di laut (patroli)</text>

      <circle cx="316" cy="142" r="4" fill="#15803D"/>
      <text x="326" y="145" font-size="8.2" fill="#1F2937">Siap di pangkalan (siaga)</text>

      <circle cx="486" cy="142" r="4" fill="#B45309"/>
      <text x="496" y="145" font-size="8.2" fill="#1F2937">Pemeliharaan galangan (docking)</text>
    </g>
  </svg>
</div>`;

const SVG_NDPRINT_ANATOMY = `
<div class="diagram-card">
  <svg viewBox="0 0 680 208" width="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Anatomi dua lapis cetak Naskah Dinas Permen KP 13/2025">
    <defs>
      <marker id="arr-p" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
        <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#A66B1A"/>
      </marker>
    </defs>
    <g font-family="Public Sans, Noto Sans, sans-serif">
      <!-- Page 1 Sheet -->
      <rect x="16" y="14" width="188" height="180" rx="4" fill="#FFFFFF" stroke="#D1D9E4" stroke-width="0.9"/>
      <line x1="16" y1="36" x2="204" y2="36" stroke="#E2E7EE" stroke-width="0.8"/>
      <text x="28" y="29" font-size="8" font-weight="600" fill="#111827">Halaman 1 · Surat pengantar</text>

      <rect x="28" y="44" width="164" height="22" rx="2.5" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.7"/>
      <text x="110" y="54" text-anchor="middle" font-size="7" font-weight="500" fill="#111827">Kop surat resmi (aturan SIKAP)</text>
      <text x="110" y="62" text-anchor="middle" font-size="6.2" fill="#6B7280">Nota Dinas tanpa logo · Surat Dinas logo KKP</text>

      <text x="28" y="79" font-size="6.8" font-weight="500" fill="#4B5563">Kepala naskah: Yth. / Dari / Lampiran / Hal</text>
      <line x1="28" y1="84" x2="192" y2="84" stroke="#E2E7EE" stroke-width="0.7"/>

      <rect x="28" y="90" width="164" height="36" rx="2.5" fill="#F6F8FA" stroke="#D1D9E4" stroke-width="0.7"/>
      <text x="36" y="103" font-size="7" font-weight="500" fill="#111827">Hanya 2 paragraf pengantar</text>
      <text x="36" y="113" font-size="6.4" fill="#4B5563">Menyampaikan laporan terlampir.</text>
      <text x="36" y="122" font-size="6.4" fill="#4B5563">Nol tabel, grafik, atau daftar angka.</text>

      <rect x="92" y="134" width="100" height="36" rx="2.5" fill="#FFFFFF" stroke="#A66B1A" stroke-width="0.85"/>
      <text x="142" y="147" text-anchor="middle" font-size="6.8" font-weight="500" fill="#111827">Blok TTD #1 (44%/56%)</text>
      <text x="142" y="156" text-anchor="middle" font-size="6.1" fill="#6B7280">Basah 22 mm / TTE SRIKANDI</text>
      <text x="142" y="165" text-anchor="middle" font-size="6.1" fill="#6B7280">Nama reguler tanpa gelar</text>
      <text x="28" y="184" font-size="6.4" fill="#6B7280">Tembusan (opsional, 12 pt)</text>

      <!-- Arrow 1 -> 2 -->
      <line x1="206" y1="104" x2="238" y2="104" stroke="#A66B1A" stroke-width="1.2" marker-end="url(#arr-p)"/>

      <!-- Page 2 Sheet: Lampiran I -->
      <rect x="242" y="14" width="188" height="180" rx="4" fill="#FFFFFF" stroke="#D1D9E4" stroke-width="0.9"/>
      <line x1="242" y1="36" x2="430" y2="36" stroke="#E2E7EE" stroke-width="0.8"/>
      <text x="254" y="29" font-size="8" font-weight="600" fill="#111827">Halaman 2 · Lampiran I</text>

      <rect x="326" y="44" width="92" height="22" rx="2.5" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.7"/>
      <text x="333" y="54" font-size="6.6" font-weight="500" fill="#111827">Lampiran I Nota/Surat</text>
      <text x="333" y="62" font-size="6.1" fill="#6B7280">Nomor &amp; tanggal (44%/56%)</text>

      <text x="254" y="79" font-size="7.2" font-weight="500" fill="#111827">Isi laporan sebenarnya</text>
      <rect x="254" y="85" width="164" height="54" rx="2.5" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.7"/>
      <text x="262" y="98" font-size="6.6" fill="#374151">• Ringkasan capaian / format A–D</text>
      <text x="262" y="109" font-size="6.6" fill="#374151">• Catatan pelaksanaan &amp; temuan</text>
      <text x="262" y="120" font-size="6.6" fill="#374151">• Snapshot grafik visual</text>
      <text x="262" y="131" font-size="6.6" fill="#374151">• Tabel rincian + baris JUMLAH</text>

      <rect x="326" y="146" width="92" height="36" rx="2.5" fill="#FFFFFF" stroke="#A66B1A" stroke-width="0.85"/>
      <text x="372" y="159" text-anchor="middle" font-size="6.8" font-weight="500" fill="#111827">Blok TTD #2 (wajib)</text>
      <text x="372" y="168" text-anchor="middle" font-size="6.1" fill="#6B7280">Pejabat penandatangan</text>
      <text x="372" y="177" text-anchor="middle" font-size="6.1" fill="#6B7280">identik Halaman 1</text>

      <!-- Arrow 2 -> 3 -->
      <line x1="432" y1="104" x2="464" y2="104" stroke="#A66B1A" stroke-width="1.2" marker-end="url(#arr-p)"/>

      <!-- Page 3 Sheet: Lampiran II+ Landscape -->
      <rect x="468" y="34" width="196" height="142" rx="4" fill="#FFFFFF" stroke="#D1D9E4" stroke-width="0.9"/>
      <line x1="468" y1="56" x2="664" y2="56" stroke="#E2E7EE" stroke-width="0.8"/>
      <text x="480" y="49" font-size="8" font-weight="600" fill="#111827">Lampiran II+ · Lanskap otomatis</text>

      <rect x="568" y="62" width="84" height="20" rx="2.5" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.7"/>
      <text x="574" y="71" font-size="6.4" font-weight="500" fill="#111827">Lampiran II (62%/38%)</text>
      <text x="574" y="79" font-size="6.0" fill="#6B7280">Nomor &amp; tanggal</text>

      <rect x="480" y="88" width="172" height="44" rx="2.5" fill="#F6F8FA" stroke="#E2E7EE" stroke-width="0.7"/>
      <text x="488" y="101" font-size="6.8" font-weight="500" fill="#111827">Tabel lebar (&gt;= 7 kolom / &gt; 15 baris)</text>
      <text x="488" y="112" font-size="6.4" fill="#4B5563">Otomatis A4/F4 lanskap, kolom No.,</text>
      <text x="488" y="122" font-size="6.4" fill="#4B5563">header tabel berulang, dan JUMLAH.</text>

      <rect x="568" y="138" width="84" height="30" rx="2.5" fill="#FFFFFF" stroke="#A66B1A" stroke-width="0.85"/>
      <text x="610" y="150" text-anchor="middle" font-size="6.7" font-weight="500" fill="#111827">Blok TTD lagi</text>
      <text x="610" y="160" text-anchor="middle" font-size="6.0" fill="#6B7280">Ditutup TTD tiap lampiran</text>
    </g>
  </svg>
</div>`;

module.exports = {
  meta: {
    appName: 'RADAR POA',
    appSubtitle: 'Rekapitulasi Data Strategis',
    docTitle: 'Buku Panduan Pengguna',
    version: 'Versi 1.0',
    edition: 'Edisi Desember 2026',
    year: '2026',
    unit: 'Direktorat Pengendalian Operasi Armada',
    eselon1: 'Direktorat Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan',
    ministry: 'Kementerian Kelautan dan Perikanan Republik Indonesia',
    address: 'Gedung Mina Bahari IV Lantai 11, Jl. Medan Merdeka Timur No. 16, Jakarta Pusat 10110',
    contact: 'Telepon (021) 3519070 (Lacak) · ditjenpsdkp@kkp.go.id · www.kkp.go.id'
  },

  roleRouting: [
    {
      role: 'Direktur POA',
      focus: 'Pemantauan eksekutif nasional, evaluasi IKU, persetujuan akun, pencatatan agenda pimpinan, & pencetakan naskah dinas.',
      chapters: 'Bab 01, 03, 04, 05, 06, 08'
    },
    {
      role: 'Kepala Divisi / Ketua Timja',
      focus: 'Penelusuran rincian 8 domain lintas unit, pencatatan Kegiatan Direktorat, pemantauan kepatuhan lapor, & cetak laporan divisi.',
      chapters: 'Bab 02, 03, 04, 06, 07, 08'
    },
    {
      role: 'Staf Unit Kerja',
      focus: 'Pemantauan ikhtisar umum, posisi armada di peta, peringkat Kapal Terbaik, riwayat laporan masuk, & notifikasi.',
      chapters: 'Bab 01, 02, 03, 05, 07, 11'
    },
    {
      role: 'Super Administrator',
      focus: 'Pengelolaan Data Acuan, impor profil armada Excel, persetujuan & reset akun, tautan Google Sheets unit, Looker Mart, & cache.',
      chapters: 'Bab 02, 09, 10, 11'
    }
  ],

  sections: [
    // =========================================================================
    // BAB 01
    // =========================================================================
    {
      id: 'pengenalan',
      num: '01',
      tocTitle: 'Mengenal Radar POA dan Ekosistem Data Dit. POA',
      heading: 'Mengenal Radar POA dan Ekosistem Data Dit. POA',
      roleTag: 'Seluruh Pengguna',
      lead: 'Memahami kedudukan Radar POA sebagai portal rekapitulasi strategis lintas unit kerja serta pembagian kewenangan 4 peran pengguna.',
      pageBreakBefore: false,
      body: `
        <p><strong>Radar POA</strong> (<em>Rekapitulasi Data Strategis POA</em>) adalah portal pemantauan eksekutif tingkat direktorat pada <strong>Direktorat Pengendalian Operasi Armada (Dit. POA)</strong>, Direktorat Jenderal PSDKP, Kementerian Kelautan dan Perikanan RI. Aplikasi ini menyatukan ringkasan kinerja dari seluruh aplikasi unit kerja ke dalam satu layar kendali pimpinan secara terukur dan siap cetak.</p>

        <div class="meridian-note">
          <div class="mn-title">Prinsip Kerja Agregator (Bukan Input Operasional Harian)</div>
          <p>Radar POA <strong>tidak</strong> digunakan untuk mencatat transaksi teknis harian seperti penginputan SP2D, data awak kapal, atau mutasi BMN. Seluruh pencatatan harian tetap berjalan pada masing-masing <strong>Aplikasi Unit</strong> (SIKAP/PATRA, Nakhoda, Sistik, Siaga, dan Operasi). Formulir input di Radar POA dikhususkan bagi <strong>Kegiatan Direktorat</strong> serta pengelolaan <strong>Target &amp; Realisasi IKU</strong>.</p>
        </div>

        <h3 id="sec-1-1" data-toc-code="1.1" data-toc-title="Arsitektur Aliran Data Lintas Aplikasi Unit">Arsitektur Aliran Data Lintas Aplikasi Unit</h3>
        <p>Secara berkala, mesin konsolidasi di sisi peladen membaca berkas Google Sheets milik setiap unit kerja secara <em>baca-saja</em> (tidak mengubah data asal), menyaring baris yang masih berlaku (status <strong>Aktif</strong>), lalu menyimpan ringkasannya pada memori <em>cache</em> selama 15 menit agar dasbor terbuka cepat tanpa membebani Google Sheets.</p>

        <div class="figure-block" data-figure-title="Aliran Data Terpadu dari Aplikasi Unit ke Radar POA, Naskah Dinas, dan Looker Studio">
          ${SVG_ECOSYSTEM}
          <div class="fig-cap"><span class="fig-code">Gambar 1</span> Aliran Data Terpadu dari Aplikasi Unit ke Radar POA, Naskah Dinas, dan Looker Studio</div>
        </div>

        <h3 id="sec-1-2" data-toc-code="1.2" data-toc-title="Matriks Peran dan Kewenangan Akses">Matriks Peran dan Kewenangan Akses</h3>
        <p>Setiap pengguna masuk menggunakan akun resmi yang telah disetujui administrator. Menu dan tombol aksi menyesuaikan secara otomatis dengan empat peran baku pada Tabel 1.</p>

        <div class="table-block" data-table-title="Matriks Hak Akses Empat Peran Pengguna Radar POA">
          <div class="tbl-cap"><span class="tbl-code">Tabel 1</span> Matriks Hak Akses Empat Peran Pengguna Radar POA</div>
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:27%">Fitur / Menu</th>
                <th class="t-ctr" style="width:17%">Staf</th>
                <th class="t-ctr" style="width:18%">Kepala Divisi</th>
                <th class="t-ctr" style="width:18%">Direktur</th>
                <th class="t-ctr" style="width:20%">Super Admin</th>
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
                <td><strong>Kelola Target/Realisasi IKU &amp; Kunci TW</strong></td>
                <td class="t-ctr">Baca Saja</td>
                <td class="t-ctr">Input &amp; Kunci</td>
                <td class="t-ctr">Penuh &amp; Buka Kunci</td>
                <td class="t-ctr">Penuh &amp; Buka Kunci</td>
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
                <td><strong>Data Acuan &amp; Impor Profil Armada (.xlsx)</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Kelola</td>
                <td class="t-ctr">Penuh</td>
              </tr>
              <tr>
                <td><strong>Pengaturan &amp; Akses (Akun, Sumber Unit, Mart)</strong></td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Tersembunyi</td>
                <td class="t-ctr">Persetujuan Akun</td>
                <td class="t-ctr">Seluruh 4 Tab</td>
              </tr>
            </tbody>
          </table>
        </div>
      `
    },

    // =========================================================================
    // BAB 02
    // =========================================================================
    {
      id: 'akses-navigasi',
      num: '02',
      tocTitle: 'Masuk Sistem, Pendaftaran Akun, dan Navigasi Antarmuka',
      heading: 'Masuk Sistem, Pendaftaran Akun, dan Navigasi Antarmuka',
      roleTag: 'Seluruh Pengguna',
      lead: 'Tata cara masuk menggunakan email dinas atau NIP, alur pendaftaran akun baru berverifikasi OTP, serta pengenalan bilah navigasi desktop dan ponsel.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-2-1" data-toc-code="2.1" data-toc-title="Masuk ke Radar POA dan Proteksi Keamanan">Masuk ke Radar POA dan Proteksi Keamanan</h3>
        <p>Saat membuka tautan web Radar POA, layar menampilkan tampilan <strong>belah dua (50/50)</strong> dengan foto personel Ditjen PSDKP di sisi kiri dan formulir autentikasi resmi di sisi kanan. Anda dapat masuk menggunakan <strong>alamat email dinas</strong> (<code>@kkp.go.id</code>) maupun <strong>NIP 18 digit</strong> tanpa spasi.</p>

        <ol class="step-list">
          <li>Ketik alamat email dinas atau NIP Anda pada kolom <strong>Email / NIP</strong>.</li>
          <li>Masukkan <strong>Kata Sandi</strong> lalu tekan tombol <strong>Masuk</strong>.</li>
          <li>Jika lupa kata sandi, hubungi Super Administrator Direktorat melalui catatan bantuan di bawah tombol masuk untuk penyetelan ulang.</li>
        </ol>

        <div class="meridian-note is-warn">
          <div class="mn-title">Penguncian Otomatis 15 Menit</div>
          <p>Untuk melindungi data strategis pimpinan, kesalahan memasukkan kata sandi sebanyak <strong>5 kali berturut-turut</strong> akan mengunci percobaan masuk sementara selama <strong>15 menit</strong> secara otomatis.</p>
        </div>

        <div class="figure-block" data-figure-title="Layar Masuk Radar POA (Tampilan Desktop 50/50)">
          <div class="fig-frame"><img src="screenshots/01_login_desktop.png" alt="Layar Masuk Radar POA"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 2</span> Layar Masuk Radar POA (Tampilan Desktop 50/50)</div>
        </div>

        <h3 id="sec-2-2" data-toc-code="2.2" data-toc-title="Pendaftaran Akun Baru (Verifikasi OTP Email &amp; Persetujuan)">Pendaftaran Akun Baru (Verifikasi OTP Email &amp; Persetujuan)</h3>
        <p>Pegawai yang belum memiliki akun dapat mengklik tautan <strong>Daftar Akun</strong> di bawah formulir masuk. Pendaftaran berlangsung dalam dua tahap pengamanan: verifikasi <strong>kode OTP</strong> yang dikirim ke email dinas, kemudian verifikasi oleh <strong>Direktur</strong> atau <strong>Super Administrator</strong> melalui antrean persetujuan.</p>

        <div class="figure-block" data-figure-title="Formulir Pendaftaran Akun Baru Radar POA">
          <div class="fig-frame"><img src="screenshots/02_register_modal.png" alt="Formulir Pendaftaran Akun Baru"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 3</span> Formulir Pendaftaran Akun Baru Radar POA</div>
        </div>

        <h3 id="sec-2-3" data-toc-code="2.3" data-toc-title="Navigasi Desktop, Filter Periode, Status Unit, dan Ponsel">Navigasi Desktop, Filter Periode, Status Unit, dan Ponsel</h3>
        <p>Pada layar komputer, Radar POA memakai <strong>Header Dua Tingkat</strong> agar ruang kerja peta dan tabel tampil lapang tanpa bilah samping permanen: tingkat atas (biru maritim gelap) memuat lambang PSDKP, status <strong>Sumber Data Unit</strong>, pintasan <strong>Notifikasi</strong>, dan menu profil akun; tingkat kedua memuat bilah tab halaman (<code>Ikhtisar</code>, <code>Rincian</code>, <code>Kegiatan</code>, <code>Kapal Terbaik</code>, <code>Riwayat</code>, serta sekat kanan untuk <code>Data Acuan</code> dan <code>Pengaturan &amp; Akses</code>).</p>

        <p>Mengklik tombol status <strong>Data Terbaru</strong> di pojok kanan atas membuka panel ringkas keterhubungan keenam sumber data unit (<em>Pusat</em>, <em>SIKAP</em>, <em>Nakhoda</em>, <em>Operasi</em>, <em>Sistik</em>, dan <em>Siaga</em>). Klik tombol <strong>Perbarui Data Sekarang</strong> di bagian bawah panel tersebut kapan pun Anda ingin menarik data segar melampaui batas cache 15 menit.</p>

        <div class="figure-block" data-figure-title="Panel Status Koneksi Sumber Data Unit dan Tombol Pembaruan Paksa">
          <div class="fig-frame is-popover"><img src="screenshots/04_sync_popover.png" alt="Panel Status Sumber Data Unit"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 4</span> Panel Status Koneksi Sumber Data Unit dan Tombol Pembaruan Paksa</div>
        </div>

        <p>Pada perangkat ponsel (lebar layar <code>&lt;= 768 px</code>), bilah tab atas beralih otomatis menjadi <strong>Bilah Tab Bawah</strong> yang menempel rapi di dasar layar dengan 4 menu utama (<code>Ikhtisar</code>, <code>Rincian</code>/<code>Kegiatan</code>, <code>Kapal</code>, <code>Riwayat</code>) dan tombol <strong>Lainnya</strong> untuk membuka lembar menu lanjutan (<code>Data Acuan</code>, <code>Pengaturan &amp; Akses</code>, dan <code>Keluar</code>).</p>

        <div class="figure-block" data-figure-title="Tampilan Responsif Ponsel (Ikhtisar Mobile dan Lembar Menu Lainnya)">
          <div class="fig-pair">
            <div class="fig-frame"><img src="screenshots/11a_overview_mobile.png" alt="Ikhtisar Tampilan Ponsel"></div>
            <div class="fig-frame"><img src="screenshots/11b_mobile_sheet.png" alt="Lembar Menu Lainnya di Ponsel"></div>
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 5</span> Tampilan Responsif Ponsel (Kiri: Ikhtisar &amp; Bilah Bawah; Kanan: Lembar Menu Lainnya)</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 03
    // =========================================================================
    {
      id: 'ikhtisar-iku-peta',
      num: '03',
      tocTitle: 'Dasbor Eksekutif (Ikhtisar), IKU Multi-Tahun, dan Peta Taktis',
      heading: 'Dasbor Eksekutif (Ikhtisar), IKU Multi-Tahun, dan Peta Taktis',
      roleTag: 'Seluruh Pengguna (Telusur Khusus Pimpinan)',
      lead: 'Membaca 4 indikator nasional, mengelola IKU cut-off triwulan, menampilkan Mode Presentasi rapat, serta memantau 34 kapal pengawas dan 20 UPT Pangkalan PSDKP.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-3-1" data-toc-code="3.1" data-toc-title="Filter Periode Global, 4 KPI Nasional, dan Panel IKU Triwulan">Filter Periode Global, 4 KPI Nasional, dan Panel IKU Triwulan</h3>
        <p>Halaman <strong>Ikhtisar</strong> dibuka secara otomatis setelah masuk. Pada pojok kanan atas judul halaman terdapat kontrol periode global (<strong>Bulanan</strong> atau <strong>Rentang Tanggal</strong> dengan pemilih kalender terkunci), tombol <strong>Cetak Laporan</strong>, dan tombol <strong>Present</strong> untuk layar rapat.</p>
        <p>Tepat di bawah judul terbentang <strong>Strip 4 KPI Strategis Nasional</strong> (Serapan SP2D, Postur Awak Kapal, Kesiapan Armada, dan Kegiatan Direktorat) yang angkanya memakai pemisah koma Indonesia. Bagi pimpinan, mengklik kartu KPI langsung membuka halaman <strong>Rincian</strong> domain terkait.</p>

        <div class="figure-block" data-figure-title="Bagian Atas Dasbor Ikhtisar: Header Dua Tingkat, Strip 4 KPI, dan Panel IKU Cut-Off Triwulan">
          <div class="fig-frame"><img src="screenshots/03_overview_top.png" alt="Dasbor Ikhtisar Atas dan Panel IKU"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 6</span> Bagian Atas Dasbor Ikhtisar: Header Dua Tingkat, Strip 4 KPI, dan Panel IKU Cut-Off Triwulan</div>
        </div>

        <h3 id="sec-3-2" data-toc-code="3.2" data-toc-title="Detail Analisis IKU, Kelola Target Multi-Tahun, dan Mode Presentasi">Detail Analisis IKU, Kelola Target Multi-Tahun, dan Mode Presentasi</h3>
        <p>Panel <strong>Indikator Kinerja Utama (IKU) Cut-Off Triwulan</strong> menampilkan capaian triwulan aktif beserta indikator persentase progres. Pimpinan dapat menelusuri grafik batang kuartalan dan catatan analisis per indikator melalui tombol <strong>Lihat Detail</strong>, atau memperbarui target/realisasi lintas tahun melalui tombol <strong>Kelola IKU</strong>.</p>

        <div class="figure-block" data-figure-title="Modal Detail Analisis IKU dan Modal Kelola Target/Realisasi IKU Multi-Tahun">
          <div class="fig-pair">
            <div class="fig-frame"><img src="screenshots/05_iku_detail_modal.png" alt="Modal Detail IKU"></div>
            <div class="fig-frame"><img src="screenshots/06_iku_manage_modal.png" alt="Modal Kelola IKU Multi-Tahun"></div>
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 7</span> Kiri: Modal Detail &amp; Analisis IKU Triwulan; Kanan: Modal Kelola Target &amp; Realisasi IKU Multi-Tahun</div>
        </div>

        <p>Saat rapat pimpinan atau paparan pada layar televisi ruang kendali, klik tombol <strong>Present</strong> di pojok kanan atas <code>Ikhtisar</code>. Sistem akan beralih ke <strong>Mode Presentasi</strong> berkanvas penuh bebas bilah navigasi yang menampilkan angka kunci, IKU, dan peta armada secara proporsional. Tekan tombol <strong>Keluar Present</strong> (atau tombol <code>Esc</code>) untuk kembali ke tampilan kerja normal.</p>

        <div class="figure-block" data-figure-title="Tampilan Mode Presentasi (Layar Rapat / TV Ruang Kendali)">
          <div class="fig-frame"><img src="screenshots/07_present_mode.png" alt="Mode Presentasi Radar POA"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 8</span> Tampilan Mode Presentasi (Layar Rapat / TV Ruang Kendali)</div>
        </div>

        <h3 id="sec-3-3" data-toc-code="3.3" data-toc-title="Peta Taktis 34 Kapal (Kelas I–V) dan 20 UPT Pangkalan PSDKP">Peta Taktis 34 Kapal (Kelas I–V) dan 20 UPT Pangkalan PSDKP</h3>
        <p>Peta Taktis menampilkan sebaran seluruh <strong>34 kapal pengawas besar</strong> pada 11 Wilayah Pengelolaan Perikanan (WPPNRI 571 s.d. 718) bersama panel ringkasan <strong>5 WPP Teratas</strong> di sisi kanan. Setiap kapal digambarkan memakai <strong>siluet kelas resmi PSDKP</strong> sehingga ukuran dan jenis kapal langsung terbaca tanpa label teks yang saling bertumpuk.</p>

        <div class="figure-block" data-figure-title="Legenda Siluet Resmi 5 Kelas Kapal Pengawas dan Kode Warna Status Taktis">
          ${SVG_SHIP_CLASSES}
          <div class="fig-cap"><span class="fig-code">Gambar 9</span> Legenda Siluet Resmi 5 Kelas Kapal Pengawas dan Kode Warna Status Taktis</div>
        </div>

        <p>Arahkan kursor ke ikon kapal untuk melihat ringkasan nama, kelas, dan WPP penugasan; klik ikon kapal untuk membuka kartu detail beserta pintasan <strong>Buka Profil Kapal</strong>. Gunakan bilah filter status (<code>Semua</code>, <code>Operasional</code>, <code>Siap Pangkalan</code>, <code>Galangan</code>) dan bilah filter kelas (<code>Kelas I</code>–<code>IV</code>) di atas peta untuk menyaring tampilan.</p>

        <div class="figure-block" data-figure-title="Peta Taktis 34 Kapal Pengawas dan Panel Sebaran WPPNRI">
          <div class="fig-frame"><img src="screenshots/08_overview_map_fleet.png" alt="Peta Taktis 34 Kapal Pengawas"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 10</span> Peta Taktis 34 Kapal Pengawas dan Panel Sebaran WPPNRI</div>
        </div>

        <p>Klik tombol <strong>Pangkalan PSDKP (20)</strong> di pojok peta untuk menampilkan lapisan <strong>20 UPT Pangkalan PSDKP</strong> sesuai Permen KP Nomor 19 Tahun 2026. Mengklik penanda pangkalan menampilkan nama pangkalan, kelas UPT, wilayah kerja WPP, daftar satuan pengawasan (Satwas), serta jumlah armada yang berpangkalan di lokasi tersebut.</p>

        <div class="figure-block" data-figure-title="Lapisan 20 UPT Pangkalan PSDKP Aktif Beserta Kartu Detail Pangkalan">
          <div class="fig-frame"><img src="screenshots/09_overview_map_pangkalan.png" alt="Lapisan 20 UPT Pangkalan PSDKP"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 11</span> Lapisan 20 UPT Pangkalan PSDKP Aktif Beserta Kartu Detail Pangkalan</div>
        </div>

        <h3 id="sec-3-4" data-toc-code="3.4" data-toc-title="Analitik Asimetris 65/35 dan Tabel Monitoring Lintas Unit Kerja">Analitik Asimetris 65/35 dan Tabel Monitoring Lintas Unit Kerja</h3>
        <p>Bagian bawah <code>Ikhtisar</code> menyajikan grafik kurva ganda <strong>Realisasi Anggaran SP2D vs Akrual</strong> (sumber SIKAP) berdampingan dengan rincian <strong>Postur Awak Kapal</strong> menurut 4 kategori baku (<code>PNS</code>, <code>PPPK</code>, <code>PPPK Paruh Waktu</code>, <code>PJLP</code> — sumber Nakhoda), diikuti satu tabel terpadu <strong>Monitoring Lintas Unit Kerja</strong>. Bila salah satu aplikasi unit belum terhubung, statusnya ditampilkan jujur sebagai <em>Menunggu Integrasi</em> atau <em>Terputus</em> tanpa angka karangan.</p>

        <div class="figure-block" data-figure-title="Analitik Anggaran vs Postur Awak dan Tabel Monitoring Lintas Unit Kerja">
          <div class="fig-frame"><img src="screenshots/10_overview_analytics_grid.png" alt="Analitik 65/35 dan Tabel Lintas Unit"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 12</span> Analitik Anggaran vs Postur Awak dan Tabel Monitoring Lintas Unit Kerja</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 04
    // =========================================================================
    {
      id: 'rincian-data',
      num: '04',
      tocTitle: 'Penelusuran Rincian Data Pimpinan (8 Domain Strategis)',
      heading: 'Penelusuran Rincian Data Pimpinan (8 Domain Strategis)',
      roleTag: 'Super Admin, Direktur, & Kepala Divisi',
      lead: 'Menelusuri angka agregasi hingga tingkat baris pada 8 domain strategis lengkap dengan temuan kunci otomatis, pencarian, sortir, modal detail, dan ekspor Excel (CSV).',
      pageBreakBefore: true,
      body: `
        <p>Tab <strong>Rincian</strong> khusus tersedia bagi <code>Super Administrator</code>, <code>Direktur</code>, dan <code>Kepala Divisi</code>. Halaman ini dapat dibuka langsung dari bilah navigasi maupun lewat klik (<em>drill-down</em>) pada kartu KPI, daftar AKN, WPP teratas, atau baris tabel unit kerja di <code>Ikhtisar</code>.</p>

        <div class="table-block" data-table-title="Ringkasan 8 Domain Strategis pada Halaman Rincian Data">
          <div class="tbl-cap"><span class="tbl-code">Tabel 2</span> Ringkasan 8 Domain Strategis pada Halaman Rincian Data</div>
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:18%">Tab Domain</th>
                <th style="width:18%">Sumber Unit</th>
                <th style="width:64%">Isi Analitik &amp; Tabel Rincian Utama</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Anggaran</strong></td>
                <td>SIKAP (TU)</td>
                <td>Rincian Output (RO) &amp; Ketersediaan Dana, rekapitulasi bulanan SP2D vs Akrual, riwayat laporan mingguan, serta catatan revisi pagu DIPA.</td>
              </tr>
              <tr>
                <td><strong>2. Pengadaan</strong></td>
                <td>SIKAP (TU)</td>
                <td>Daftar paket pengadaan aktif, PPK/PIC, pemantauan target BAST (terlambat/kritis/selesai), deviasi progres fisik vs keuangan, dan riwayat progres per paket.</td>
              </tr>
              <tr>
                <td><strong>3. Aset BMN</strong></td>
                <td>SIKAP (TU)</td>
                <td>Inventaris aset BMN (Baik, Rusak Ringan, Rusak Berat), jadwal jatuh tempo pajak/STNK kendaraan dinas, dan progres berkas penghapusan BMN Kemenkeu.</td>
              </tr>
              <tr>
                <td><strong>4. Awak Kapal</strong></td>
                <td>Nakhoda &amp; SIKAP</td>
                <td>Tren komposisi AKN 4 kategori, sertifikat STCW-F kedaluwarsa/segera habis, masa akhir kontrak, serta disparitas data SIKAP–Nakhoda (kolom pribadi sensitif disaring otomatis).</td>
              </tr>
              <tr>
                <td><strong>5. Armada</strong></td>
                <td>Pusat, Nakhoda, SIKAP</td>
                <td>Daftar 34 kapal pengawas menurut kelas &amp; status kesiapan, hari layar, status galangan, dan tautan langsung menuju <code>Profil Kapal</code>.</td>
              </tr>
              <tr>
                <td><strong>6. Operasi</strong></td>
                <td>Aplikasi Operasi</td>
                <td>Peta sebaran penindakan kapal ikan (KII &amp; KIA per bendera/pelanggaran), pemantauan rumpon/ponton, jadwal operasi, dan indikator kualitas data.</td>
              </tr>
              <tr>
                <td><strong>7. Kegiatan</strong></td>
                <td>Pusat (Radar POA)</td>
                <td>Daftar agenda strategis Direktorat sesuai periode berjalan beserta jumlah lampiran berkas risalah yang terunggah.</td>
              </tr>
              <tr>
                <td><strong>8. Kepatuhan Lapor</strong></td>
                <td>Seluruh Unit</td>
                <td>Matriks kepatuhan pengiriman laporan mingguan 7 unit kerja/timja selama 8 minggu terakhir (<code>Ya</code>, <code>Tidak</code>, atau <code>Belum Terhubung</code>).</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 id="sec-4-1" data-toc-code="4.1" data-toc-title="Domain Anggaran dan Pengadaan">Domain Anggaran dan Pengadaan</h3>
        <p>Setiap domain mengikuti susunan seragam: strip ringkasan indikator, daftar <strong>Temuan Kunci</strong> otomatis, grafik analitik, dan seksi tabel berpaginasi 25 baris. Pada setiap seksi tabel tersedia kotak pencarian instan, filter dropdown, sortir kolom (klik judul kolom), dan tombol <strong>Unduh Excel (CSV)</strong> berformat pemisah titik koma agar langsung terbuka rapi di Microsoft Excel.</p>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Anggaran (Rincian RO, Grafik, dan Tabel Bulanan)">
          <div class="fig-frame"><img src="screenshots/12_rincian_anggaran.png" alt="Rincian Domain Anggaran"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 13</span> Halaman Rincian Domain Anggaran (Rincian RO, Grafik, dan Tabel Bulanan)</div>
        </div>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Pengadaan dan Modal Detail Riwayat Progres Baris">
          <div class="fig-pair">
            <div class="fig-frame"><img src="screenshots/13_rincian_pengadaan.png" alt="Rincian Domain Pengadaan"></div>
            <div class="fig-frame"><img src="screenshots/16_modal_detail_baris.png" alt="Modal Detail Baris Paket Pengadaan"></div>
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 14</span> Kiri: Rincian Domain Pengadaan; Kanan: Modal Detail Baris &amp; Riwayat Progres (Klik Baris Tabel)</div>
        </div>

        <h3 id="sec-4-2" data-toc-code="4.2" data-toc-title="Domain Operasi (KII/KIA &amp; Rumpon) dan Kepatuhan Lapor">Domain Operasi (KII/KIA &amp; Rumpon) dan Kepatuhan Lapor</h3>
        <p>Domain <strong>Operasi</strong> menampilkan peta interaktif titik pemeriksaan kapal ikan Indonesia (KII), kapal ikan asing (KIA), serta objek rumpon/ponton lengkap dengan tombol lapisan 20 UPT Pangkalan PSDKP. Sementara itu, domain <strong>Kepatuhan Lapor</strong> membantu pimpinan melihat kedisiplinan pelaporan mingguan seluruh tim kerja dalam satu matriks ringkas.</p>

        <div class="figure-block" data-figure-title="Halaman Rincian Domain Operasi (Peta Penindakan) dan Matriks Kepatuhan Lapor">
          <div class="fig-pair">
            <div class="fig-frame"><img src="screenshots/14_rincian_operasi.png" alt="Rincian Domain Operasi"></div>
            <div class="fig-frame"><img src="screenshots/15_rincian_kepatuhan.png" alt="Rincian Domain Kepatuhan Lapor"></div>
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 15</span> Kiri: Domain Operasi (Peta Penindakan KII/KIA &amp; Rumpon); Kanan: Matriks Kepatuhan Lapor 7 Unit Kerja</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 05
    // =========================================================================
    {
      id: 'kapal-terbaik-profil',
      num: '05',
      tocTitle: 'Evaluasi Kapal Terbaik dan Profil Kapal Pengawas',
      heading: 'Evaluasi Kapal Terbaik dan Profil Kapal Pengawas',
      roleTag: 'Seluruh Pengguna',
      lead: 'Melihat pemeringkatan triwulanan 34 kapal pengawas dan menelusuri profil teknis, status overhaul mesin, awak aktif, serta aset BMN melekat per kapal.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-5-1" data-toc-code="5.1" data-toc-title="Podium 3 Besar dan Peringkat 34 Kapal Pengawas">Podium 3 Besar dan Peringkat 34 Kapal Pengawas</h3>
        <p>Menu <strong>Kapal Terbaik</strong> menyajikan evaluasi kinerja triwulanan armada berdasarkan hari layar, capaian pemeriksaan/penangkapan, serta kesiapan operasional. Pilih <strong>Triwulan (TW I–IV)</strong> dan <strong>Tahun</strong> pada bilah kontrol kanan atas untuk membandingkan capaian antarperiode.</p>

        <div class="meridian-note">
          <div class="mn-title">Aturan Kelayakan Podium</div>
          <p>Kapal yang sedang menjalani <strong>Pemeliharaan Galangan</strong> tidak ditempatkan pada Podium 3 Besar agar penghargaan hanya diberikan kepada armada berstatus <em>Operasional di Laut</em> atau <em>Siap di Pangkalan</em>. Kapal galangan tetap tampil pada tabel peringkat lengkap 34 kapal dengan penanda status yang jelas.</p>
        </div>

        <div class="figure-block" data-figure-title="Halaman Kapal Terbaik: Podium 3 Besar Non-Galangan dan Tabel Peringkat 34 Kapal">
          <div class="fig-frame"><img src="screenshots/17_kapal_terbaik.png" alt="Halaman Kapal Terbaik"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 16</span> Halaman Kapal Terbaik: Podium 3 Besar Non-Galangan dan Tabel Peringkat 34 Kapal</div>
        </div>

        <h3 id="sec-5-2" data-toc-code="5.2" data-toc-title="Profil Kapal: Spesifikasi, Overhaul Permesinan, Awak, dan BMN">Profil Kapal: Spesifikasi, Overhaul Permesinan, Awak, dan BMN</h3>
        <p>Mengklik nama kapal mana pun dari <code>Peta Taktis</code>, <code>Kapal Terbaik</code>, atau <code>Rincian Armada</code> akan membuka halaman <strong>Profil Kapal</strong>. Layar ini menggabungkan lima sumber informasi untuk satu kapal: strip spesifikasi status &amp; hari layar, dimensi &amp; kapasitas BBM/<em>endurance</em>, tabel <strong>Status Jam Kerja &amp; Overhaul Permesinan</strong>, daftar <strong>Awak Kapal Aktif (Nakhoda)</strong>, serta daftar <strong>Aset BMN Melekat (SIKAP)</strong>.</p>

        <div class="figure-block" data-figure-title="Halaman Profil Kapal KP. ORCA 01 (Spesifikasi, Overhaul, Awak Aktif, dan BMN)">
          <div class="fig-frame"><img src="screenshots/18_profil_kapal.png" alt="Halaman Profil Kapal KP. ORCA 01"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 17</span> Halaman Profil Kapal KP. ORCA 01 (Spesifikasi, Overhaul, Awak Aktif, dan BMN)</div>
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
      roleTag: 'Super Admin, Direktur, & Kepala Divisi',
      lead: 'Mencatat, mencari, merevisi, dan membatalkan agenda strategis pimpinan lintas divisi beserta unggah lampiran risalah ke Google Drive pusat.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-6-1" data-toc-code="6.1" data-toc-title="Daftar Kegiatan, Pencarian Instan, dan Tab Status">Daftar Kegiatan, Pencarian Instan, dan Tab Status</h3>
        <p>Agenda pimpinan lintas unit kerja (rapat koordinasi kementerian, evaluasi operasi terpadu, serah terima aset strategis) dicatat langsung pada menu <strong>Kegiatan</strong>. Bagian atas memuat strip ringkasan jumlah kegiatan periode aktif, akumulasi tahun berjalan, dan waktu pencatatan terakhir. Gunakan kotak pencarian judul/pihak hadir dan tab filter (<code>Semua</code>, <code>Aktif</code>, <code>Direvisi</code>, <code>Dibatalkan</code>) untuk menelusuri riwayat agenda secara cepat.</p>

        <div class="figure-block" data-figure-title="Halaman Daftar Kegiatan Direktorat dengan Filter Status dan Pencarian">
          <div class="fig-frame"><img src="screenshots/19_kegiatan_list.png" alt="Halaman Daftar Kegiatan Direktorat"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 18</span> Halaman Daftar Kegiatan Direktorat dengan Filter Status dan Pencarian</div>
        </div>

        <h3 id="sec-6-2" data-toc-code="6.2" data-toc-title="Mencatat Kegiatan Baru, Revisi, dan Pembatalan">Mencatat Kegiatan Baru, Revisi, dan Pembatalan</h3>
        <ol class="step-list">
          <li>Klik tombol <strong>Catat Kegiatan</strong> di kanan atas tabel untuk membuka dialog formulir.</li>
          <li>Isi <strong>Judul Kegiatan</strong>, lalu klik kolom <strong>Tanggal</strong> untuk memilih tanggal langsung dari kalender pop-up (kolom dikunci terhadap ketik manual agar format tanggal selalu seragam).</li>
          <li>Tuliskan ringkasan notula atau arahan pimpinan pada <strong>Deskripsi</strong> serta daftar pejabat/unit pada <strong>Pihak yang Hadir</strong>.</li>
          <li>Klik <strong>Pilih Berkas</strong> untuk melampirkan foto atau PDF risalah (tersimpan otomatis di folder Drive <code>POA_Evidence_Pusat</code>), atau centang <strong>Tidak ada lampiran berkas</strong> bila belum ada berkas pendukung, lalu klik <strong>Simpan Kegiatan</strong>.</li>
        </ol>

        <div class="figure-block" data-figure-title="Dialog Catat Kegiatan Direktorat (Kalender Anti-Ketik &amp; Pemilih Berkas)">
          <div class="fig-frame"><img src="screenshots/20_kegiatan_form_modal.png" alt="Dialog Catat Kegiatan Direktorat"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 19</span> Dialog Catat Kegiatan Direktorat (Kalender Anti-Ketik &amp; Pemilih Berkas)</div>
        </div>

        <div class="meridian-note is-warn">
          <div class="mn-title">Jejak Audit Tidak Dihapus Permanen (Revisi &amp; Pembatalan)</div>
          <p>Ketika Anda mengklik <strong>Revisi</strong> pada entri aktif, catatan lama otomatis berubah menjadi <strong>Direvisi</strong>, catatan baru menjadi <strong>Aktif</strong>, dan seluruh berkas lampiran sebelumnya disalin otomatis (<em>carry-over</em>). Jika memilih <strong>Batalkan</strong>, alasan pembatalan wajib diisi dan nama pejabat pelaksana terekam permanen di riwayat.</p>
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
      roleTag: 'Seluruh Pengguna',
      lead: 'Memantau kronologi pengiriman laporan lintas unit kerja beserta status revisinya, serta menindaklanjuti pemberitahuan sistem secara terpusat.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-7-1" data-toc-code="7.1" data-toc-title="Riwayat Laporan Masuk Lintas Unit Kerja">Riwayat Laporan Masuk Lintas Unit Kerja</h3>
        <p>Menu <strong>Riwayat</strong> menggabungkan lini masa laporan yang masuk dari Kegiatan Direktorat, SIKAP (Tata Usaha), Nakhoda (Pengawakan), dan Operasi pada periode terpilih. Strip ringkasan di bagian atas menghitung total kiriman, jumlah yang berlaku saat ini (<code>Aktif</code>), entri yang digantikan pembaruan (<code>Direvisi</code>), dan entri yang dibatalkan (<code>Dibatalkan</code>). Klik baris mana pun untuk membuka modal detail catatan tersebut.</p>

        <div class="figure-block" data-figure-title="Halaman Riwayat Laporan Masuk Lintas Unit Kerja">
          <div class="fig-frame"><img src="screenshots/21_riwayat.png" alt="Halaman Riwayat Laporan Masuk"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 20</span> Halaman Riwayat Laporan Masuk Lintas Unit Kerja</div>
        </div>

        <h3 id="sec-7-2" data-toc-code="7.2" data-toc-title="Pusat Notifikasi In-App">Pusat Notifikasi In-App</h3>
        <p>Ikon lonceng pada bilah atas menampilkan lencana angka bila terdapat pemberitahuan baru (seperti permohonan aktivasi akun baru, pembatalan agenda, atau status sinkronisasi data mart). Klik ikon tersebut untuk membuka halaman <strong>Notifikasi</strong>. Pemberitahuan yang belum dibaca ditandai titik biru di sisi kiri dan dapat ditandai selesai sekaligus menggunakan tombol <strong>Tandai Semua Dibaca</strong>.</p>

        <div class="figure-block" data-figure-title="Halaman Pusat Notifikasi Pengguna">
          <div class="fig-frame"><img src="screenshots/21b_notifikasi.png" alt="Halaman Notifikasi Radar POA"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 21</span> Halaman Pusat Notifikasi Pengguna</div>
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
      roleTag: 'Seluruh Pengguna (Preset Divisi Khusus Pimpinan)',
      lead: 'Mencetak Nota Dinas dan Surat Dinas pengantar laporan beserta Lampiran ber-TTD ganda sesuai standar Permen KP Nomor 13 Tahun 2025 dan keseragaman SIKAP.',
      pageBreakBefore: true,
      body: `
        <p>Seluruh <strong>7 titik cetak</strong> di Radar POA (<code>Ikhtisar</code>, <code>Rincian</code> 8 domain, <code>Kapal Terbaik</code>, <code>Profil Kapal</code>, <code>Kegiatan Direktorat</code>, <code>Riwayat</code>, dan modal detail baris) menghasilkan <strong>Naskah Dinas resmi</strong> yang sepenuhnya terpisah dari tampilan web dasbor—berkertas A4/F4 putih, berhuruf <strong>Arial 12 pt</strong>, margin arsip persis DOCX resmi Ditjen PSDKP (<code>18 mm</code> atas, <code>20 mm</code> kanan/bawah/kiri), serta selaras penuh dengan aturan persuratan pada <strong>SIKAP/PATRA</strong>.</p>

        <h3 id="sec-8-1" data-toc-code="8.1" data-toc-title="Struktur Wajib 2-Lapis: Halaman 1 Pengantar + Lampiran Ber-TTD">Struktur Wajib 2-Lapis: Halaman 1 Pengantar + Lampiran Ber-TTD</h3>
        <p>Sesuai kaidah Tata Naskah Dinas, <strong>Halaman 1 tidak diisi tabel angka maupun grafik</strong>. Halaman pertama murni berfungsi sebagai surat/nota pengantar yang memberitahukan bahwa laporan disampaikan terlampir, ditutup blok tanda tangan pejabat (dan tembusan bila ada). Seluruh isi laporan sebenarnya—ringkasan capaian, catatan pelaksanaan, grafik visual, serta tabel rincian—ditempatkan pada <strong>Halaman 2 dst. (Lampiran)</strong> dan <strong>ditutup blok tanda tangan lagi</strong> pada setiap lampiran.</p>

        <div class="figure-block" data-figure-title="Anatomi 2-Lapis Cetak Naskah Dinas Resmi (Halaman 1 Pengantar + Lampiran Ber-TTD Ganda)">
          ${SVG_NDPRINT_ANATOMY}
          <div class="fig-cap"><span class="fig-code">Gambar 22</span> Anatomi 2-Lapis Cetak Naskah Dinas Resmi (Halaman 1 Pengantar + Lampiran Ber-TTD Ganda)</div>
        </div>

        <h3 id="sec-8-2" data-toc-code="8.2" data-toc-title="Pilihan Bentuk Naskah, Aturan Kop/Logo SIKAP, dan Cakupan Divisi">Pilihan Bentuk Naskah, Aturan Kop/Logo SIKAP, dan Cakupan Divisi</h3>
        <p>Mengklik tombol <strong>Cetak Laporan</strong> membuka dialog pracetak. Bidang inti (<em>Bentuk Naskah</em>, <em>Tanggal</em>, <em>Yth.</em>, <em>Dari/Alamat Tujuan</em>, <em>Hal</em>, dan <em>Penandatangan</em>) tampil langsung di muka; opsi teknis (<em>Nomor Naskah</em>, <em>Ukuran Kertas A4/F4</em>, <em>Orientasi</em>, <em>Delegasi a.n./u.b.</em>, <em>Mode TTE SRIKANDI</em>, <em>Kop Surat</em>, dan <em>Tembusan</em>) dilipat rapi di dalam <strong>Pengaturan Lanjutan</strong>.</p>

        <div class="table-block" data-table-title="Perbedaan Empat Bentuk Naskah Dinas dan Aturan Kop/Logo">
          <div class="tbl-cap"><span class="tbl-code">Tabel 3</span> Perbedaan Empat Bentuk Naskah Dinas dan Aturan Kop/Logo</div>
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:27%">Bentuk Naskah</th>
                <th style="width:33%">Kop &amp; Penggunaan Logo (Aturan SIKAP)</th>
                <th style="width:40%">Struktur Lampiran</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Nota Dinas</strong> <em>(Default Internal)</em></td>
                <td>Kop internal teks <strong>hitam rata tengah tanpa logo &amp; tanpa alamat</strong>; kepala <code>Yth.</code>, <code>Dari</code>, <code>Lampiran</code>, <code>Hal</code>, <code>Tanggal</code>.</td>
                <td>Lampiran I: Ringkasan, Catatan, Grafik, &amp; Tabel + TTD; Lampiran II+: Tabel lebar lanskap otomatis + TTD.</td>
              </tr>
              <tr>
                <td><strong>Surat Dinas</strong> <em>(Resmi / Eksternal)</em></td>
                <td>Kop resmi dengan <strong>Logo KKP 36 mm</strong>, teks biru <code>#0000FF</code>, alamat 10 pt; kepala <code>Nomor</code>/Tanggal kanan, <code>Sifat</code>, <code>Lampiran</code>, <code>Hal</code>, <code>Yth. / di Tempat</code>.</td>
                <td>Lampiran I: Ringkasan, Catatan, Grafik, &amp; Tabel + TTD; Lampiran II+: Tabel lebar lanskap otomatis + TTD.</td>
              </tr>
              <tr>
                <td><strong>Nota Dinas + Format A–D</strong></td>
                <td>Kop internal hitam tanpa logo &amp; tanpa alamat (identik Nota Dinas).</td>
                <td>Lampiran I tersusun baku <code>A. PENDAHULUAN</code>, <code>B. MATERI LAPORAN</code>, <code>C. SIMPULAN</code>, <code>D. PENUTUP</code> + TTD.</td>
              </tr>
              <tr>
                <td><strong>Surat Dinas + Format A–D</strong></td>
                <td>Kop resmi berlogo KKP 36 mm &amp; alamat lengkap (identik Surat Dinas).</td>
                <td>Lampiran I tersusun baku <code>A. PENDAHULUAN</code> s.d. <code>D. PENUTUP</code> + TTD (+ Lampiran II+ bila ada tabel lebar).</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="figure-block" data-figure-title="Dialog Cetak Laporan dengan Cakupan Per Divisi dan Pengaturan Lanjutan Terbuka">
          <div class="fig-frame"><img src="screenshots/22_cetak_modal.png" alt="Dialog Pengaturan Cetak Laporan"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 23</span> Dialog Cetak Laporan dengan Cakupan Per Divisi dan Pengaturan Lanjutan Terbuka</div>
        </div>

        <h3 id="sec-8-3" data-toc-code="8.3" data-toc-title="Perbandingan Hasil Cetak Autentik: Nota Dinas, Surat Dinas, dan Lampiran">Perbandingan Hasil Cetak Autentik: Nota Dinas, Surat Dinas, dan Lampiran</h3>
        <p>Gambar 24 memperlihatkan hasil cetak aktual Halaman 1 antara <strong>Nota Dinas Internal</strong> (tanpa logo, sesuai Permen KP 13/2025) dan <strong>Surat Dinas Resmi</strong> (memakai Logo KKP 36 mm + alamat lengkap), sedangkan Gambar 25 menampilkan Halaman 2 <strong>Lampiran</strong> tempat data laporan sebenarnya disajikan beserta blok TTD penutup.</p>

        <div class="figure-block" data-figure-title="Perbandingan Hasil Cetak Halaman 1: Nota Dinas Internal vs Surat Dinas Berlogo KKP 36 mm">
          <div class="fig-pair">
            <div class="fig-frame"><img src="screenshots/23a_cetak_nota_dinas.png" alt="Hasil Cetak Halaman 1 Nota Dinas"></div>
            <div class="fig-frame"><img src="screenshots/23b_cetak_surat_dinas.png" alt="Hasil Cetak Halaman 1 Surat Dinas Berlogo KKP"></div>
          </div>
          <div class="fig-cap"><span class="fig-code">Gambar 24</span> Kiri: Halaman 1 Nota Dinas Internal (Tanpa Logo); Kanan: Halaman 1 Surat Dinas Resmi (Logo KKP 36 mm)</div>
        </div>

        <div class="figure-block" data-figure-title="Contoh Halaman 2 Lampiran Laporan dengan Header 44%/56%, Tabel Data, dan Blok TTD">
          <div class="fig-frame is-narrow"><img src="screenshots/23c_cetak_lampiran.png" alt="Hasil Cetak Halaman 2 Lampiran Laporan"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 25</span> Contoh Halaman 2 Lampiran Laporan dengan Header Kanan Atas, Isi Laporan, dan Blok TTD</div>
        </div>

        <div class="meridian-note">
          <div class="mn-title">Tips Simpan PDF Bersih &amp; Integrasi TTE SRIKANDI</div>
          <p>Pada jendela cetak peramban, pilih tujuan <strong>Save as PDF</strong> dan pastikan opsi <em>Headers and footers</em> bawaan peramban <strong>dimatikan</strong> agar URL/tanggal browser tidak tercetak di tepi kertas. Bila dokumen hendak ditandatangani secara elektronik di <strong>SRIKANDI</strong>, pilih mode <strong>Penanda TTE SRIKANDI</strong> di Pengaturan Lanjutan sehingga ruang TTD otomatis menampilkan penanda <code>\${ttd_pengirim}</code>.</p>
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
      roleTag: 'Super Administrator & Direktur',
      lead: 'Memelihara daftar induk 34 kapal pengawas, mengimpor profil teknis armada dari berkas Excel (.xlsx), serta memperbarui kawasan konservasi dan daftar resmi WPPNRI.',
      pageBreakBefore: true,
      body: `
        <p>Menu <strong>Data Acuan</strong> menjadi sumber referensi terpusat lintas unit kerja. Perubahan data acuan berlaku langsung pada pemetaan armada, peringkat Kapal Terbaik, dan profil kapal.</p>

        <div class="table-block" data-table-title="Tiga Tab Referensi pada Menu Data Acuan">
          <div class="tbl-cap"><span class="tbl-code">Tabel 4</span> Tiga Tab Referensi pada Menu Data Acuan</div>
          <table class="ed-table">
            <thead>
              <tr>
                <th style="width:24%">Tab Data Acuan</th>
                <th style="width:76%">Fungsi dan Cara Pengelolaan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Kapal</strong></td>
                <td>Menampilkan seluruh kapal pengawas beserta ikon siluet kelas (<code>Kelas I</code>–<code>Kelas V</code>), pangkalan asal, jenis kapal, dan status aktif. Gunakan <strong>Tambah Kapal</strong> untuk input satuan atau <strong>Impor Profil Armada (.xlsx)</strong> untuk memperbarui dimensi, kapasitas BBM, spesifikasi mesin, dan jam kerja <em>overhaul</em> secara massal dari berkas Excel resmi.</td>
              </tr>
              <tr>
                <td><strong>2. Kawasan Konservasi</strong></td>
                <td>Mengelola daftar kawasan konservasi perairan (kode, nama kawasan, provinsi, serta koordinat lintang/bujur opsional) sebagai referensi wilayah pengawasan.</td>
              </tr>
              <tr>
                <td><strong>3. WPP</strong></td>
                <td>Menyimpan 11 Wilayah Pengelolaan Perikanan Negara Republik Indonesia (WPP 571 s.d. 718). Super Administrator dapat menekan <strong>Perbarui Daftar WPP</strong> untuk menyelaraskan daftar acuan resmi.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="figure-block" data-figure-title="Halaman Data Acuan Tab Kapal Pengawas dengan Klasifikasi Kelas I–V dan Tombol Impor Excel">
          <div class="fig-frame"><img src="screenshots/24_master_data.png" alt="Halaman Data Acuan Kapal"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 26</span> Halaman Data Acuan Tab Kapal Pengawas dengan Klasifikasi Kelas I–V dan Tombol Impor Excel</div>
        </div>
      `
    },

    // =========================================================================
    // BAB 10
    // =========================================================================
    {
      id: 'pengaturan-akses',
      num: '10',
      tocTitle: 'Pengaturan & Akses (Akun, Sumber Data Unit, dan Looker Mart)',
      heading: 'Pengaturan & Akses (Akun, Sumber Data Unit, dan Looker Mart)',
      roleTag: 'Super Administrator & Direktur',
      lead: 'Menyetujui pendaftar baru, mengelola peran & reset kata sandi, memeriksa jejak audit, menautkan Google Sheets unit kerja, dan mengatur jadwal Looker Studio serta cache.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-10-1" data-toc-code="10.1" data-toc-title="Persetujuan Registrasi, Manajemen Pengguna, dan Jejak Audit">Persetujuan Registrasi, Manajemen Pengguna, dan Jejak Audit</h3>
        <p>Setiap permohonan akun baru akan memunculkan strip notifikasi pada bagian atas <code>Ikhtisar</code> (dengan tombol <strong>Lihat &amp; Putuskan</strong> yang membuka panel kartu persetujuan cepat) serta masuk ke tab <strong>Persetujuan Registrasi</strong> di menu <strong>Pengaturan &amp; Akses</strong>.</p>
        <p>Pada tab <strong>Pengguna</strong> (khusus <code>Super Administrator</code>), admin dapat mengubah peran, memindahkan unit kerja, menonaktifkan akun (langsung menghentikan sesi aktif), atau melakukan <strong>Setel Ulang Kata Sandi</strong> bagi pegawai yang kehilangan akses. Seluruh tindakan administratif tercatat kronologis pada tab <strong>Jejak Audit</strong>.</p>

        <div class="figure-block" data-figure-title="Halaman Pengaturan &amp; Akses — Tab Manajemen Pengguna">
          <div class="fig-frame"><img src="screenshots/25_admin_users.png" alt="Pengaturan dan Akses Manajemen Pengguna"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 27</span> Halaman Pengaturan &amp; Akses — Tab Manajemen Pengguna</div>
        </div>

        <h3 id="sec-10-2" data-toc-code="10.2" data-toc-title="Koneksi Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache">Koneksi Sumber Data Unit, Looker Studio Mart, dan Pre-Warmer Cache</h3>
        <p>Tab <strong>Sumber Data Unit</strong> merupakan pusat konfigurasi integrasi lintas aplikasi Dit. POA. Administrator tidak perlu memotong ID teknis secara manual—cukup salin dan tempel alamat (URL) Google Sheets milik unit kerja (<code>SIKAP</code>, <code>Nakhoda</code>, <code>Operasi</code>, <code>Sistik</code>, <code>Siaga</code>, atau <code>Looker Mart</code>), lalu klik <strong>Simpan Konfigurasi</strong>.</p>

        <ol class="step-list">
          <li><strong>Sinkronisasi Data Mart Looker Studio:</strong> Klik <strong>Sinkronkan Data Mart</strong> untuk langsung memperbarui tabel datar bersih <code>Mart_Ikhtisar_Nasional</code> (bebas baris direvisi/dibatalkan), atau aktifkan <strong>Jadwal Harian</strong> (otomatis pukul 06.00 WIB).</li>
          <li><strong>Pre-Warmer Cache Otomatis:</strong> Aktifkan <strong>Jadwal 15 Menit</strong> (atau klik <strong>Hangatkan Cache</strong>) agar peladen selalu menyiapkan agregasi terbaru di latar belakang sehingga waktu muat dasbor pimpinan tetap instan.</li>
        </ol>

        <div class="figure-block" data-figure-title="Tab Sumber Data Unit, Sinkronisasi Data Mart Looker Studio, dan Pre-Warmer Cache">
          <div class="fig-frame"><img src="screenshots/26_admin_sumber_looker.png" alt="Tab Sumber Data Unit dan Looker Studio"></div>
          <div class="fig-cap"><span class="fig-code">Gambar 28</span> Tab Sumber Data Unit, Sinkronisasi Data Mart Looker Studio, dan Pre-Warmer Cache</div>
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
      roleTag: 'Seluruh Pengguna',
      lead: 'Daftar solusi cepat untuk kendala operasional yang paling sering ditemui beserta saluran dukungan teknis resmi Direktorat Pengendalian Operasi Armada.',
      pageBreakBefore: true,
      body: `
        <h3 id="sec-11-1" data-toc-code="11.1" data-toc-title="Daftar Solusi Cepat Masalah Harian">Daftar Solusi Cepat Masalah Harian</h3>
        <p>Sebelum menghubungi administrator, periksa daftar kendala umum berikut karena sebagian besar dapat langsung diselesaikan secara mandiri.</p>

        <div class="table-block" data-table-title="Daftar Kendala Umum dan Langkah Penyelesaian Cepat">
          <div class="tbl-cap"><span class="tbl-code">Tabel 5</span> Daftar Kendala Umum dan Langkah Penyelesaian Cepat</div>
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
                <td>Akun masuk masih berstatus peran <code>Staf</code> atau belum dialihkan ke peran pimpinan/admin.</td>
                <td>Koordinasikan dengan Super Administrator untuk memeriksa peran akun pada menu <em>Pengaturan &amp; Akses</em>.</td>
              </tr>
              <tr>
                <td><strong>Angka di Ikhtisar belum ikut berubah setelah update SIKAP/Nakhoda</strong></td>
                <td>Dasbor masih menampilkan salinan cache 15 menit terakhir agar pemuatan tetap cepat.</td>
                <td>Klik status <strong>Data Terbaru</strong> di pojok kanan atas, lalu tekan tombol <strong>Perbarui Data Sekarang</strong>.</td>
              </tr>
              <tr>
                <td><strong>Salah satu aplikasi unit berstatus Terputus</strong></td>
                <td>Tautan Google Sheets unit belum diatur atau akun layanan belum diberi akses baca pada berkas tersebut.</td>
                <td>Minta Super Administrator memeriksa URL dan izin baca pada <em>Pengaturan &amp; Akses &rarr; Sumber Data Unit</em>.</td>
              </tr>
              <tr>
                <td><strong>Tercetak URL/tanggal browser di tepi hasil PDF</strong></td>
                <td>Opsi <em>Headers and footers</em> pada dialog cetak Chrome/Edge masih aktif.</td>
                <td>Buka <em>More settings</em> pada jendela cetak browser, lalu hilangkan centang <strong>Headers and footers</strong> sebelum menyimpan PDF.</td>
              </tr>
              <tr>
                <td><strong>Logo KKP tidak muncul pada Nota Dinas</strong></td>
                <td>Sesuai Permen KP 13/2025 &amp; aturan SIKAP, Nota Dinas internal memakai kop hitam tanpa logo &amp; tanpa alamat.</td>
                <td>Pilih bentuk naskah <strong>Surat Dinas (Kop Berlogo KKP)</strong> bila memerlukan naskah berlogo KKP 36 mm lengkap dengan alamat.</td>
              </tr>
              <tr>
                <td><strong>Akun terkunci sementara saat masuk</strong></td>
                <td>Terjadi 5 kali kesalahan kata sandi berturut-turut (proteksi keamanan otomatis).</td>
                <td>Tunggu 15 menit lalu coba kembali, atau hubungi Super Administrator untuk penyetelan ulang kata sandi.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 id="sec-11-2" data-toc-code="11.2" data-toc-title="Dukungan Teknis dan Catatan Versi Dokumen">Dukungan Teknis dan Catatan Versi Dokumen</h3>
        <p>Apabila memerlukan bantuan teknis di luar daftar di atas, penambahan tautan sumber data unit baru, atau penyetelan ulang akun, hubungi pengelola sistem melalui saluran resmi berikut:</p>

        <div class="contact-card">
          <div class="cc-row"><span class="cc-k">Unit Pengelola</span><span class="cc-v">Direktorat Pengendalian Operasi Armada (Dit. POA)</span></div>
          <div class="cc-row"><span class="cc-k">Instansi</span><span class="cc-v">Direktorat Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan (Ditjen PSDKP), Kementerian Kelautan dan Perikanan RI</span></div>
          <div class="cc-row"><span class="cc-k">Alamat Kantor</span><span class="cc-v">Gedung Mina Bahari IV Lantai 11, Jl. Medan Merdeka Timur No. 16, Jakarta Pusat 10110</span></div>
          <div class="cc-row"><span class="cc-k">Telepon &amp; Surel</span><span class="cc-v">(021) 3519070 (Lacak) &middot; ditjenpsdkp@kkp.go.id &middot; www.kkp.go.id</span></div>
          <div class="cc-row"><span class="cc-k">Edisi Panduan</span><span class="cc-v">Versi 1.0 &middot; Desember 2026</span></div>
        </div>

        <div class="table-block" data-table-title="Riwayat Pembaruan Buku Panduan Pengguna Radar POA">
          <div class="tbl-cap"><span class="tbl-code">Tabel 6</span> Riwayat Pembaruan Buku Panduan Pengguna Radar POA</div>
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
                <td>Terbitan perdana panduan lengkap Radar POA: Ikhtisar, IKU Multi-Tahun, Mode Presentasi, Peta 34 Kapal (Kelas I–V) &amp; 20 Pangkalan PSDKP, Rincian 8 Domain, Kapal Terbaik &amp; Profil Kapal, Kegiatan Direktorat, Riwayat, Notifikasi, Cetak Naskah Dinas Resmi 2-Lapis (selaras SIKAP), Data Acuan, serta Pengaturan &amp; Akses.</td>
              </tr>
            </tbody>
          </table>
        </div>
      `
    }
  ]
};
