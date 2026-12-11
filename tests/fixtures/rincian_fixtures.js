/**
 * tests/fixtures/rincian_fixtures.js
 * Fixture deterministik untuk unit test & visual audit Fase 8 (Rincian Data).
 */

function _pad2(n) {
  return n < 10 ? '0' + n : String(n);
}

function _fmtYmd(d) {
  return d.getFullYear() + '-' + _pad2(d.getMonth() + 1) + '-' + _pad2(d.getDate());
}

function _addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function buildRincianSheets(todayInput) {
  const today = todayInput ? new Date(todayInput.getTime()) : new Date('2026-06-14T09:00:00+07:00');

  // 1. TX_TataUsaha — 26 baris aktif Jan-Jun 2026 (skip 2026-06-W01 agar ada minggu kosong), 1 revisi pagu Apr, + 1 SUPERSEDED
  const tuSlots = [
    { ts: '2026-01-05T10:00:00+07:00', per: '2026-01-W01', pReg: 100000000000, pAbt: 15000000000, sReg: 1800000000, sAbt: 200000000, aReg: 2000000000, aAbt: 250000000, cat: '' },
    { ts: '2026-01-12T10:00:00+07:00', per: '2026-01-W02', pReg: 100000000000, pAbt: 15000000000, sReg: 1900000000, sAbt: 200000000, aReg: 2100000000, aAbt: 250000000, cat: '' },
    { ts: '2026-01-19T10:00:00+07:00', per: '2026-01-W03', pReg: 100000000000, pAbt: 15000000000, sReg: 1850000000, sAbt: 250000000, aReg: 2050000000, aAbt: 300000000, cat: '' },
    { ts: '2026-01-26T10:00:00+07:00', per: '2026-01-W04', pReg: 100000000000, pAbt: 15000000000, sReg: 1750000000, sAbt: 250000000, aReg: 1900000000, aAbt: 250000000, cat: '' },
    { ts: '2026-01-30T10:00:00+07:00', per: '2026-01-W05', pReg: 100000000000, pAbt: 15000000000, sReg: 800000000,  sAbt: 100000000, aReg: 900000000,  aAbt: 150000000, cat: '' },
    { ts: '2026-02-04T10:00:00+07:00', per: '2026-02-W01', pReg: 100000000000, pAbt: 15000000000, sReg: 2600000000, sAbt: 400000000, aReg: 2900000000, aAbt: 450000000, cat: '' },
    { ts: '2026-02-11T10:00:00+07:00', per: '2026-02-W02', pReg: 100000000000, pAbt: 15000000000, sReg: 2700000000, sAbt: 400000000, aReg: 3000000000, aAbt: 450000000, cat: '' },
    { ts: '2026-02-18T10:00:00+07:00', per: '2026-02-W03', pReg: 100000000000, pAbt: 15000000000, sReg: 2650000000, sAbt: 450000000, aReg: 2950000000, aAbt: 500000000, cat: '' },
    { ts: '2026-02-25T10:00:00+07:00', per: '2026-02-W04', pReg: 100000000000, pAbt: 15000000000, sReg: 2700000000, sAbt: 500000000, aReg: 2900000000, aAbt: 550000000, cat: '' },
    { ts: '2026-03-04T10:00:00+07:00', per: '2026-03-W01', pReg: 100000000000, pAbt: 15000000000, sReg: 2500000000, sAbt: 400000000, aReg: 2800000000, aAbt: 450000000, cat: '' },
    { ts: '2026-03-11T10:00:00+07:00', per: '2026-03-W02', pReg: 100000000000, pAbt: 15000000000, sReg: 2600000000, sAbt: 400000000, aReg: 2900000000, aAbt: 450000000, cat: '' },
    { ts: '2026-03-18T10:00:00+07:00', per: '2026-03-W03', pReg: 100000000000, pAbt: 15000000000, sReg: 2650000000, sAbt: 450000000, aReg: 3000000000, aAbt: 500000000, cat: '' },
    { ts: '2026-03-25T10:00:00+07:00', per: '2026-03-W04', pReg: 100000000000, pAbt: 15000000000, sReg: 2700000000, sAbt: 450000000, aReg: 3100000000, aAbt: 500000000, cat: '' },
    { ts: '2026-03-30T10:00:00+07:00', per: '2026-03-W05', pReg: 100000000000, pAbt: 15000000000, sReg: 2250000000, sAbt: 500000000, aReg: 2400000000, aAbt: 550000000, cat: '' },
    { ts: '2026-04-06T10:00:00+07:00', per: '2026-04-W01', pReg: 108400000000, pAbt: 20000000000, sReg: 2600000000, sAbt: 450000000, aReg: 2950000000, aAbt: 550000000, cat: 'Revisi DIPA Ke-2' },
    { ts: '2026-04-13T10:00:00+07:00', per: '2026-04-W02', pReg: 108400000000, pAbt: 20000000000, sReg: 2650000000, sAbt: 500000000, aReg: 3000000000, aAbt: 550000000, cat: '' },
    { ts: '2026-04-20T10:00:00+07:00', per: '2026-04-W03', pReg: 108400000000, pAbt: 20000000000, sReg: 2700000000, sAbt: 500000000, aReg: 3100000000, aAbt: 600000000, cat: '' },
    { ts: '2026-04-27T10:00:00+07:00', per: '2026-04-W04', pReg: 108400000000, pAbt: 20000000000, sReg: 2700000000, sAbt: 500000000, aReg: 3200000000, aAbt: 600000000, cat: '' },
    { ts: '2026-04-30T10:00:00+07:00', per: '2026-04-W05', pReg: 108400000000, pAbt: 20000000000, sReg: 2000000000, sAbt: 500000000, aReg: 2450000000, aAbt: 550000000, cat: '' },
    { ts: '2026-05-05T10:00:00+07:00', per: '2026-05-W01', pReg: 108400000000, pAbt: 20000000000, sReg: 2750000000, sAbt: 550000000, aReg: 3200000000, aAbt: 650000000, cat: '' },
    { ts: '2026-05-12T10:00:00+07:00', per: '2026-05-W02', pReg: 108400000000, pAbt: 20000000000, sReg: 2800000000, sAbt: 550000000, aReg: 3300000000, aAbt: 650000000, cat: '' },
    { ts: '2026-05-19T10:00:00+07:00', per: '2026-05-W03', pReg: 108400000000, pAbt: 20000000000, sReg: 2850000000, sAbt: 600000000, aReg: 3350000000, aAbt: 700000000, cat: '' },
    { ts: '2026-05-26T10:00:00+07:00', per: '2026-05-W04', pReg: 108400000000, pAbt: 20000000000, sReg: 2900000000, sAbt: 600000000, aReg: 3400000000, aAbt: 700000000, cat: '' },
    { ts: '2026-05-30T10:00:00+07:00', per: '2026-05-W05', pReg: 108400000000, pAbt: 20000000000, sReg: 2100000000, sAbt: 500000000, aReg: 2600000000, aAbt: 550000000, cat: '' },
    // Sengaja skip 2026-06-W01 agar terdeteksi minggu belum melapor; 2 laporan di W02 agar total 26 baris (uji paginasi 25)
    { ts: '2026-06-10T10:00:00+07:00', per: '2026-06-W02', pReg: 108400000000, pAbt: 20000000000, sReg: 6500000000, sAbt: 1500000000, aReg: 8500000000, aAbt: 2100000000, cat: '' },
    { ts: '2026-06-13T16:00:00+07:00', per: '2026-06-W02', pReg: 108400000000, pAbt: 20000000000, sReg: 6900000000, sAbt: 1500000000, aReg: 9200000000, aAbt: 2100000000, cat: '' }
  ];

  const txTataUsaha = tuSlots.map((s, i) => ({
    RowID: `TU-2026-${String(i + 1).padStart(5, '0')}`,
    DivisiID: 'DIV-TU',
    Periode: s.per,
    SubmittedBy: 'USR-TU-01',
    Timestamp: s.ts,
    Status: 'ACTIVE',
    PaguReguler: s.pReg,
    PaguABT: s.pAbt,
    RealisasiSP2D_Minggu: s.sReg + s.sAbt,
    RealisasiAkrual_Minggu: s.aReg + s.aAbt,
    RealisasiSP2D_Reguler_Minggu: s.sReg,
    RealisasiSP2D_ABT_Minggu: s.sAbt,
    RealisasiAkrual_Reguler_Minggu: s.aReg,
    RealisasiAkrual_ABT_Minggu: s.aAbt,
    CatatanRevisiPagu: s.cat
  }));
  // Kontrol SUPERSEDED
  txTataUsaha.push({
    RowID: 'TU-2026-99999', DivisiID: 'DIV-TU', Periode: '2026-06-W02', SubmittedBy: 'USR-TU-01',
    Timestamp: '2026-06-11T09:00:00+07:00', Status: 'SUPERSEDED',
    PaguReguler: 108400000000, PaguABT: 20000000000,
    RealisasiSP2D_Reguler_Minggu: 99000000000, RealisasiSP2D_ABT_Minggu: 0,
    RealisasiAkrual_Reguler_Minggu: 99000000000, RealisasiAkrual_ABT_Minggu: 0
  });

  // 2. Master_Paket (10) & TX_Paket_Progres (34 aktif + 1 SUPERSEDED)
  const masterPaket = [
    { PaketID: 'PKT-2026-001', NamaPaket: 'Pemeliharaan Radar Navigasi Armada', DivisiID: 'DIV-RAWAT', TahunAnggaran: 2026, PaguAnggaran: 1500000000, JenisPengadaan: 'JASA_LAINNYA' },
    { PaketID: 'PKT-2026-002', NamaPaket: 'Pengadaan Suku Cadang Mesin Utama', DivisiID: 'DIV-LOG', TahunAnggaran: 2026, PaguAnggaran: 4200000000, JenisPengadaan: 'BARANG' },
    { PaketID: 'PKT-2026-003', NamaPaket: 'Docking Tahunan Kapal Kelas II', DivisiID: 'DIV-RAWAT', TahunAnggaran: 2026, PaguAnggaran: 6800000000, JenisPengadaan: 'JASA_LAINNYA' },
    { PaketID: 'PKT-2026-004', NamaPaket: 'Pengadaan Perangkat Komunikasi VSAT', DivisiID: 'DIV-PANTAU', TahunAnggaran: 2026, PaguAnggaran: 2100000000, JenisPengadaan: 'BARANG' },
    { PaketID: 'PKT-2026-005', NamaPaket: 'Rehabilitasi Dermaga Pangkalan Bitung', DivisiID: 'DIV-TU', TahunAnggaran: 2026, PaguAnggaran: 5400000000, JenisPengadaan: 'KONSTRUKSI' },
    { PaketID: 'PKT-2026-006', NamaPaket: 'Kajian Kelayakan Armada Pengawas', DivisiID: 'DIV-OPS', TahunAnggaran: 2026, PaguAnggaran: 850000000, JenisPengadaan: 'KONSULTANSI' },
    { PaketID: 'PKT-2026-007', NamaPaket: 'Pengadaan Perlengkapan Keselamatan Laut', DivisiID: 'DIV-AWAK', TahunAnggaran: 2026, PaguAnggaran: 1900000000, JenisPengadaan: 'BARANG' },
    { PaketID: 'PKT-2026-008', NamaPaket: 'Pemeliharaan Generator Kapal Kelas I', DivisiID: 'DIV-RAWAT', TahunAnggaran: 2026, PaguAnggaran: 3100000000, JenisPengadaan: 'JASA_LAINNYA' },
    { PaketID: 'PKT-2026-009', NamaPaket: 'Kalibrasi Peralatan Deteksi Dini', DivisiID: 'DIV-INTEL', TahunAnggaran: 2026, PaguAnggaran: 750000000, JenisPengadaan: 'JASA_LAINNYA' },
    { PaketID: 'PKT-2026-010', NamaPaket: 'Pengadaan Perahu Karet Patroli Cepat', DivisiID: 'DIV-OPS', TahunAnggaran: 2026, PaguAnggaran: 2800000000, JenisPengadaan: 'BARANG' }
  ];

  const txPaketProgres = [];
  let pSeq = 1;
  const pktConfigs = [
    // PKT-001: deviasi 18 poin (fisik 78%, keu 60%)
    { id: 'PKT-2026-001', tahap: 'PELAKSANAAN', kontrak: 1400000000, rekanan: 'PT Bahari Nusantara', nomor: 'SPK/01/TU/II/2026', fisik: 78, keu: 840000000, kendala: 'Menunggu berita acara termin tahap ketiga' },
    { id: 'PKT-2026-002', tahap: 'PELAKSANAAN', kontrak: 3950000000, rekanan: 'PT Samudera Teknik', nomor: 'SPK/02/TU/III/2026', fisik: 65, keu: 2488500000, kendala: '' },
    { id: 'PKT-2026-003', tahap: 'PELAKSANAAN', kontrak: 6400000000, rekanan: 'PT Dok Perkapalan Timur', nomor: 'SPK/03/TU/III/2026', fisik: 52, keu: 3200000000, kendala: '' },
    { id: 'PKT-2026-004', tahap: 'BAST',        kontrak: 1980000000, rekanan: 'PT Satkom Maritim', nomor: 'SPK/04/TU/II/2026', fisik: 95, keu: 1841400000, kendala: '' },
    { id: 'PKT-2026-005', tahap: 'PEMILIHAN',   kontrak: 0, rekanan: '', nomor: '', fisik: 15, keu: 0, kendala: 'Evaluasi teknis penawaran ulang' },
    { id: 'PKT-2026-006', tahap: 'SELESAI',     kontrak: 810000000, rekanan: 'CV Konsultan Kelautan', nomor: 'SPK/06/TU/I/2026', fisik: 100, keu: 810000000, kendala: '' },
    { id: 'PKT-2026-007', tahap: 'KONTRAK',     kontrak: 1820000000, rekanan: 'PT Garda Laut Jaya', nomor: 'SPK/07/TU/V/2026', fisik: 25, keu: 455000000, kendala: '' },
    { id: 'PKT-2026-008', tahap: 'PELAKSANAAN', kontrak: 2950000000, rekanan: 'PT Daya Mesin Indo', nomor: 'SPK/08/TU/III/2026', fisik: 72, keu: 2065000000, kendala: '' },
    { id: 'PKT-2026-009', tahap: 'SELESAI',     kontrak: 720000000, rekanan: 'PT Instrumen Presisi', nomor: 'SPK/09/TU/II/2026', fisik: 100, keu: 720000000, kendala: '' },
    { id: 'PKT-2026-010', tahap: 'PELAKSANAAN', kontrak: 2650000000, rekanan: 'PT Lintas Gelombang', nomor: 'SPK/10/TU/IV/2026', fisik: 60, keu: 1590000000, kendala: '' }
  ];

  pktConfigs.forEach((c) => {
    const stages = [
      { ts: '2026-02-15T09:00:00+07:00', per: '2026-02-W03', th: 'PERSIAPAN', fs: 10, ku: 0, kn: '' },
      { ts: '2026-04-10T09:00:00+07:00', per: '2026-04-W02', th: c.tahap === 'PEMILIHAN' ? 'PERSIAPAN' : 'KONTRAK', fs: Math.min(25, c.fisik), ku: Math.round(c.keu * 0.25), kn: '' },
      { ts: '2026-06-12T09:00:00+07:00', per: '2026-06-W02', th: c.tahap, fs: c.fisik, ku: c.keu, kn: c.kendala }
    ];
    stages.forEach((st) => {
      txPaketProgres.push({
        RowID: `PKT-R-${String(pSeq++).padStart(4, '0')}`,
        DivisiID: 'DIV-TU',
        Periode: st.per,
        SubmittedBy: 'USR-TU-01',
        Timestamp: st.ts,
        Status: 'ACTIVE',
        PaketID: c.id,
        TahapPekerjaan: st.th,
        NilaiKontrak: st.th === 'PERSIAPAN' || st.th === 'PEMILIHAN' ? 0 : c.kontrak,
        RekananPenyedia: st.th === 'PERSIAPAN' || st.th === 'PEMILIHAN' ? '' : c.rekanan,
        NomorKontrak: st.th === 'PERSIAPAN' || st.th === 'PEMILIHAN' ? '' : c.nomor,
        ProgresFisikPct: st.fs,
        RealisasiKeuangan: st.ku,
        KendalaKeterangan: st.kn,
        EvidenceUrl: 'https://drive.google.com/file/d/1DEMO_PAKET/view'
      });
    });
  });
  txPaketProgres.push({
    RowID: 'PKT-R-9999', DivisiID: 'DIV-TU', Periode: '2026-06-W02', SubmittedBy: 'USR-TU-01',
    Timestamp: '2026-06-13T10:00:00+07:00', Status: 'SUPERSEDED',
    PaketID: 'PKT-2026-001', TahapPekerjaan: 'SELESAI', NilaiKontrak: 1400000000, ProgresFisikPct: 100, RealisasiKeuangan: 1400000000
  });

  // 3. Master Lokasi, Master Kategori, TX_BMN_Aset (60 aktif + 1 VOID), TX_BMN_Penghapusan (3)
  const masterLokasi = [
    { LokasiID: 'UPT-JKT', NamaLokasi: 'Pangkalan PSDKP Jakarta' },
    { LokasiID: 'UPT-BTM', NamaLokasi: 'Pangkalan PSDKP Batam' },
    { LokasiID: 'UPT-BTG', NamaLokasi: 'Pangkalan PSDKP Bitung' },
    { LokasiID: 'UPT-AMB', NamaLokasi: 'Pangkalan PSDKP Ambon' },
    { LokasiID: 'UPT-BNO', NamaLokasi: 'Pangkalan PSDKP Benoa' }
  ];
  const masterBmnKat = [
    { KodeKategori: 'KAT-TIK', NamaKategori: 'Peralatan Komputer dan TIK' },
    { KodeKategori: 'KAT-NAV', NamaKategori: 'Peralatan Navigasi dan Radar' },
    { KodeKategori: 'KAT-KND', NamaKategori: 'Kendaraan Dinas Operasional' },
    { KodeKategori: 'KAT-MSN', NamaKategori: 'Mesin dan Peralatan Kapal' }
  ];

  const lokasiIds = ['UPT-JKT', 'UPT-BTM', 'UPT-BTG', 'UPT-AMB', 'UPT-BNO'];
  const katIds = ['KAT-TIK', 'KAT-NAV', 'KAT-KND', 'KAT-MSN'];
  const txBmnAset = [];

  for (let i = 0; i < 60; i++) {
    const isRb = i < 8;
    const isHapus = i < 3; // 3 dalam penghapusan -> 5 rusak berat masih aktif
    const isRr = !isRb && i < 18;
    const kondisi = isRb ? 'RUSAK_BERAT' : (isRr ? 'RUSAK_RINGAN' : 'BAIK');
    const statusAset = isHapus ? 'DALAM_PENGHAPUSAN' : 'AKTIF';
    const kapalId = i >= 10 && i <= 12 ? 'KP-ORCA-01' : (i >= 13 && i <= 14 ? 'KP-HIU-03' : '');
    const oldVerif = i >= 20 && i < 26; // tepat 6 aset verifikasi > 1 tahun
    const verifDate = oldVerif ? '2025-01-10' : _fmtYmd(_addDays(today, -(30 + (i % 90))));

    // 4 kendaraan dinas (index 30..33)
    let nopol = '';
    let tglPajak = '';
    let tglStnk = '';
    let kodeKat = katIds[i % katIds.length];
    let nama = i % 2 === 0 ? `Perangkat Monitoring Radar Seri ${i + 1}` : `Komputer Kerja Staf Seri ${i + 1}`;
    let merek = i % 2 === 0 ? 'Furuno X-Band' : 'HP EliteBook G9';

    if (i >= 30 && i <= 33) {
      kodeKat = 'KAT-KND';
      nopol = `B 10${i} PQA`;
      nama = `Kendaraan Operasional Patroli ${i - 29}`;
      merek = 'Toyota Hilux 4x4';
      if (i === 30) tglPajak = _fmtYmd(_addDays(today, -25)); // lewat
      else if (i === 31) tglPajak = _fmtYmd(_addDays(today, 17)); // <= 30 hari
      else tglPajak = _fmtYmd(_addDays(today, 160));
      tglStnk = _fmtYmd(_addDays(today, 400 + i));
    }

    txBmnAset.push({
      RowID: `BMN-${String(i + 1).padStart(4, '0')}`,
      AsetID: `BMN-A${String(i + 1).padStart(5, '0')}`,
      DivisiID: 'DIV-TU',
      Periode: '2026-06-W02',
      SubmittedBy: 'USR-TU-01',
      Timestamp: '2026-06-10T09:00:00+07:00',
      Status: 'ACTIVE',
      KodeBarang: `30501040${String(i + 1).padStart(2, '0')}`,
      NUP: i + 1,
      NamaBarang: nama,
      MerekTipe: merek,
      KodeKategori: kodeKat,
      TanggalPerolehan: '2022-05-10',
      NilaiPerolehan: 120000000 + i * 5000000,
      NilaiBuku: isRb ? 15000000 : (80000000 + i * 3000000),
      Kondisi: kondisi,
      LokasiID: lokasiIds[i % lokasiIds.length],
      LokasiDetailRuangan: kapalId ? 'Anjungan Kapal' : 'Gedung Operasional',
      TanggalVerifikasi: verifDate,
      StatusAset: statusAset,
      PenghapusanID: isHapus ? 'HPS-2026-0001' : '',
      KapalID: kapalId,
      NoPolisi: nopol,
      TglPajakTahunan: tglPajak,
      TglStnkLimaTahunan: tglStnk,
      NoDokumenSumber: `BAST/2022/${i + 1}`,
      Keterangan: isRb ? 'Komponen utama tidak ekonomis diperbaiki' : 'Berfungsi normal'
    });
  }
  txBmnAset.push({
    RowID: 'BMN-VOID-1', AsetID: 'BMN-VOID', Status: 'VOID', Kondisi: 'RUSAK_BERAT',
    NilaiPerolehan: 900000000, NilaiBuku: 0, NamaBarang: 'Aset Dibatalkan', LokasiID: 'UPT-JKT'
  });

  const txPenghapusan = [
    {
      RowID: 'HPS-2026-0001', PenghapusanID: 'HPS-2026-0001', Status: 'ACTIVE',
      Tahap: 'PERSETUJUAN_KEMENKEU', AlasanPenghapusan: 'RUSAK_BERAT',
      KeteranganAlasan: 'Biaya perbaikan melebihi nilai wajar aset',
      NomorSuratUsulan: 'B.101/DJPSDKP/TU/2026', TanggalSuratUsulan: '2026-04-12',
      NomorSuratPersetujuan: 'S-234/MK.6/WKN.07/2026', InstansiKemenkeu: 'KPKNL Jakarta I',
      TotalUnit: 3, TotalNilaiPerolehan: 375000000, TotalNilaiBuku: 45000000,
      EvidenceSuratPersetujuan: 'https://drive.google.com/file/d/1DEMO_HPS1/view'
    },
    {
      RowID: 'HPS-2026-0002', PenghapusanID: 'HPS-2026-0002', Status: 'ACTIVE',
      Tahap: 'SURAT_USULAN', AlasanPenghapusan: 'KADALUWARSA',
      KeteranganAlasan: 'Perangkat teknologi komunikasi usang',
      NomorSuratUsulan: 'B.145/DJPSDKP/TU/2026', TanggalSuratUsulan: '2026-05-20',
      TotalUnit: 5, TotalNilaiPerolehan: 210000000, TotalNilaiBuku: 12000000,
      EvidenceSuratUsulan: 'https://drive.google.com/file/d/1DEMO_HPS2/view'
    },
    {
      RowID: 'HPS-2026-0003', PenghapusanID: 'HPS-2026-0003', Status: 'ACTIVE',
      Tahap: 'SK_PENGHAPUSAN', AlasanPenghapusan: 'PENJUALAN_LELANG',
      KeteranganAlasan: 'Lelang resmi melalui KPKNL',
      NomorSuratUsulan: 'B.078/DJPSDKP/TU/2026', TanggalSuratUsulan: '2026-02-10',
      NomorSK: 'KEP.45/PSDKP/2026', TanggalSK: '2026-05-05',
      TotalUnit: 4, TotalNilaiPerolehan: 480000000, TotalNilaiBuku: 0,
      EvidenceSK: 'https://drive.google.com/file/d/1DEMO_HPS3/view'
    }
  ];

  // 4. Nakhoda: Master_Awak (40), TX_Pelatihan_Awak (60), TX_Penugasan_Kapal, Master_SafeManning, AKN, Kegiatan, Konfirmasi
  const awakNamaPool = [
    'HENDRA WIJAYA', 'BUDI SANTOSO', 'RAHMAT HIDAYAT', 'DEDI KURNIAWAN', 'SLAMET RIYADI',
    'AGUS SETIAWAN', 'YUSUF PRATAMA', 'EKO PRASETYO', 'FADLI RAMADHAN', 'IRFAN MAULANA',
    'JOKO SUSILO', 'KURNIAWAN PUTRA', 'LUKMAN HAKIM', 'MUHAMMAD RIZKI', 'NANDA PERMANA',
    'OKTAFIAN SYAH', 'PRAYOGO UTOMO', 'QOMARUDIN', 'REZA PAHLEVI', 'SANDI SAPUTRA',
    'TAUFIK HIDAYAT', 'UMAR FARUQ', 'VICKY ADITYA', 'WAHYU NUGROHO', 'YOGA PRATAMA',
    'ZAINAL ARIFIN', 'ANDI WIJAYA', 'BAGUS DARMAWAN', 'CANDRA WIJAYA', 'DANANG WICAKSONO',
    'ERWIN KURNIA', 'FAJAR SHIDIQ', 'GILANG RAMADAN', 'HADI WIBOWO', 'INDRA GUNAWAN',
    'JAMALUDIN', 'KHAIRUL ANWAR', 'MIFTAHUL ULUM', 'NASRULLAH', 'RIZAL FAHMI'
  ];
  const jabPool = ['Nahkoda', 'Mualim', 'KKM', 'Masinis', 'Markonis', 'Serang', 'Juru Mudi', 'Kelasi', 'Juru Minyak', 'Juru Masak'];
  const rumpunPool = ['DEK', 'DEK', 'MESIN', 'MESIN', 'DEK', 'DEK', 'DEK', 'DEK', 'MESIN', 'PENUNJANG'];
  const katAwakPool = ['PNS', 'PNS', 'P3K', 'P3K_PARUH_WAKTU', 'PJLP'];
  const shipTargets = ['KP-ORCA-01', 'KP-PAUS-01', 'KP-HIU-01', 'KP-HIU-03'];

  const masterAwak = awakNamaPool.map((nm, i) => {
    const kat = i < 2 ? 'PJLP' : (i === 2 ? 'P3K_PARUH_WAKTU' : katAwakPool[i % katAwakPool.length]);
    const kontrakEnd = i < 2 ? _fmtYmd(_addDays(today, 20 + i * 25)) : (kat === 'PJLP' || kat === 'P3K_PARUH_WAKTU' ? _fmtYmd(_addDays(today, 240)) : '');
    return {
      PegawaiID: `PEG-${String(i + 1).padStart(4, '0')}`,
      NIP: `1985010120101210${String(i + 1).padStart(2, '0')}`, // PII: wajib tersaring di RincianService
      NomorIdentitas: `31710101019000${String(i + 1).padStart(2, '0')}`, // PII
      UkuranBaju: 'L', // PII
      UkuranSepatu: '42', // PII
      Nama: nm,
      KelompokJabatan: jabPool[i % jabPool.length],
      KelasKapal: i < 10 ? 'KELAS I' : 'KELAS II',
      Rumpun: rumpunPool[i % rumpunPool.length],
      KategoriKepegawaian: kat,
      StatusAktif: 'AKTIF',
      StatusPenempatan: i % 3 === 0 ? 'DIPERBANTUKAN_UPT' : 'PUSAT_POA',
      PangkalanID: lokasiIds[i % lokasiIds.length],
      KapalID: shipTargets[i % shipTargets.length],
      TanggalMulaiKerja: '2020-03-01',
      TanggalSelesaiKontrak: kontrakEnd,
      NomorSKPenempatan: `ST-${100 + i}/PSDKP/2026`
    };
  });

  const txPelatihanAwak = [];
  for (let i = 0; i < 60; i++) {
    let exp = _fmtYmd(_addDays(today, 450 + i * 5));
    if (i < 3) exp = _fmtYmd(_addDays(today, -(15 + i * 10))); // 3 kedaluwarsa
    else if (i < 7) exp = _fmtYmd(_addDays(today, 15 + (i - 3) * 18)); // 4 segera habis <= 90 hari
    txPelatihanAwak.push({
      RowID: `AWAK-SRT-${String(i + 1).padStart(4, '0')}`,
      Status: 'ACTIVE',
      PegawaiID: masterAwak[i % masterAwak.length].PegawaiID,
      KodePelatihan: `TRN-NKH-${String((i % 5) + 1).padStart(2, '0')}`,
      NamaPelatihan: i % 2 === 0 ? 'Basic Safety Training Fisheries' : 'Sertifikat ANKAPIN Tingkat II',
      StatusKelulusan: i < 3 ? 'PERLU_PEMBARUAN' : 'SUDAH_LULUS',
      NomorSertifikat: `62.01.2023.${String(1000 + i)}`,
      TanggalTerbit: '2021-05-01',
      BerlakuSampai: exp,
      PenerbitLembaga: 'Balai Pelatihan Perikanan Tegal'
    });
  }

  // Master Safe Manning (KELAS_I, KELAS_II, KELAS_III: masing-masing butuh NAKHODA:1, KKM:1, MUALIM_I:1, JURU_MUDI:1)
  const masterSafeManning = [];
  ['KELAS_I', 'KELAS_II', 'KELAS_III', 'KELAS_IV'].forEach((kls) => {
    ['NAKHODA', 'KKM', 'MUALIM_I', 'JURU_MUDI'].forEach((pos) => {
      masterSafeManning.push({ ManningID: `MAN-${kls}-${pos}`, KelasKapal: kls, PosSijil: pos, Minimum: 1 });
    });
  });

  // 3 kapal terpenuhi, KP-HIU-01 kurang MUALIM_I (kurang 1)
  const txPenugasanKapal = [];
  let tIdx = 1;
  ['KP-ORCA-01', 'KP-PAUS-01', 'KP-HIU-03'].forEach((kid, sOffset) => {
    ['NAKHODA', 'KKM', 'MUALIM_I', 'JURU_MUDI'].forEach((pos, pOffset) => {
      txPenugasanKapal.push({
        RowID: `AWAK-TGS-${String(tIdx++).padStart(4, '0')}`,
        Status: 'ACTIVE',
        PegawaiID: masterAwak[(sOffset * 4 + pOffset) % masterAwak.length].PegawaiID,
        KapalID: kid,
        PosSijil: pos,
        TanggalNaik: '2026-01-10',
        TanggalTurun: ''
      });
    });
  });
  // KP-HIU-01 tanpa MUALIM_I
  ['NAKHODA', 'KKM', 'JURU_MUDI'].forEach((pos, pOffset) => {
    txPenugasanKapal.push({
      RowID: `AWAK-TGS-${String(tIdx++).padStart(4, '0')}`,
      Status: 'ACTIVE',
      PegawaiID: masterAwak[20 + pOffset].PegawaiID,
      KapalID: 'KP-HIU-01',
      PosSijil: pos,
      TanggalNaik: '2026-01-10',
      TanggalTurun: ''
    });
  });

  // TX_Pengawakan_AKN (3 periode x 2 scope x 4 kategori)
  const aknSnapshots = [
    { per: '2026-05-W04', ts: '2026-05-27T11:00:00+07:00', kes: [245, 130, 62, 68], poa: [193, 102, 46, 48] },
    { per: '2026-06-W01', ts: '2026-06-05T11:00:00+07:00', kes: [247, 131, 64, 68], poa: [195, 103, 48, 48] },
    { per: '2026-06-W02', ts: '2026-06-12T11:00:00+07:00', kes: [248, 132, 64, 68], poa: [196, 104, 48, 48] }
  ];
  const kats = ['PNS', 'P3K', 'P3K_PARUH_WAKTU', 'PJLP'];
  const txPengawakanAkn = [];
  let aIdx = 1;
  aknSnapshots.forEach((snap) => {
    kats.forEach((kat, ki) => {
      txPengawakanAkn.push({
        RowID: `AKN-${String(aIdx++).padStart(4, '0')}`, Status: 'ACTIVE', Periode: snap.per, Timestamp: snap.ts,
        Scope: 'AKN_KESELURUHAN', Kategori: kat, Jumlah: snap.kes[ki]
      });
      txPengawakanAkn.push({
        RowID: `AKN-${String(aIdx++).padStart(4, '0')}`, Status: 'ACTIVE', Periode: snap.per, Timestamp: snap.ts,
        Scope: 'AKN_POA', Kategori: kat, Jumlah: snap.poa[ki]
      });
    });
  });

  const txPengawakanKegiatan = [
    { RowID: 'AKEG-01', Status: 'ACTIVE', Timestamp: '2026-06-04T09:00:00+07:00', Periode: '2026-06-W01', JudulKegiatan: 'Penyegaran Keterampilan Navigasi Radar', JenisKegiatan: 'PELATIHAN_TEKNIS', TanggalMulai: '2026-06-03', TanggalSelesai: '2026-06-04', Wilayah: 'Pangkalan PSDKP Batam', JumlahPeserta: 28, Deskripsi: 'Latihan simulasi navigasi alur sempit', EvidenceUrl: 'https://drive.google.com/file/d/1DEMO_AKEG1/view' },
    { RowID: 'AKEG-02', Status: 'ACTIVE', Timestamp: '2026-06-11T09:00:00+07:00', Periode: '2026-06-W02', JudulKegiatan: 'Revalidasi Sertifikat Keselamatan Laut', JenisKegiatan: 'SERTIFIKASI_LAUT', TanggalMulai: '2026-06-10', TanggalSelesai: '2026-06-12', Wilayah: 'Pangkalan PSDKP Jakarta', JumlahPeserta: 32, Deskripsi: 'Uji praktik pemadaman kebakaran kapal', EvidenceUrl: '' },
    { RowID: 'AKEG-03', Status: 'ACTIVE', Timestamp: '2026-05-15T09:00:00+07:00', Periode: '2026-05-W03', JudulKegiatan: 'Pembinaan Disiplin Awak Armada Timur', JenisKegiatan: 'PEMBINAAN_DISIPLIN', TanggalMulai: '2026-05-14', TanggalSelesai: '2026-05-15', Wilayah: 'Pangkalan PSDKP Bitung', JumlahPeserta: 22, Deskripsi: 'Apel gabungan kesiapsiagaan pos sijil', EvidenceUrl: '' },
    { RowID: 'AKEG-04', Status: 'ACTIVE', Timestamp: '2026-04-20T09:00:00+07:00', Periode: '2026-04-W03', JudulKegiatan: 'Latihan Taktik Pemeriksaan Kapal', JenisKegiatan: 'PENYEGARAN_TAKTIK', TanggalMulai: '2026-04-19', TanggalSelesai: '2026-04-21', Wilayah: 'Pangkalan PSDKP Ambon', JumlahPeserta: 24, Deskripsi: 'Simulasi pemeriksaan dokumen di laut', EvidenceUrl: '' }
  ];

  const txKonfirmasiMingguan = [
    { RowID: 'AWAK-KFM-01', Status: 'ACTIVE', Periode: '2026-05-W01', Timestamp: '2026-05-03T10:00:00+07:00', Catatan: 'Komposisi personil tetap sesuai minggu sebelumnya' },
    { RowID: 'AWAK-KFM-02', Status: 'ACTIVE', Periode: '2026-05-W02', Timestamp: '2026-05-10T10:00:00+07:00', Catatan: 'Tidak ada mutasi awak minggu berjalan' }
  ];

  const masterPegawaiPoa = [
    { PegawaiID: 'PEG-0001', Nama: 'HENDRA WIJAYA', KelompokJabatan: 'Nahkoda', UnitKerja: 'KP. ORCA 01', StatusKelengkapanTU: 'LENGKAP', CatatanDisparitas: '' },
    { PegawaiID: 'PEG-0002', Nama: 'BUDI SANTOSO', KelompokJabatan: 'Mualim', UnitKerja: 'KP. PAUS 01', StatusKelengkapanTU: 'DISPARITAS_NAKHODA', CatatanDisparitas: 'Jabatan lengkap TU untuk Mualim Kelas II belum dilengkapi' },
    { PegawaiID: 'PEG-0003', Nama: 'RAHMAT HIDAYAT', KelompokJabatan: 'Masinis', UnitKerja: 'KP. HIU 01', StatusKelengkapanTU: 'DISPARITAS_NAKHODA', CatatanDisparitas: 'Tanggal selesai kontrak pada direktori TU berbeda dengan SK Nakhoda' },
    { PegawaiID: 'PEG-0004', Nama: 'DEDI KURNIAWAN', KelompokJabatan: 'Juru Mudi', UnitKerja: 'KP. HIU 03', StatusKelengkapanTU: 'LENGKAP', CatatanDisparitas: '' },
    { PegawaiID: 'PEG-0005', Nama: 'SLAMET RIYADI', KelompokJabatan: 'KKM', UnitKerja: 'KP. ORCA 01', StatusKelengkapanTU: 'LENGKAP', CatatanDisparitas: '' }
  ];

  // 5. TX_KegiatanDirektorat (6 aktif, 2 tanpa lampiran) + TX_Evidence (5) + 1 VOID
  const txKegiatan = [
    { RowID: 'KGD-2026-0001', DivisiID: 'PUSAT', Periode: '2026-06-W01', Timestamp: '2026-06-03T14:00:00+07:00', Status: 'ACTIVE', Tanggal: '2026-06-03', JudulKegiatan: 'Rapat Koordinasi Patroli Terpadu WPP 715', PihakHadir: 'Direktur POA, Kepala Pangkalan Bitung', Deskripsi: 'Penajaman pola gelar operasi kapal Kelas I dan Kelas II di Laut Maluku selama triwulan II.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-0002', DivisiID: 'PUSAT', Periode: '2026-06-W02', Timestamp: '2026-06-08T10:30:00+07:00', Status: 'ACTIVE', Tanggal: '2026-06-08', JudulKegiatan: 'Evaluasi Serapan Anggaran Triwulan II', PihakHadir: 'Direktur POA, Kasubbag Tata Usaha', Deskripsi: 'Percepatan pencairan termin pengadaan suku cadang mesin dan pemeliharaan radar navigasi.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-0003', DivisiID: 'PUSAT', Periode: '2026-06-W02', Timestamp: '2026-06-11T15:00:00+07:00', Status: 'ACTIVE', Tanggal: '2026-06-11', JudulKegiatan: 'Pembinaan Kelaikan Sijil Pengawakan Armada', PihakHadir: 'Direktur POA, Timja Pengawakan', Deskripsi: 'Penyesuaian rotasi Mualim I untuk memenuhi standar minimum pada kapal di wilayah barat.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-0004', DivisiID: 'PUSAT', Periode: '2026-06-W02', Timestamp: '2026-06-14T11:00:00+07:00', Status: 'ACTIVE', Tanggal: '2026-06-14', JudulKegiatan: 'Pengawasan Kesiapan Docking KP. Barakuda 02', PihakHadir: 'Direktur POA, Timja Pemeliharaan', Deskripsi: 'Peninjauan jadwal naik dok dan verifikasi daftar suku cadang kritis sebelum pelayaran.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-0005', DivisiID: 'PUSAT', Periode: '2026-05-W03', Timestamp: '2026-05-18T09:00:00+07:00', Status: 'ACTIVE', Tanggal: '2026-05-18', JudulKegiatan: 'Rapat Kerja Tahunan Operasi Armada Barat', PihakHadir: 'Direktur POA, Para Kepala UPT Barat', Deskripsi: 'Sinkronisasi dukungan logistik bahan bakar dan jadwal pergantian awak di Batam dan Jakarta.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-0006', DivisiID: 'PUSAT', Periode: '2026-04-W02', Timestamp: '2026-04-10T13:00:00+07:00', Status: 'ACTIVE', Tanggal: '2026-04-10', JudulKegiatan: 'Konsolidasi Data Aset BMN Antar Pangkalan', PihakHadir: 'Kasubbag Tata Usaha, Pengelola BMN', Deskripsi: 'Verifikasi inventaris fisik dan percepatan pemberkasan aset rusak berat untuk penghapusan.', EvidenceUrl: '' },
    { RowID: 'KGD-2026-VOID', DivisiID: 'PUSAT', Periode: '2026-06-W02', Timestamp: '2026-06-09T09:00:00+07:00', Status: 'VOID', Tanggal: '2026-06-09', JudulKegiatan: 'Agenda Batal Input Ganda', PihakHadir: 'Staf', Deskripsi: 'Dibatalkan', EvidenceUrl: '' }
  ];

  // 4 kegiatan pertama yang ada lampirannya -> 2 kegiatan (0003 & 0004) sengaja tanpa lampiran di bulan Juni
  const txEvidence = [
    { EvidenceID: 'EV-001', RefSheet: 'TX_KegiatanDirektorat', RefRowID: 'KGD-2026-0001', DriveFileID: '1F_KGD_1A', FileName: 'Notula_Rakor_WPP715.pdf', Status: 'ACTIVE' },
    { EvidenceID: 'EV-002', RefSheet: 'TX_KegiatanDirektorat', RefRowID: 'KGD-2026-0001', DriveFileID: '1F_KGD_1B', FileName: 'Dokumentasi_Rapat_WPP715.jpg', Status: 'ACTIVE' },
    { EvidenceID: 'EV-003', RefSheet: 'TX_KegiatanDirektorat', RefRowID: 'KGD-2026-0002', DriveFileID: '1F_KGD_2A', FileName: 'Laporan_Evaluasi_SP2D_TW2.pdf', Status: 'ACTIVE' },
    { EvidenceID: 'EV-004', RefSheet: 'TX_KegiatanDirektorat', RefRowID: 'KGD-2026-0005', DriveFileID: '1F_KGD_5A', FileName: 'Daftar_Hadir_Raker_Barat.pdf', Status: 'ACTIVE' },
    { EvidenceID: 'EV-005', RefSheet: 'TX_KegiatanDirektorat', RefRowID: 'KGD-2026-0006', DriveFileID: '1F_KGD_6A', FileName: 'Berita_Acara_BMN.pdf', Status: 'ACTIVE' }
  ];

  const masterKapal = [
    { KapalID: 'KP-ORCA-01', Nama: 'KP. ORCA 01', Kelas: 'ORCA (60m)', KelasKapal: 'KELAS_I', Homebase_UPT: 'Pangkalan Jakarta', StatusAktif: true },
    { KapalID: 'KP-PAUS-01', Nama: 'KP. PAUS 01', Kelas: 'PAUS (50m)', KelasKapal: 'KELAS_II', Homebase_UPT: 'Pangkalan Bitung', StatusAktif: true },
    { KapalID: 'KP-HIU-01',  Nama: 'KP. HIU 01',  Kelas: 'HIU (32m)',  KelasKapal: 'KELAS_III', Homebase_UPT: 'Pangkalan Jakarta', StatusAktif: true },
    { KapalID: 'KP-HIU-03',  Nama: 'KP. HIU 03',  Kelas: 'HIU (32m)',  KelasKapal: 'KELAS_III', Homebase_UPT: 'Pangkalan Batam', StatusAktif: true }
  ];

  const dataKapalOperasi = [
    {
      ID_DATA: 'KPL-001', ID: 1, NAMA_KAPAL: 'KM. KAPAL NAGA MAS 07', GT: 22,
      KEBANGSAAN_KAPAL: 'Indonesia', BENDERA: 'Indonesia', TANGGAL_PEMERIKSAAN: 46066,
      LATITUDE: -1.6782, LONGITUDE: 130.8191, WPP: 'WPP 715', ALKAP: 'Gill Net (Jaring Insang)',
      KATEGORI_PELANGGARAN: 'Pelanggaran DPI',
      DUGAAN_PELANGGARAN: 'Melakukan penangkapan ikan di luar DPI pada SIPI.',
      TINDAK_LANJUT: 'Ad hoc ke Satwas SDKP Sorong'
    },
    {
      ID_DATA: 'KPL-002', ID: 2, NAMA_KAPAL: 'KM. HARTATI 02', GT: 17,
      KEBANGSAAN_KAPAL: 'Indonesia', BENDERA: 'Indonesia', TANGGAL_PEMERIKSAAN: '2026-03-14',
      LATITUDE: 2.9089, LONGITUDE: 116.7633, WPP: 'WPP 713', ALKAP: 'Purse Seine (Pukat Cincin)',
      KATEGORI_PELANGGARAN: 'Tanpa Dokumen',
      DUGAAN_PELANGGARAN: 'Tidak memiliki dokumen perizinan berusaha penangkapan ikan yang berlaku.',
      TINDAK_LANJUT: 'Dikawal ke Satwas SDKP Kotabaru untuk BAP'
    },
    {
      ID_DATA: 'KPL-003', ID: 3, NAMA_KAPAL: 'KF. SLFA 4922', GT: 68,
      KEBANGSAAN_KAPAL: 'Malaysia', BENDERA: 'Malaysia', TANGGAL_PEMERIKSAAN: '2026-04-21',
      LATITUDE: 3.8124, LONGITUDE: 99.6421, WPP: 'WPP 571', ALKAP: 'Trawl (Pukat Harimau)',
      KATEGORI_PELANGGARAN: 'Tanpa Dokumen',
      DUGAAN_PELANGGARAN: 'Penangkapan ikan ilegal di wilayah pengelolaan perikanan RI tanpa izin.',
      TINDAK_LANJUT: 'Ad hoc ke Pangkalan PSDKP Belawan untuk proses penyidikan PPNS'
    },
    {
      ID_DATA: 'KPL-004', ID: 4, NAMA_KAPAL: 'MV. RUN ZENG 03', GT: '',
      KEBANGSAAN_KAPAL: 'São Tomé and Príncipe', BENDERA: 'São Tomé and Príncipe', TANGGAL_PEMERIKSAAN: '2026-05-19',
      LATITUDE: -6.2415, LONGITUDE: 135.4211, WPP: 'WPP 718', ALKAP: 'Pukat Hela',
      KATEGORI_PELANGGARAN: 'Lain - Lain (People Smuggling',
      DUGAAN_PELANGGARAN: 'Pelanggaran wilayah dan dugaan tindak pidana penyelundupan manusia.',
      TINDAK_LANJUT: 'Dikawal ke Pangkalan PSDKP Tual berkoordinasi dengan Aparat Penegak Hukum'
    },
    {
      ID_DATA: 'KPL-005', ID: 5, NAMA_KAPAL: 'KM. BERKAH MULYA', GT: 119,
      KEBANGSAAN_KAPAL: 'Indonesia', BENDERA: 'Indonesia', TANGGAL_PEMERIKSAAN: '2026-06-11',
      LATITUDE: -3.7061, LONGITUDE: 106.4259, WPP: 'WPP 712', ALKAP: 'Gill Net (Jaring Insang)',
      KATEGORI_PELANGGARAN: 'Transhipment',
      DUGAAN_PELANGGARAN: 'Melakukan alih muatan hasil tangkapan di laut tanpa persetujuan.',
      TINDAK_LANJUT: 'Proses sanksi administratif di Satwas SDKP Tegalsari'
    }
  ];

  const dataRumponOperasi = [
    {
      ID_DATA: 'RMP-001', TANGGAL_PEMERIKSAAN: 46112, JUMLAH_OBJEK: 1, JENIS_OBJEK: 'RUMPON',
      LATITUDE: -1.9956, LONGITUDE: 116.6733, WPPNRI: 'WPPNRI 713', PERIODE: 'PERIODE III-A',
      LATITUDE_DMS: "1°59.741' S", LONGITUDE_DMS: "116°40.403' E", FLAG_ASUMSI_JUMLAH: 'TIDAK', CATATAN_KUALITAS_DATA: ''
    },
    {
      ID_DATA: 'RMP-002', TANGGAL_PEMERIKSAAN: '2026-05-24', JUMLAH_OBJEK: 3, JENIS_OBJEK: 'PONTON TIMAH',
      LATITUDE: -2.0748, LONGITUDE: 105.0813, WPPNRI: 'WPPNRI 711', PERIODE: 'PERIODE VI-B',
      LATITUDE_DMS: "02°04.491' S", LONGITUDE_DMS: "105°04.883' E", FLAG_ASUMSI_JUMLAH: 'TIDAK', CATATAN_KUALITAS_DATA: ''
    },
    {
      ID_DATA: 'RMP-003', TANGGAL_PEMERIKSAAN: '2026-06-12', JUMLAH_OBJEK: 1, JENIS_OBJEK: 'RUMPON RAKIT',
      LATITUDE: -0.9541, LONGITUDE: 126.7735, WPPNRI: '', PERIODE: 'PERIODE VII-LANJUTAN',
      LATITUDE_DMS: "00°57.247' S", LONGITUDE_DMS: "126°46.415' E", FLAG_ASUMSI_JUMLAH: 'YA',
      CATATAN_KUALITAS_DATA: 'WPP-NRI belum tercantum pada sumber'
    }
  ];

  const jadwalOperasi = [];
  const qualityKapal = [
    { INDIKATOR: 'Jumlah record', NILAI: 5, KETERANGAN: 'Jumlah data kapal yang diterima.' },
    { INDIKATOR: 'Koordinat valid', NILAI: 5, KETERANGAN: 'Latitude/longitude berada pada range geografis.' },
    { INDIKATOR: 'GT kosong', NILAI: 1, KETERANGAN: 'Pemeriksaan kelengkapan GT.' }
  ];
  const qualityRumpon = [
    { INDIKATOR: 'Jumlah record', NILAI: 3, KETERANGAN: 'Record pemantauan rumpon.' },
    { INDIKATOR: 'Jumlah objek', NILAI: 5, KETERANGAN: 'Jumlah objek hasil standardisasi.' },
    { INDIKATOR: 'WPP kosong', NILAI: 1, KETERANGAN: 'Perlu verifikasi; tidak diisi berdasarkan perkiraan.' }
  ];

  return {
    TX_TataUsaha: txTataUsaha,
    Master_Paket: masterPaket,
    TX_Paket_Progres: txPaketProgres,
    TX_BMN_Aset: txBmnAset,
    TX_BMN_Penghapusan: txPenghapusan,
    Master_Lokasi_UPT: masterLokasi,
    Master_BMN_Kategori: masterBmnKat,
    TX_Pengawakan_AKN: txPengawakanAkn,
    Master_Awak: masterAwak,
    TX_Pelatihan_Awak: txPelatihanAwak,
    TX_Penugasan_Kapal: txPenugasanKapal,
    Master_SafeManning: masterSafeManning,
    TX_Pengawakan_Kegiatan: txPengawakanKegiatan,
    TX_Konfirmasi_Mingguan: txKonfirmasiMingguan,
    Master_Pegawai_POA: masterPegawaiPoa,
    TX_KegiatanDirektorat: txKegiatan,
    TX_Evidence: txEvidence,
    Kapal: masterKapal,
    DATA_KAPAL: dataKapalOperasi,
    DATA_RUMPON: dataRumponOperasi,
    JADWAL_OPERASI: jadwalOperasi,
    QUALITY_KAPAL: qualityKapal,
    QUALITY_RUMPON: qualityRumpon
  };
}

module.exports = { buildRincianSheets };
