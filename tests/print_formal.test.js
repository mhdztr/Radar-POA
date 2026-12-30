/**
 * tests/print_formal.test.js
 * Unit & integration tests — Sistem Cetak Naskah Dinas Resmi (Permen KP 13/2025, selaras SIKAP).
 * Menguji NDPrint.buildHtml & helper di html/Script_Print.html dalam Node VM:
 * - Halaman 1 murni surat/nota pengantar laporan + TTD (+ Tembusan opsional), tanpa tabel/grafik/data laporan
 * - Isi laporan sebenarnya diletakkan di Lampiran + ditutup TTD lagi pada setiap lampiran
 * - Aturan kop, logo KKP 36mm, margin 18/20/20/20mm, tipografi Arial 12pt, & blok TTD 44%/56% identik SIKAP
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

function splitMainAndAppendices(html) {
  const mainMatch = html.match(/<section class="nd-main-page">([\s\S]*?)<\/section>/);
  assert.ok(mainMatch, 'Harus memiliki <section class="nd-main-page">');
  const appMatches = [...html.matchAll(/<section class="nd-appendix[^"]*">([\s\S]*?)<\/section>/g)];
  return {
    mainPage: mainMatch[1],
    appendices: appMatches.map((m) => ({ full: m[0], inner: m[1] }))
  };
}

const NDPrint = loadNDPrint();

test('1. Aturan Kop SIKAP: Nota Dinas internal TANPA logo & TANPA alamat (hitam); Surat Dinas PAKAI logo KKP 36mm + alamat + teks biru', () => {
  const nodinHtml = NDPrint.buildHtml({
    defaultHal: 'Laporan Realisasi Anggaran Periode Juni 2026',
    periodeLabel: 'Juni 2026',
    summaryRows: [{ indikator: 'Realisasi SP2D', capaian: 'Rp 12.500.000.000', keterangan: '52,1% pagu' }]
  }, {
    docType: 'nota_dinas',
    tanggal: '2026-06-14',
    withLogo: true
  });

  const { mainPage: nodinMain } = splitMainAndAppendices(nodinHtml);
  assert.ok(nodinMain.includes('class="nd-kop-internal"'), 'Nota Dinas wajib memakai kop internal SIKAP');
  assert.ok(!nodinMain.includes('class="nd-kop-logo"'), 'Nota Dinas internal tidak boleh menampilkan logo KKP');
  assert.ok(!nodinMain.includes('JALAN MEDAN MERDEKA TIMUR'), 'Nota Dinas internal tidak boleh menampilkan alamat kop');
  assert.ok(nodinMain.includes('KEMENTERIAN KELAUTAN DAN PERIKANAN'));
  assert.ok(nodinMain.includes('DIREKTORAT JENDERAL PENGAWASAN'));
  assert.ok(nodinMain.includes('SUMBER DAYA KELAUTAN DAN PERIKANAN'));

  const suratHtml = NDPrint.buildHtml({
    defaultHal: 'Laporan Realisasi Anggaran Periode Juni 2026',
    periodeLabel: 'Juni 2026',
    summaryRows: [{ indikator: 'Realisasi SP2D', capaian: 'Rp 12.500.000.000', keterangan: '52,1% pagu' }]
  }, {
    docType: 'surat_dinas',
    tanggal: '2026-06-14',
    withLogo: true
  });

  const { mainPage: suratMain } = splitMainAndAppendices(suratHtml);
  assert.ok(suratMain.includes('class="nd-kop is-with-logo"'), 'Surat Dinas wajib memakai kop berlogo KKP SIKAP');
  assert.ok(suratMain.includes('class="nd-kop-logo"'), 'Surat Dinas wajib merender img logo KKP');
  assert.ok(suratMain.includes('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACSCAIAAABNH1bc'), 'Logo wajib menggunakan data URI Logo KKP identik SIKAP');
  assert.ok(suratMain.includes('JALAN MEDAN MERDEKA TIMUR NOMOR 16'));
  assert.ok(suratMain.includes('JAKARTA 10110 KOTAK POS 4130 JKP 10041'));
  assert.ok(suratMain.includes('TELEPON (021) 3519070 (LACAK), FAKSIMILE (021) 3520346'));
  assert.ok(suratMain.includes('www.kkp.go.id'));
  assert.ok(suratMain.includes('ditjenpsdkp@kkp.go.id'));

  const suratNoLogo = NDPrint.buildHtml({ summaryRows: [] }, { docType: 'surat_dinas', withLogo: false, tanggal: '2026-06-14' });
  assert.ok(suratNoLogo.includes('class="nd-kop is-centered"'));
  assert.ok(!suratNoLogo.includes('class="nd-kop-logo"'));
});

test('2. Halaman 1 BERSIH hanya pengantar laporan + TTD; seluruh isi laporan ada di Lampiran + TTD lagi', () => {
  const html = NDPrint.buildHtml({
    defaultHal: 'Laporan Realisasi Anggaran Periode 2026-W24',
    periodeLabel: '2026-W24',
    sumberLabel: 'SIKAP',
    summaryRows: [{ indikator: 'Pagu', capaian: 'Rp 24.000.000.000', keterangan: 'TA 2026' }],
    findings: [{ tone: 'warn', text: 'serapan anggaran masih di bawah target triwulanan' }],
    charts: [{ title: 'Tren Realisasi', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }],
    inlineTables: [{
      title: 'Ringkasan Unit Kerja',
      columns: [{ key: 'unit', label: 'Unit' }, { key: 'nilai', label: 'Nilai', fmt: 'rp' }],
      rows: [{ unit: 'Tata Usaha', nilai: 500000000 }]
    }]
  }, {
    docType: 'nota_dinas',
    tanggal: '2026-11-30',
    dari: 'Sub Bagian Tata Usaha',
    hal: 'Laporan Realisasi Anggaran Periode 2026-W24',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Haryo Prakoso'
  });

  const { mainPage, appendices } = splitMainAndAppendices(html);

  // Halaman 1: Nota Dinas pengantar + TTD saja, TANPA isi laporan
  assert.ok(mainPage.includes('>NOTA DINAS<'));
  assert.ok(mainPage.includes('>Yth.<'));
  assert.ok(mainPage.includes('Direktur Pengendalian Operasi Armada, Teuku Elvitrasyah, S.H., M.M.'), 'Tujuan default laporan harus Direktur POA, Teuku Elvitrasyah, S.H., M.M.');
  assert.ok(!mainPage.includes('Direktur Jenderal Pengawasan Sumber Daya Kelautan dan Perikanan'), 'Tujuan default laporan tidak boleh ke Dirjen');
  assert.ok(mainPage.includes('>Dari<'));
  assert.ok(mainPage.includes('>Lampiran<'));
  assert.ok(mainPage.includes('1 (satu) berkas'));
  assert.ok(mainPage.includes('>Hal<'));
  assert.ok(mainPage.includes('>Tanggal<'));
  assert.ok(mainPage.includes('30 November 2026'));
  assert.ok(mainPage.includes('sebagaimana terlampir'));
  assert.ok(mainPage.includes('class="nd-ttd-tbl"'), 'Halaman 1 wajib memiliki blok TTD');
  assert.ok(mainPage.includes('Haryo Prakoso'));
  assert.ok(!mainPage.includes('class="nd-tbl"'), 'Halaman 1 dilarang berisi tabel laporan');
  assert.ok(!mainPage.includes('class="nd-chart-img"'), 'Halaman 1 dilarang berisi grafik');
  assert.ok(!mainPage.includes('Ringkasan Capaian'), 'Halaman 1 dilarang berisi Ringkasan Capaian');
  assert.ok(!mainPage.includes('Catatan Pelaksanaan'), 'Halaman 1 dilarang berisi Catatan Pelaksanaan');
  assert.ok(!mainPage.includes('2026-W24'), 'Kode minggu mentah tidak boleh muncul');

  // Halaman 2 (Lampiran): isi laporan sebenarnya + TTD lagi
  assert.equal(appendices.length, 1);
  const app = appendices[0].inner;
  assert.ok(app.includes('class="nd-app-head-tbl"'), 'Lampiran wajib memiliki header kanan atas 44%/56% SIKAP');
  assert.ok(app.includes('Lampiran Nota Dinas'));
  assert.ok(app.includes('30 November 2026'));
  assert.ok(app.includes('Ringkasan Capaian'));
  assert.ok(app.includes('Catatan Pelaksanaan'));
  assert.ok(app.includes('class="nd-chart-img"'));
  assert.ok(app.includes('Ringkasan Unit Kerja'));
  assert.ok(app.includes('class="nd-ttd-tbl"'), 'Lampiran wajib ditutup blok TTD lagi');
  assert.ok(app.includes('Haryo Prakoso'));
});

test('3. Format Nomor opsional (SIKAP: NOMOR tanpa titik dua) & Surat Dinas layout (Nomor/Tanggal kanan, Sifat, Yth./di Tempat)', () => {
  assert.equal(NDPrint._helpers.defaultNumber('2026-06-14', ''), '');
  assert.equal(NDPrint._helpers.defaultNumber('2026-11-30', 'B.042/DJPSDKP.3/TU.210/XI/2026'), 'B.042/DJPSDKP.3/TU.210/XI/2026');

  const noNumNodin = NDPrint.buildHtml({}, { tanggal: '2026-06-14', docType: 'nota_dinas' });
  assert.ok(!noNumNodin.includes('NOMOR '), 'Baris NOMOR tidak muncul di Nota Dinas bila kosong');

  const withNumNodin = NDPrint.buildHtml({}, { tanggal: '2026-06-14', docType: 'nota_dinas', nomor: 'B.042/DJPSDKP.3/TU.210/VI/2026' });
  assert.ok(withNumNodin.includes('NOMOR B.042/DJPSDKP.3/TU.210/VI/2026'), 'Format Nota Dinas SIKAP memakai NOMOR tanpa titik dua');
  assert.ok(!withNumNodin.includes('NOMOR :'));

  const suratHtml = NDPrint.buildHtml({
    periodeLabel: 'November 2026',
    summaryRows: [{ indikator: 'Pagu', capaian: 'Rp 24.000.000.000', keterangan: 'TA 2026' }]
  }, {
    docType: 'surat_dinas',
    nomor: 'B.010/DJPSDKP.3/PW.340/XI/2026',
    sifat: 'Penting',
    tanggal: '2026-11-30',
    yth: 'Kepala Pangkalan PSDKP Batam',
    alamatTujuan: 'Batam',
    ttdNama: 'Haryo Prakoso'
  });
  const { mainPage, appendices } = splitMainAndAppendices(suratHtml);
  assert.ok(mainPage.includes('class="nd-surat-meta-tbl"'));
  assert.ok(mainPage.includes('B.010/DJPSDKP.3/PW.340/XI/2026'));
  assert.ok(mainPage.includes('Penting'));
  assert.ok(mainPage.includes('Yth. Kepala Pangkalan PSDKP Batam'));
  assert.ok(mainPage.includes('di Batam'));
  assert.ok(!mainPage.includes('>NOTA DINAS<'));
  assert.ok(appendices[0].inner.includes('Lampiran Surat Dinas'));
  assert.ok(appendices[0].inner.includes('B.010/DJPSDKP.3/PW.340/XI/2026'));
});

test('4. Mode Laporan Lengkap (A-D): Halaman 1 tetap pengantar bersih + TTD; A-D diletakkan di Lampiran + TTD lagi', () => {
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

  const { mainPage, appendices } = splitMainAndAppendices(lapHtml);
  assert.ok(!mainPage.includes('A. PENDAHULUAN'), 'A. PENDAHULUAN tidak boleh berada di halaman 1');
  assert.ok(mainPage.includes('class="nd-ttd-tbl"'));
  assert.equal(appendices.length, 1);
  assert.ok(appendices[0].inner.includes('A. PENDAHULUAN'));
  assert.ok(appendices[0].inner.includes('B. MATERI LAPORAN'));
  assert.ok(appendices[0].inner.includes('C. SIMPULAN'));
  assert.ok(appendices[0].inner.includes('D. PENUTUP'));
  assert.ok(appendices[0].inner.includes('class="nd-ttd-tbl"'));
});

test('5. Kalkulasi baris JUMLAH otomatis akurat tanpa NaN pada tabel finansial & kuantitas', () => {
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

test('6. Multi-lampiran: Lampiran I (isi utama) + Lampiran II (tabel lebar lanskap) masing-masing memiliki header & TTD', () => {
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
    summaryRows: [{ indikator: 'Serapan', capaian: '45,2%', keterangan: 'TA 2026' }],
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
  }, { tanggal: '2026-06-14', orientation: 'auto', nomor: 'B.007/DJPSDKP.3/KU.110/VI/2026', ttdNama: 'Haryo Prakoso' });

  const { mainPage, appendices } = splitMainAndAppendices(html);
  assert.ok(mainPage.includes('2 (dua) berkas'), 'Jumlah lampiran di Halaman 1 harus mencakup Lampiran I + Lampiran II');
  assert.ok(mainPage.includes('Lampiran I s.d. Lampiran II Nota Dinas ini'));
  assert.equal(appendices.length, 2);
  assert.ok(appendices[0].inner.includes('Lampiran I Nota Dinas'));
  assert.ok(appendices[0].inner.includes('class="nd-ttd-tbl"'));
  assert.ok(appendices[1].full.includes('class="nd-appendix is-land"'));
  assert.ok(appendices[1].inner.includes('Lampiran II Nota Dinas'));
  assert.ok(appendices[1].inner.includes('B.007/DJPSDKP.3/KU.110/VI/2026'));
  assert.ok(appendices[1].inner.includes('<th class="nd-col-no">No.</th>'));
  assert.ok(appendices[1].inner.includes('45,2%'));
  assert.ok(appendices[1].inner.includes('class="nd-ttd-tbl"'), 'Lampiran II lanskap wajib ditutup blok TTD juga');

  // Jika tidak ada ringkasan/body utama, tabel lebar langsung menjadi Lampiran tunggal (tanpa halaman kosong)
  const appOnlyHtml = NDPrint.buildHtml({
    appendices: [{ title: 'Uji Tunggal', columns: wideCols, rows: [{ bulan: 'Mei' }], landscape: true }]
  }, { tanggal: '2026-06-14', orientation: 'portrait' });
  const appOnly = splitMainAndAppendices(appOnlyHtml);
  assert.equal(appOnly.appendices.length, 1);
  assert.ok(appOnly.appendices[0].full.includes('class="nd-appendix"'));
  assert.ok(!appOnly.appendices[0].full.includes('is-land'));
});

test('7. Nilai kosong -> -, nol undefined/NaN, nol enum mentah, nol ikon sortir, nol PII, catatan sumber terputus di Lampiran', () => {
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

  const { mainPage, appendices } = splitMainAndAppendices(html);
  assert.ok(!mainPage.includes('Budi Santoso'));
  const app = appendices[0].inner;
  assert.ok(app.includes('>Budi Santoso<'));
  assert.ok(!app.includes('<b>'));
  assert.ok(!app.includes('198801012015031001'), 'NIP dari kolom PII tidak boleh tercetak');
  assert.ok(!app.includes('>XL<'), 'Ukuran baju PII tidak boleh tercetak');
  assert.ok(!app.includes('SIAP_PANGKALAN'));
  assert.ok(!app.includes('P3K_PARUH_WAKTU'));
  assert.ok(app.includes('PPPK Paruh Waktu'));
  assert.ok(app.includes('Siap di Pangkalan'));
  assert.ok(app.includes('Lewat 25 hari'));
  assert.ok(!html.includes('\u25B2') && !html.includes('\u2195') && !html.includes('\u25BC'));
  assert.ok(!html.includes('NaN') && !html.includes('undefined'));
  assert.ok(app.includes('SIKAP, Sistik belum terhubung'));
});

test('8. stripTitle, TTE SRIKANDI (${ttd_pengirim}), Tembusan SIKAP (1 item tanpa nomor, >=2 pakai ol), & delegasi a.n./u.b.', () => {
  assert.equal(NDPrint._helpers.stripTitle('Ir. Haryo Prakoso, M.Si.'), 'Haryo Prakoso');
  assert.equal(NDPrint._helpers.stripTitle('Dr. Hj. Siti Aminah, S.Pi., M.M.'), 'Siti Aminah');

  const singleTemb = NDPrint.buildHtml({}, {
    docType: 'nota_dinas',
    tanggal: '2026-11-30',
    ttdMode: 'tte',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Ir. Haryo Prakoso, M.Si.',
    stripTitle: true,
    tembusan: 'Arsip'
  });
  assert.ok(singleTemb.includes('${ttd_pengirim}'));
  assert.ok(singleTemb.includes('>Haryo Prakoso<'));
  assert.ok(!singleTemb.includes('Ir. Haryo Prakoso'));
  assert.ok(singleTemb.includes('Tembusan:'));
  assert.ok(singleTemb.includes('<div>Arsip</div>'), 'Tembusan 1 item mengikuti SIKAP tanpa daftar bernomor');
  assert.ok(!singleTemb.includes('<ol class="nd-tembusan-ol">'));

  const multiTemb = NDPrint.buildHtml({}, {
    docType: 'nota_dinas',
    tanggal: '2026-11-30',
    delegasiMode: 'AN',
    ttdJabatan: 'Direktur Pengendalian Operasi Armada',
    ttdNama: 'Haryo Prakoso',
    ttdNip: '197501012000031001',
    tembusan: '1. Sekretaris Ditjen PSDKP\n2. Arsip'
  });
  assert.ok(multiTemb.includes('a.n.'));
  assert.ok(multiTemb.includes('NIP 197501012000031001'));
  assert.ok(multiTemb.includes('<ol class="nd-tembusan-ol"><li>Sekretaris Ditjen PSDKP</li><li>Arsip</li></ol>'));

  const ubHtml = NDPrint.buildHtml({}, {
    docType: 'surat_dinas',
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

test('9. Cakupan kustom & per divisi hanya menyertakan data yang dipilih di Lampiran (mis. Armada 34 kapal + 20 Pangkalan)', () => {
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
  const armHtml = sb.NDPrint.buildHtml(armSpec, { docType: 'nota_dinas', tanggal: '2026-06-14' });
  const { mainPage, appendices } = splitMainAndAppendices(armHtml);
  assert.ok(!mainPage.includes('KP. ORCA 01'), 'Daftar kapal tidak boleh di halaman 1');
  const allAppText = appendices.map((a) => a.inner).join('\n');
  assert.ok(allAppText.includes('KP. ORCA 01'));
  assert.ok(allAppText.includes('Pangkalan PSDKP Kelas I Jakarta'));
  assert.ok(!armHtml.includes('Ringkasan Kinerja Sumber Data Unit Kerja'));
  assert.ok(!armHtml.includes('Serapan SP2D'));
});

test('10. Kepatuhan CSS Cetak SIKAP (DOCX A4 18/20/20/20mm, Logo 36mm, Arial 12pt, nama TTD non-bold, & 44%/56% TTD/Lampiran)', () => {
  const styleCss = fs.readFileSync(path.join(ROOT, 'html/Style.html'), 'utf8');
  const printBlockIdx = styleCss.indexOf('@media print');
  assert.ok(printBlockIdx !== -1, 'Style.html harus memiliki blok @media print');
  const printCss = styleCss.slice(printBlockIdx);

  assert.ok(/size:\s*210mm\s+297mm/i.test(printCss), 'Ukuran standar halaman harus A4 portrait (210mm 297mm)');
  assert.ok(/margin:\s*14mm\s+14mm\s+20mm\s+14mm/i.test(printCss), '@page margin 14/14/20/14mm + padding 4/6/0/6mm = tepat 18/20/20/20mm SIKAP');
  assert.ok(/padding:\s*4mm\s+6mm\s+0\s+6mm/i.test(printCss));
  assert.ok(/\.nd-kop-logo\s*\{[\s\S]*?height:\s*36mm/i.test(printCss), 'Logo KKP wajib setinggi 36mm seperti SIKAP');
  assert.ok(/\.nd-ttd-spacer\s*\{[\s\S]*?width:\s*44%/i.test(printCss), 'Blok TTD wajib memakai rasio 44%/56% seperti SIKAP');
  assert.ok(/\.nd-ttd-name\s*\{[\s\S]*?font-weight:\s*400/i.test(printCss), 'Nama penandatangan wajib regular (400) seperti SIKAP');
  assert.ok(/\.nd-app-spacer\s*\{[\s\S]*?width:\s*44%/i.test(printCss), 'Header Lampiran wajib memakai rasio 44%/56% seperti SIKAP');
  assert.ok(/@page\s+nd-f4\s*\{[\s\S]*?size:\s*215mm\s+330mm/i.test(printCss), 'Opsi F4/Folio 215x330mm harus tersedia');
  assert.ok(/body\s*>\s*:not\(#nd-print-root\)/.test(printCss));
  assert.ok(/table-layout:\s*fixed/i.test(printCss));
  assert.ok(/font-family:\s*Arial,\s*Helvetica,\s*sans-serif\s*!important;[\s\S]*?font-size:\s*12pt\s*!important/i.test(printCss));

  const f4Html = NDPrint.buildHtml({}, { paperSize: 'f4', tanggal: '2026-06-14' });
  assert.ok(f4Html.includes('class="nd-doc is-f4"'));
  assert.equal(NDPrint._helpers.humanPeriode('Periode 2026-12-W01'), 'Periode Minggu 1 Desember 2026');
});
