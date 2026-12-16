/**
 * tests/print_formal.test.js
 * Unit & integration tests Fase 9 — Sistem Cetak Naskah Dinas Resmi (Permen KP 13/2025).
 * Menguji NDPrint.buildHtml & helper di html/Script_Print.html dalam Node VM.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function loadNDPrint() {
  const html = fs.readFileSync(path.join(ROOT, 'html/Script_Print.html'), 'utf8');
  const m = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(m, 'Script_Print.html harus memiliki blok <script>');
  const sandbox = { console: console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(m[1], sandbox, { filename: 'html/Script_Print.html' });
  assert.ok(sandbox.NDPrint && typeof sandbox.NDPrint.buildHtml === 'function', 'NDPrint.buildHtml harus tersedia');
  return sandbox.NDPrint;
}

const NDPrint = loadNDPrint();

test('1. Kop resmi memuat identitas lengkap KKP, Ditjen PSDKP, Dit. POA, dan alamat/kontak baku', () => {
  const html = NDPrint.buildHtml({
    defaultHal: 'Laporan Realisasi Anggaran Periode Juni 2026',
    periodeLabel: 'Juni 2026',
    sumberLabel: 'SIKAP',
    summaryRows: [{ indikator: 'Realisasi SP2D', capaian: 'Rp 12.500.000.000', keterangan: '52,1% pagu' }]
  }, {
    docType: 'nota_dinas',
    tanggal: '2026-06-14',
    withLogo: true,
    logoSrc: 'data:image/png;base64,iVBORw0KGgo='
  });

  assert.ok(html.includes('KEMENTERIAN KELAUTAN DAN PERIKANAN'));
  assert.ok(html.includes('DIREKTORAT JENDERAL PENGAWASAN'));
  assert.ok(html.includes('SUMBER DAYA KELAUTAN DAN PERIKANAN'));
  assert.ok(html.includes('JALAN MEDAN MERDEKA TIMUR NOMOR 16'));
  assert.ok(html.includes('JAKARTA 10110 KOTAK POS 4130 JKP 10041'));
  assert.ok(html.includes('TELEPON (021) 3519070 (LACAK), FAKSIMILE (021) 3520346'));
  assert.ok(html.includes('www.kkp.go.id'));
  assert.ok(html.includes('ditjenpsdkp@kkp.go.id'));
  assert.ok(html.includes('class="nd-kop-logo"'));

  const noLogoHtml = NDPrint.buildHtml({ summaryRows: [] }, { withLogo: false, tanggal: '2026-06-14' });
  assert.ok(noLogoHtml.includes('class="nd-kop is-centered"'));
  assert.ok(!noLogoHtml.includes('class="nd-kop-logo"'));
});

test('2. Nomor laporan bersifat opsional: kosong bila tak diisi, & tampil di kepala/lampiran jika diisi', () => {
  assert.equal(NDPrint._helpers.defaultNumber('2026-06-14', ''), '');
  assert.equal(NDPrint._helpers.defaultNumber('2026-11-30', ''), '');
  assert.equal(NDPrint._helpers.defaultNumber('2026-11-30', 'LP-42/DJPSDKP.3/XI/2026'), 'LP-42/DJPSDKP.3/XI/2026');

  const noNumHtml = NDPrint.buildHtml({}, { tanggal: '2026-06-14', docType: 'laporan_ringkas' });
  assert.ok(!noNumHtml.includes('NOMOR :'), 'Baris NOMOR tidak boleh muncul bila nomor dikosongkan');
  assert.ok(noNumHtml.includes('>LAPORAN<'));
  assert.ok(!noNumHtml.includes('NOTA DINAS'));
  assert.ok(noNumHtml.includes('14 Juni 2026'));

  const withNumHtml = NDPrint.buildHtml({}, { tanggal: '2026-06-14', docType: 'laporan_ringkas', nomor: 'LP-42/DJPSDKP.3/VI/2026' });
  assert.ok(withNumHtml.includes('NOMOR : LP-42/DJPSDKP.3/VI/2026'));
});

test('3. Struktur LAPORAN ringkas vs lengkap (Permen KP 13/2025) tanpa Dari, bahasa formal alami, & lokasi tanggal TTD', () => {
  const ndHtml = NDPrint.buildHtml({
    periodeLabel: '2026-W24',
    sumberLabel: 'SIKAP',
    summaryRows: [{ indikator: 'Pagu', capaian: 'Rp 24.000.000.000', keterangan: 'TA 2026' }],
    findings: [{ tone: 'warn', text: 'serapan anggaran masih di bawah target triwulanan' }]
  }, {
    docType: 'laporan_ringkas',
    tanggal: '2026-11-30',
    yth: 'Direktur Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan',
    sifat: 'Segera',
    hal: 'Laporan Realisasi Anggaran Periode 2026-W24',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Haryo Prakoso'
  });

  assert.ok(ndHtml.includes('>LAPORAN<'));
  assert.ok(!ndHtml.includes('NOTA DINAS'), 'Judul NOTA DINAS harus diganti menjadi LAPORAN');
  assert.ok(ndHtml.includes('>Yth.<'));
  assert.ok(!ndHtml.includes('>Dari<'), 'Baris Dari harus dihilangkan dari laporan ringkas');
  assert.ok(!ndHtml.includes('Memerlukan Perhatian Pimpinan'), 'Judul bernada AI harus diganti');
  assert.ok(!/\[(Prioritas Tinggi|Perhatian|Terkendali|Informasi)\]/.test(ndHtml), 'Tag kurung siku bernada AI tidak boleh muncul');
  assert.ok(ndHtml.includes('Catatan Pelaksanaan'));
  assert.ok(ndHtml.includes('Minggu 2 Juni 2026'));
  assert.ok(!ndHtml.includes('2026-W24'), 'Kode minggu mentah 2026-W24 tidak boleh muncul di naskah');
  assert.ok(ndHtml.includes('>Sifat<'));
  assert.ok(ndHtml.includes('>Lampiran<'));
  assert.ok(ndHtml.includes('>Hal<'));
  assert.ok(ndHtml.includes('>Tanggal<'));
  assert.ok(ndHtml.includes('30 November 2026'));
  // Pada laporan ringkas tanggal hanya di kepala, tidak diduplikasi "Jakarta, ..." di kaki TTD
  assert.ok(!ndHtml.includes('Jakarta, 30 November 2026'));

  // Jika findings kosong, laporan tidak menampilkan bagian kosong pengisi
  const ndNoFindings = NDPrint.buildHtml({
    periodeLabel: 'November 2026',
    summaryRows: [{ indikator: 'Pagu', capaian: 'Rp 24.000.000.000', keterangan: 'TA 2026' }],
    findings: []
  }, { docType: 'laporan_ringkas', tanggal: '2026-11-30' });
  assert.ok(!ndNoFindings.includes('Catatan Pelaksanaan'));

  const lapHtml = NDPrint.buildHtml({
    defaultJudulLaporan: 'REALISASI ANGGARAN DIREKTORAT PENGENDALIAN OPERASI ARMADA',
    periodeLabel: 'November 2026',
    sumberLabel: 'SIKAP',
    summaryRows: [{ indikator: 'Pagu', capaian: 'Rp 24.000.000.000', keterangan: 'TA 2026' }]
  }, {
    docType: 'laporan',
    tanggal: '2026-11-30',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Haryo Prakoso'
  });

  assert.ok(lapHtml.includes('>LAPORAN<'));
  assert.ok(lapHtml.includes('A. PENDAHULUAN'));
  assert.ok(lapHtml.includes('B. MATERI LAPORAN'));
  assert.ok(lapHtml.includes('C. SIMPULAN'));
  assert.ok(!lapHtml.includes('HAL YANG MEMERLUKAN PERHATIAN'));
  assert.ok(lapHtml.includes('D. PENUTUP'));
  assert.ok(lapHtml.includes('Jakarta, 30 November 2026'));
});

test('4. Kalkulasi baris JUMLAH otomatis akurat tanpa NaN pada tabel finansial & kuantitas', () => {
  const html = NDPrint.buildHtml({
    periodeLabel: 'Juni 2026',
    inlineTables: [{
      title: 'Daftar Paket Pengadaan',
      columns: [
        { key: 'paket', label: 'Nama Paket', type: 'text' },
        { key: 'pagu', label: 'Pagu', type: 'rp', align: 'right' },
        { key: 'kontrak', label: 'Nilai Kontrak', type: 'rp', align: 'right' }
      ],
      rows: [
        { paket: 'Pengadaan BBM Kapal', pagu: 500000000, kontrak: 475000000 },
        { paket: 'Pemeliharaan Mesin', pagu: 300000000, kontrak: null },
        { paket: 'Perlengkapan Keselamatan', pagu: 200000000, kontrak: 195000000 }
      ],
      sumKeys: ['pagu', 'kontrak']
    }]
  }, { tanggal: '2026-06-14' });

  assert.ok(html.includes('class="nd-total-row"'));
  assert.ok(html.includes('>JUMLAH<'));
  assert.ok(html.includes('Rp 1.000.000.000'));
  assert.ok(html.includes('Rp 670.000.000'));
  assert.ok(!html.includes('NaN'));
});

test('5. Tabel lebar >= 7 kolom otomatis dipisah menjadi LAMPIRAN I lanskap dengan kolom No.', () => {
  const wideCols = [
    { key: 'bulan', label: 'Bulan', type: 'text' },
    { key: 'sp2dReg', label: 'SP2D Reguler', type: 'rp' },
    { key: 'sp2dAbt', label: 'SP2D ABT', type: 'rp' },
    { key: 'akrReg', label: 'Akrual Reguler', type: 'rp' },
    { key: 'akrAbt', label: 'Akrual ABT', type: 'rp' },
    { key: 'kumSp2d', label: 'Kumulatif SP2D', type: 'rp' },
    { key: 'pctPagu', label: 'Serapan', type: 'pct' },
    { key: 'selisih', label: 'Akrual - SP2D', type: 'rp' }
  ];

  const html = NDPrint.buildHtml({
    periodeLabel: 'Juni 2026',
    appendices: [{
      title: 'Rekapitulasi Realisasi Bulanan TA 2026',
      columns: wideCols,
      rows: [{
        bulan: 'Juni 2026',
        sp2dReg: 100000000,
        sp2dAbt: 0,
        akrReg: 120000000,
        akrAbt: 0,
        kumSp2d: 500000000,
        pctPagu: 45.2,
        selisih: 20000000
      }],
      sumKeys: ['sp2dReg', 'akrReg'],
      landscape: true
    }]
  }, { tanggal: '2026-06-14', orientation: 'auto' });

  assert.ok(html.includes('class="nd-appendix is-land"'));
  assert.ok(html.includes('LAMPIRAN I LAPORAN'));
  assert.ok(!html.includes('NOTA DINAS'));
  assert.ok(!html.includes('NOMOR :'));
  assert.ok(html.includes('>1 (satu) berkas<'));
  assert.ok(html.includes('<th class="nd-col-no">No.</th>'));
  assert.ok(html.includes('45,2%'));

  const withNumApp = NDPrint.buildHtml({
    appendices: [{ title: 'Uji Nomor', columns: wideCols, rows: [{ bulan: 'Mei' }], landscape: true }]
  }, { tanggal: '2026-06-14', nomor: 'LP-07/DJPSDKP.3/VI/2026' });
  assert.ok(withNumApp.includes('LP-07/DJPSDKP.3/VI/2026'));

  const portOverride = NDPrint.buildHtml({
    appendices: [{ title: 'Uji Potret', columns: wideCols, rows: [{ bulan: 'Mei' }], landscape: true }]
  }, { orientation: 'portrait', tanggal: '2026-06-14' });
  assert.ok(portOverride.includes('class="nd-appendix"'));
  assert.ok(!portOverride.includes('class="nd-appendix is-land"'));
});

test('6. Nilai kosong -> -, nol undefined/NaN, nol enum mentah ALL_CAPS_UNDERSCORE, nol ikon sortir, nol PII, catatan satelit terputus', () => {
  const html = NDPrint.buildHtml({
    disconnectedSources: ['SIKAP', 'Sistik'],
    extraNotes: ['Data taktis armada bersumber dari rekapitulasi bawaan.'],
    inlineTables: [{
      title: 'Direktori Uji Kebersihan',
      columns: [
        { key: 'nama', label: 'Nama Lengkap \u25B2' },
        { key: 'nip', label: 'NIP' },
        { key: 'ukuranBaju', label: 'Ukuran Baju' },
        { key: 'kategori', label: 'Kategori' },
        { key: 'status', label: 'Status Kesiapan', type: 'badge' },
        { key: 'catatan', label: 'Catatan \u2195' },
        { key: 'hari', label: 'Sisa Masa', type: 'days' }
      ],
      rows: [{
        nama: '<b>Budi Santoso</b>',
        nip: '198801012015031001',
        ukuranBaju: 'XL',
        kategori: 'P3K_PARUH_WAKTU',
        status: { text: 'SIAP_PANGKALAN', tone: 'ok' },
        catatan: null,
        hari: -25
      }]
    }]
  }, { tanggal: '2026-06-14' });

  assert.ok(html.includes('>Budi Santoso<'));
  assert.ok(!html.includes('<b>'));
  assert.ok(!html.includes('198801012015031001'), 'NIP dari kolom PII tidak boleh tercetak');
  assert.ok(!html.includes('>XL<'), 'Ukuran baju PII tidak boleh tercetak');
  assert.ok(!html.includes('SIAP_PANGKALAN'), 'Token mentah harus terkonversi ke manusiawi');
  assert.ok(!html.includes('P3K_PARUH_WAKTU'), 'Token P3K_PARUH_WAKTU harus terkonversi ke manusiawi');
  assert.ok(html.includes('PPPK Paruh Waktu'));
  assert.ok(html.includes('Siap di Pangkalan'));
  assert.ok(html.includes('Lewat 25 hari'));
  assert.ok(!html.includes('\u25B2') && !html.includes('\u2195') && !html.includes('\u25BC'));
  assert.ok(!html.includes('NaN') && !html.includes('undefined'));
  assert.ok(html.includes('SIKAP, Sistik belum terhubung'));
});

test('7. Opsi stripTitle menghapus gelar & opsi TTE SRIKANDI merender ${ttd_pengirim}', () => {
  assert.equal(NDPrint._helpers.stripTitle('Ir. Haryo Prakoso, M.Si.'), 'Haryo Prakoso');
  assert.equal(NDPrint._helpers.stripTitle('Dr. Hj. Siti Aminah, S.Pi., M.M.'), 'Siti Aminah');

  const tteHtml = NDPrint.buildHtml({}, {
    docType: 'nota_dinas',
    tanggal: '2026-11-30',
    ttdMode: 'tte',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Ir. Haryo Prakoso, M.Si.',
    stripTitle: true,
    tembusan: '1. Sekretaris Ditjen PSDKP\n2. Arsip'
  });

  assert.ok(tteHtml.includes('${ttd_pengirim}'));
  assert.ok(tteHtml.includes('>Haryo Prakoso<'));
  assert.ok(!tteHtml.includes('Ir. Haryo Prakoso'));
  assert.ok(!tteHtml.includes('NIP '));
  assert.ok(tteHtml.includes('Direktur Pengendalian Operasi Armada,'));
  assert.ok(tteHtml.includes('Tembusan:'));
  assert.ok(tteHtml.includes('Sekretaris Ditjen PSDKP'));
});

test('8. Cakupan kustom & per divisi hanya menyertakan data yang dipilih (mis. Armada 34 kapal + 20 Pangkalan)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'html/Script_Print.html'), 'utf8');
  const m = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
  const sb = {
    console,
    APP_OV: {
      lastData: {
        periode: 'Juni 2026',
        satellites: {},
        headline: [{ label: 'Serapan SP2D', value: 64.8, unit: '%', sub: 'SIKAP' }],
        executiveGrid: [{ unit: 'Tata Usaha', satelit: 'SIKAP', indikatorKunci: 'SP2D', capaian: '64,8%', pembanding: '-', statusTeks: 'Data Terbaru' }],
        wppMap: {
          topWpp: [{ wpp: 'WPP 715', count: 6 }],
          fleetSummary: { total: 34, operasional: 26, siapPangkalan: 6, galangan: 2 },
          fleet: [
            { id: 'KP-ORCA-01', nama: 'KP. ORCA 01', kelasLabel: 'Kelas I', statusLabel: 'Operasional di Laut', wpp: '715', pangkalan: 'Pangkalan Tual', komandan: 'Kapten M. Ridwan', hariOperasi: 36 }
          ],
          pangkalan: [
            { id: 'UPT-JKT', nama: 'Pangkalan PSDKP Kelas I Jakarta', kelas: 'Kelas I', lokasi: 'Kota Administrasi Jakarta Utara', wpp: ['711', '712'], satwas: ['Cirebon'], jumlahKapal: 6 }
          ]
        }
      }
    }
  };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(m[1], sb, { filename: 'html/Script_Print.html' });

  const armSpec = sb.NDPrint._helpers.buildOverviewSpec(['armada_kapal', 'armada_pangkalan'], {});
  const armHtml = sb.NDPrint.buildHtml(armSpec, { docType: 'laporan_ringkas', tanggal: '2026-06-14' });
  assert.ok(armHtml.includes('KP. ORCA 01'));
  assert.ok(armHtml.includes('Pangkalan PSDKP Kelas I Jakarta'));
  assert.ok(!armHtml.includes('Ringkasan Kinerja Sumber Data Unit Kerja'), 'Tabel unit kerja tidak boleh ikut tercetak bila tidak dicentang');
  assert.ok(!armHtml.includes('Serapan SP2D'), 'Ringkasan anggaran tidak boleh ikut bila hanya Armada yang dipilih');
});

test('9. Kepatuhan Tata Naskah Dinas (Permen KP 13/2025 & ANRI 5/2021): A4/F4, margin 2/2/2.5/3 cm, & Arial 12pt', () => {
  const styleCss = fs.readFileSync(path.join(ROOT, 'html/Style.html'), 'utf8');
  const printBlockIdx = styleCss.indexOf('@media print');
  assert.ok(printBlockIdx !== -1, 'Style.html harus memiliki blok @media print');
  const printCss = styleCss.slice(printBlockIdx);

  assert.ok(/size:\s*210mm\s+297mm/i.test(printCss), 'Ukuran standar halaman harus A4 portrait (210mm 297mm)');
  assert.ok(/margin:\s*20mm\s+20mm\s+25mm\s+30mm/i.test(printCss), 'Margin A4 harus 2cm atas/kanan, 2,5cm bawah, 3cm kiri');
  assert.ok(/@page\s+nd-land\s*\{[\s\S]*?size:\s*297mm\s+210mm[\s\S]*?margin:\s*20mm\s+20mm\s+25mm\s+25mm/i.test(printCss));
  assert.ok(/@page\s+nd-f4\s*\{[\s\S]*?size:\s*215mm\s+330mm/i.test(printCss), 'Opsi F4/Folio 215x330mm harus tersedia');
  assert.ok(/body\s*>\s*:not\(#nd-print-root\)/.test(printCss), 'Elemen luar #nd-print-root (termasuk SVG) harus tersembunyi saat cetak');
  assert.ok(/table-layout:\s*fixed/i.test(printCss), 'Tabel cetak harus memakai table-layout: fixed agar Chrome tidak menyusutkan skala');
  assert.ok(/font-family:\s*Arial,\s*Helvetica,\s*sans-serif\s*!important;[\s\S]*?font-size:\s*12pt\s*!important/i.test(printCss), 'Teks isi cetak harus Arial 12pt');

  const f4Html = NDPrint.buildHtml({}, { paperSize: 'f4', tanggal: '2026-06-14' });
  assert.ok(f4Html.includes('class="nd-doc is-f4"'));

  assert.equal(NDPrint._helpers.humanPeriode('Periode 2026-12-W01'), 'Periode Minggu 1 Desember 2026');

  const appCols = [
    { key: 'periode', label: 'Periode' },
    { key: 'a', label: 'A', fmt: 'rp' },
    { key: 'b', label: 'B', fmt: 'rp' },
    { key: 'c', label: 'C', fmt: 'rp' },
    { key: 'd', label: 'D', fmt: 'rp' },
    { key: 'e', label: 'E', fmt: 'rp' },
    { key: 'catatan', label: 'Catatan' },
    { key: 'dikirim', label: 'Dikirim' }
  ];
  const lamHtml = NDPrint.buildHtml({
    appendices: [{ title: 'Laporan Mingguan', landscape: true, columns: appCols, rows: [{ periode: '2026-12-W01', a: 1000, b: 0, c: 1000, d: 0, e: 5000, catatan: '-', dikirim: '3 Des 2026' }] }]
  }, { docType: 'laporan_ringkas', lampiran: '-', tanggal: '2026-12-03', includeAppendices: true });
  assert.ok(lamHtml.includes('1 (satu) berkas'), 'Lampiran tidak boleh tertulis "-" ketika terdapat lampiran');
  assert.ok(lamHtml.includes('<colgroup>'), 'Tabel cetak harus memiliki <colgroup> eksplisit');
  assert.ok(lamHtml.includes('class="nd-tbl is-dense"'), 'Lampiran lanskap >= 8 kolom harus memakai class is-dense');
});

test('10. Dukungan delegasi penandatangan (a.n. / u.b.), kota surat, dan kustomisasi kop surat', () => {
  const anHtml = NDPrint.buildHtml({}, {
    docType: 'laporan',
    tanggal: '2026-11-30',
    delegasiMode: 'AN',
    kotaSurat: 'Bitung',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Haryo Prakoso',
    ttdNip: '197501012000031001'
  });
  assert.ok(anHtml.includes('a.n.'));
  assert.ok(anHtml.includes('Direktur Jenderal Pengawasan'));
  assert.ok(anHtml.includes('Bitung, 30 November 2026'));
  assert.ok(anHtml.includes('NIP 197501012000031001'));

  const ubHtml = NDPrint.buildHtml({}, {
    docType: 'laporan_ringkas',
    tanggal: '2026-11-30',
    delegasiMode: 'UB',
    ttdJabatan: 'Kepala Subbagian Tata Usaha',
    ttdNama: 'Budi Santoso',
    kopKementerian: 'KEMENTERIAN KELAUTAN DAN PERIKANAN RI',
    kopAlamat: 'JALAN MEDAN MERDEKA TIMUR NO 16\nLAMAN www.kkp.go.id'
  });
  assert.ok(ubHtml.includes('u.b.'));
  assert.ok(ubHtml.includes('KEMENTERIAN KELAUTAN DAN PERIKANAN RI'));
  assert.ok(ubHtml.includes('JALAN MEDAN MERDEKA TIMUR NO 16'));
});
