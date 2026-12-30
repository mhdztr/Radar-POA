/**
 * services/DashboardService.js
 * Dasbor Strategis Pimpinan Service — mengonsumsi data teragregasi dari AggregatorService.js.
 *
 * Endpoint publik:
 *   radar_getExecutiveDashboard(token, filter)  — alias kanonik ARCHITECTURE.md
 *   dashboard_getOverview(token, filter)        — kompatibilitas SPA Overview
 *   dashboard_getTacticalFleet(token)           — peta taktis 34 Kapal Pengawas Besar
 *   dashboard_getScoringKapalTerbaik(token, f)  — evaluasi Kapal Terbaik TW I–IV
 *   dashboard_profilKapal(token, params)        — profil kapal terpadu
 *   app_getSyncState(token)                     — heartbeat live-sync ringan
 */

// ===========================================================================
// DASBOR STRATEGIS PIMPINAN
// ===========================================================================

function radar_getExecutiveDashboard(token, filter) {
  return dashboard_getOverview(token, filter);
}

function dashboard_getOverview(token, filter) {
  try {
    var session = _dashAssertApproved(token);
    var f = filter || { mode: 'monthly', month: new Date().getMonth() + 1, year: new Date().getFullYear() };
    var agg = agg_collectAll(f, false);

    var s = agg.sikap;
    var n = agg.nakhoda;
    var p = agg.pusat;
    var op = agg.operasi || null;
    var opConn = !!(op && op.connected);
    var ang = s.anggaran;
    var months = utils_getTrendMonths(f);

    // Kesiapan armada: 34 kapal besar (dari master/tactical seed + Siaga jika terhubung)
    var fleet = _dashGetTacticalFleet([]);
    var totalArmada = fleet.length || 34;
    var opCount = fleet.filter(function (k) { return k.status === 'OPERASIONAL'; }).length;
    var pangkalanCount = fleet.filter(function (k) { return k.status === 'SIAP_PANGKALAN'; }).length;
    var galanganCount = fleet.filter(function (k) { return k.status === 'GALANGAN'; }).length;
    var siapCount = opCount + pangkalanCount;
    var siapPct = totalArmada > 0 ? Math.round(siapCount / totalArmada * 100) : 0;

    // Kepatuhan pelaporan minggu berjalan (dari satelit yang terhubung)
    var melaporDetail = _dashMelaporDetailFromAgg(agg);
    var nMelapor = melaporDetail.filter(function (d) { return d.melapor; }).length;

    // 5 Top KPI Broadsheet (termasuk Penindakan Operasi)
    var totalLaikSert = n.sijil.laikAwak || 0;
    var totalEvalKapal = n.sijil.totalKapalEvaluasi || totalArmada;
    var opTotalKapal = opConn && op.kapal ? (Number(op.kapal.total) || 0) : 0;
    var opKii = opConn && op.kapal ? (Number(op.kapal.kii) || 0) : 0;
    var opKia = opConn && op.kapal ? (Number(op.kapal.kia) || 0) : 0;
    var opRumponObj = opConn && op.rumpon ? (Number(op.rumpon.totalObjek) || 0) : 0;

    var headline = [
      {
        label: 'Serapan SP2D',
        source: 'SIKAP',
        sourceTone: 'sikap',
        drill: 'anggaran',
        value: ang.sp2dPct,
        unit: '%',
        sub: 'Rp ' + _dashCompact(ang.realisasiSP2D) + ' / Rp ' + _dashCompact(ang.paguTotal),
        foot: {
          left:  { lbl: '',     val: 'Rp ' + _dashCompact(ang.realisasiSP2D) },
          right: { lbl: 'Pagu', val: 'Rp ' + _dashCompact(ang.paguTotal) }
        },
        pct: ang.sp2dPct
      },
      {
        label: 'Awak Kapal',
        source: 'Nakhoda',
        sourceTone: 'nakhoda',
        drill: 'awak',
        value: n.akn.keseluruhan,
        unit: '',
        sub: _dashIntId(n.akn.poa) + ' awak POA \u00B7 ' + totalLaikSert + '/' + totalEvalKapal + ' laik sijil',
        foot: {
          left:  { lbl: 'Laik Sijil', val: totalLaikSert + '/' + totalEvalKapal },
          right: { lbl: 'Habis',      val: _dashIntId(n.kompetensi.kedaluwarsa) + ' sert.' }
        },
        pct: n.akn.keseluruhan > 0 ? Math.round(n.akn.poa / n.akn.keseluruhan * 100) : 0
      },
      {
        label: 'Kesiapan Armada',
        source: 'Armada',
        sourceTone: 'radar',
        drill: 'armada',
        value: siapCount,
        unit: '/ ' + totalArmada,
        sub: opCount + ' operasi \u00B7 ' + pangkalanCount + ' pangkalan \u00B7 ' + galanganCount + ' galangan',
        foot: {
          left:  { lbl: 'Operasi',  val: String(opCount) },
          right: { lbl: 'Galangan', val: String(galanganCount) }
        },
        pct: siapPct
      },
      {
        label: 'Penindakan Operasi',
        source: 'Operasi',
        sourceTone: 'radar',
        drill: 'operasi',
        value: opTotalKapal,
        unit: 'kapal',
        sub: opConn
          ? (_dashIntId(opKii) + ' KII \u00B7 ' + _dashIntId(opKia) + ' KIA \u00B7 ' + _dashIntId(opRumponObj) + ' rumpon')
          : 'Menunggu Integrasi',
        foot: {
          left:  { lbl: 'KII / KIA', val: opConn ? (_dashIntId(opKii) + ' / ' + _dashIntId(opKia)) : '\u2014' },
          right: { lbl: 'Rumpon',    val: opConn ? (_dashIntId(opRumponObj) + ' objek') : '\u2014' }
        },
        pct: opTotalKapal > 0 ? Math.round(opKii / opTotalKapal * 100) : 0
      },
      {
        label: 'Kegiatan Direktorat',
        source: 'Pusat',
        sourceTone: 'pusat',
        drill: 'kegiatan',
        value: p.kegiatanYtd,
        unit: '',
        sub: p.kegiatanPeriode + ' bulan ini \u00B7 ' + _dashConnectedCount(agg.satellites) + ' unit aktif',
        foot: {
          left:  { lbl: 'Bulan ini', val: String(p.kegiatanPeriode) },
          right: { lbl: 'Unit terhubung', val: _dashConnectedCount(agg.satellites) + ' aktif' }
        },
        pct: Math.round(nMelapor / 7 * 100)
      }
    ];

    // Grid ringkasan divisi (memprioritaskan data live SIKAP, Nakhoda, & Pusat)
    var aknCats = AKN_KATEGORI_LIST.map(function (kat, i) {
      var c = (n.akn.byKategori && n.akn.byKategori[kat]) || { keseluruhan: 0, poa: 0 };
      return {
        label: kat.replace(/_/g, ' '),
        val: c.keseluruhan,
        tone: (['deep', 'soft', 'light', 'lighter'])[i] || 'lighter'
      };
    });

    var divisi = [
      {
        title: 'Tata Usaha (SIKAP)',
        order: 0,
        span: 6,
        metrics: [
          { lbl: 'Realisasi SP2D (s.d. bulan ini)',   val: ang.sp2dPct,   unit: '%',   prog: true },
          { lbl: 'Realisasi Akrual (s.d. bulan ini)', val: ang.akrualPct, unit: '%',   prog: true },
          { lbl: 'Sisa Pagu SP2D',         val: ang.sisaSP2D,  unit: 'Rp',  prog: false,
            badge: s.connected ? (Math.max(0, 100 - ang.sp2dPct) + '% Sisa') : 'Belum Terhubung',
            tone: s.connected ? 'info' : 'warn' }
        ],
        stack: {
          caption: 'Alokasi Pagu Anggaran (SP2D vs Sisa)',
          segments: [
            { label: 'Realisasi', val: ang.sp2dPct, tone: 'deep' },
            { label: 'Sisa Pagu', val: Math.max(0, 100 - ang.sp2dPct), tone: 'light' }
          ]
        },
        viz: {
          type: 'cols',
          fmt: 'rp',
          caption: 'Realisasi per bulan (Tahun berjalan)',
          series: [{ name: 'SP2D', tone: 'deep' }, { name: 'Akrual', tone: 'light' }],
          groups: months.map(function (m, i) {
            return { label: m, vals: [ang.sp2dMonthly[i] || 0, ang.akrualMonthly[i] || 0] };
          })
        }
      },
      {
        title: 'Cakupan Laporan Unit',
        order: 1,
        span: 6,
        metrics: [
          { lbl: 'Divisi Melapor Minggu Ini', val: nMelapor, unit: '/ 7', prog: true, raw: Math.round(nMelapor / 7 * 100) },
          { lbl: 'Disparitas SIKAP-Nakhoda',  val: s.kepegawaian.disparitasNakhoda, unit: 'item', prog: false,
            badge: s.kepegawaian.disparitasNakhoda === 0 ? 'Sinkron' : 'Perlu Verifikasi TU',
            tone: s.kepegawaian.disparitasNakhoda === 0 ? 'ok' : 'warn' },
          { lbl: 'Periode Laporan Aktif', val: agg.meta.periodeAktif, unit: '', prog: false }
        ],
        dots: melaporDetail,
        viz: { type: 'chips', caption: 'Status 7 divisi minggu ini', items: melaporDetail }
      },
      {
        title: 'Pengawakan (Nakhoda)',
        order: 2,
        span: 6,
        metrics: [
          { lbl: 'Total Personel AKN', val: n.akn.keseluruhan, unit: 'orang', prog: false },
          { lbl: 'Awak Kapal (POA)',   val: n.akn.poa, unit: 'orang', prog: false,
            badge: n.connected ? (n.sijil.laikAwak + ' Kapal Laik Sijil') : 'Belum Terhubung',
            tone: n.connected ? 'info' : 'warn' },
          { lbl: 'Sertifikat Segera Habis / Kedaluwarsa', val: n.kompetensi.segeraHabis + n.kompetensi.kedaluwarsa, unit: 'sert.', prog: false }
        ],
        stack: { caption: 'Komposisi AKN (4 Kategori Baku)', segments: aknCats },
        viz: null
      },
      {
        title: 'BMN & Pengadaan (SIKAP)',
        order: 3,
        span: 6,
        metrics: [
          { lbl: 'Total Unit BMN Aktif', val: s.bmn.totalUnit, unit: 'unit', prog: false },
          { lbl: 'BMN Rusak Berat',      val: s.bmn.kondisi.RUSAK_BERAT, unit: 'unit', prog: false,
            badge: s.bmn.dalamPenghapusan + ' Dalam Penghapusan',
            tone: s.bmn.kondisi.RUSAK_BERAT > 0 ? 'warn' : 'ok' },
          { lbl: 'Progres Rata-rata Paket', val: s.paket.avgProgresFisik, unit: '%', prog: true,
            badge: s.paket.totalPaket + ' Paket', tone: 'info' }
        ],
        stack: {
          caption: 'Kondisi Fisik Aset BMN',
          segments: [
            { label: 'Baik',         val: s.bmn.kondisi.BAIK,         tone: 'ok' },
            { label: 'Rusak Ringan', val: s.bmn.kondisi.RUSAK_RINGAN, tone: 'warn' },
            { label: 'Rusak Berat',  val: s.bmn.kondisi.RUSAK_BERAT,  tone: 'crit' }
          ]
        },
        viz: null
      },
      {
        title: 'Kegiatan Direktorat (Pusat)',
        order: 4,
        span: 6,
        metrics: [
          { lbl: 'Kegiatan Terlaksana (Tahun berjalan)', val: p.kegiatanYtd,     unit: 'kegiatan', prog: false },
          { lbl: 'Kegiatan Periode Ini',      val: p.kegiatanPeriode, unit: 'kegiatan', prog: false },
          { lbl: 'Pencatatan Terakhir',       val: p.terakhirDicatat ? _dashFmtDate(p.terakhirDicatat) : '\u2014', unit: '', prog: false }
        ],
        stack: {
          caption: 'Intensitas Kegiatan Direktorat',
          segments: [
            { label: 'Tahun berjalan', val: p.kegiatanYtd,     tone: 'deep' },
            { label: 'Periode Ini', val: p.kegiatanPeriode, tone: 'soft' }
          ]
        },
        viz: null
      },
      {
        title: 'Aplikasi Unit Dalam Integrasi (Sistik, Siaga, Operasi)',
        order: 5,
        span: 6,
        metrics: [
          { lbl: 'Sistik (Logistik)', val: agg.satellites.SISTIK.connected ? 'Terhubung' : 'Menunggu Integrasi', unit: '', prog: false },
          { lbl: 'Siaga (Pemeliharaan)',    val: agg.satellites.SIAGA.connected ? 'Terhubung' : 'Menunggu Integrasi',  unit: '', prog: false },
          { lbl: 'Subdit Operasi Kapal Pengawas dan Pesawat Patroli', val: agg.satellites.OPERASI.connected ? 'Terhubung' : 'Menunggu Integrasi', unit: '', prog: false }
        ],
        stack: null,
        viz: null
      }
    ];

    var aknLabels = AKN_KATEGORI_LIST.map(function (kat) {
      if (kat === 'P3K') return 'PPPK';
      if (kat === 'P3K_PARUH_WAKTU') return 'PPPK Paruh';
      return kat.replace(/_/g, ' ');
    });
    var aknKes = AKN_KATEGORI_LIST.map(function (kat) {
      return Number(((n.akn.byKategori && n.akn.byKategori[kat]) || {}).keseluruhan) || 0;
    });
    var aknPoa = AKN_KATEGORI_LIST.map(function (kat) {
      return Number(((n.akn.byKategori && n.akn.byKategori[kat]) || {}).poa) || 0;
    });

    var executiveGrid = [
      {
        unit: 'Tata Usaha',
        satelit: 'SIKAP',
        satTone: 'sikap',
        drill: 'anggaran',
        connected: !!s.connected,
        indikatorKunci: 'Anggaran SP2D',
        capaian: 'Rp ' + _dashCompact(ang.realisasiSP2D) + ' (' + _dashFmtDecId(ang.sp2dPct, 1) + '%)',
        pembanding: 'Akrual ' + _dashFmtDecId(ang.akrualPct, 1) + '% \u00B7 Pagu Rp ' + _dashCompact(ang.paguTotal),
        statusTeks: s.connected ? 'Data Terbaru' : 'Terputus',
        statusTone: s.connected ? 'ok' : 'warn'
      },
      {
        unit: 'BMN & Pengadaan',
        satelit: 'SIKAP',
        satTone: 'sikap',
        drill: 'bmn',
        connected: !!s.connected,
        indikatorKunci: 'Aset & Paket',
        capaian: _dashIntId(s.bmn.totalUnit) + ' unit \u00B7 ' + _dashIntId(s.paket.totalPaket) + ' paket',
        pembanding: 'Rusak berat ' + s.bmn.kondisi.RUSAK_BERAT + ' \u00B7 BAST ' + _dashIntId(s.paket.selesaiBastCount || 0) + '/' + _dashIntId(s.paket.totalPaket) + ' (' + _dashFmtDecId(s.paket.avgProgresFisik, 1) + '%)',
        statusTeks: !s.connected ? 'Terputus'
          : ((s.paket.terlambatCount || 0) > 0 ? (s.paket.terlambatCount + ' Kontrak Terlambat')
            : ((s.paket.kritisCount || 0) > 0 ? (s.paket.kritisCount + ' Kontrak Kritis')
              : (s.bmn.dalamPenghapusan > 0 ? (s.bmn.dalamPenghapusan + ' Penghapusan') : 'Terkendali'))),
        statusTone: !s.connected ? 'warn'
          : ((s.paket.terlambatCount || 0) > 0 ? 'crit'
            : ((s.bmn.kondisi.RUSAK_BERAT > 0 || (s.paket.kritisCount || 0) > 0) ? 'warn' : 'ok'))
      },
      {
        unit: 'Pengawakan',
        satelit: 'Nakhoda',
        satTone: 'nakhoda',
        drill: 'awak',
        connected: !!n.connected,
        indikatorKunci: 'AKN & Sijil',
        capaian: _dashIntId(n.akn.poa) + ' / ' + _dashIntId(n.akn.keseluruhan) + ' awak',
        pembanding: n.sijil.laikAwak + '/' + (n.sijil.totalKapalEvaluasi || totalArmada) + ' laik sijil \u00B7 ' + n.kompetensi.kedaluwarsa + ' habis',
        statusTeks: !n.connected ? 'Terputus' : (s.kepegawaian.disparitasNakhoda > 0 ? (s.kepegawaian.disparitasNakhoda + ' Disparitas') : 'Sesuai'),
        statusTone: !n.connected ? 'warn' : (s.kepegawaian.disparitasNakhoda > 0 ? 'warn' : 'ok')
      },
      {
        unit: 'Direktorat',
        satelit: 'Pusat',
        satTone: 'pusat',
        drill: 'kegiatan',
        connected: true,
        indikatorKunci: 'Kegiatan Tahun Berjalan',
        capaian: _dashIntId(p.kegiatanYtd) + ' kegiatan',
        pembanding: _dashIntId(p.kegiatanPeriode) + ' periode ini' + (p.terakhirDicatat ? (' \u00B7 ' + _dashFmtDateId(p.terakhirDicatat)) : ''),
        statusTeks: 'Aktif',
        statusTone: 'ok'
      },
      {
        unit: 'Logistik',
        satelit: 'Sistik',
        satTone: 'neut',
        drill: null,
        connected: !!(agg.satellites.SISTIK && agg.satellites.SISTIK.connected),
        indikatorKunci: 'BBM & Perbekalan',
        capaian: (agg.satellites.SISTIK && agg.satellites.SISTIK.connected) ? 'Terhubung' : '\u2014',
        pembanding: (agg.satellites.SISTIK && agg.satellites.SISTIK.connected) ? 'Aktif' : 'Belum terhubung',
        statusTeks: (agg.satellites.SISTIK && agg.satellites.SISTIK.connected) ? 'Data Terbaru' : 'Menunggu Integrasi',
        statusTone: (agg.satellites.SISTIK && agg.satellites.SISTIK.connected) ? 'ok' : 'neut'
      },
      {
        unit: 'Pemeliharaan',
        satelit: 'Siaga',
        satTone: 'neut',
        drill: 'armada',
        connected: !!(agg.satellites.SIAGA && agg.satellites.SIAGA.connected),
        indikatorKunci: 'Pemeliharaan & Galangan',
        capaian: galanganCount + ' galangan',
        pembanding: siapCount + '/' + totalArmada + ' siap',
        statusTeks: (agg.satellites.SIAGA && agg.satellites.SIAGA.connected) ? 'Data Terbaru' : 'Menunggu Integrasi',
        statusTone: (agg.satellites.SIAGA && agg.satellites.SIAGA.connected) ? 'ok' : 'neut'
      },
      {
        unit: 'Operasi',
        satelit: 'Operasi',
        satTone: (agg.operasi && agg.operasi.connected) ? 'radar' : 'neut',
        drill: 'operasi',
        connected: !!(agg.operasi && agg.operasi.connected),
        indikatorKunci: (agg.operasi && agg.operasi.connected) ? 'Penindakan & Rumpon' : 'Hari Layar & WPP',
        capaian: (agg.operasi && agg.operasi.connected)
          ? (_dashIntId(agg.operasi.kapal.total) + ' kapal \u00B7 ' + _dashIntId(agg.operasi.rumpon.totalObjek) + ' rumpon')
          : (opCount + ' operasi \u00B7 ' + pangkalanCount + ' pangkalan'),
        pembanding: (agg.operasi && agg.operasi.connected)
          ? (_dashIntId(agg.operasi.kapal.kii) + ' KII \u00B7 ' + _dashIntId(agg.operasi.kapal.kia) + ' KIA \u00B7 ' + agg.operasi.kapal.wppAktif + ' WPP')
          : 'WPP 571\u2013718',
        statusTeks: (agg.operasi && agg.operasi.connected) ? 'Data Terbaru' : 'Menunggu Integrasi',
        statusTone: (agg.operasi && agg.operasi.connected) ? 'ok' : 'neut'
      }
    ];

    var opTopNegara = opConn ? (op.kapal.topNegaraKia || _dashTopNegaraFromMap(op.kapal.byKebangsaan, opKia)) : [];
    var opTopKat = opConn ? (op.kapal.topKategori || _dashTopKatFromMap(op.kapal.byKategori, opTotalKapal)) : [];
    var opTopWpp = opConn ? (op.kapal.topWpp || _dashTopWppFromMap(op.kapal.byWpp)) : [];
    var opTopAlkap = opConn ? (op.kapal.topAlkap || _dashTopAlkapFromMap(op.kapal.byAlkap)) : [];
    var opRumponJenis = opConn ? Object.keys((op.rumpon && op.rumpon.byJenis) || {}).map(function (k) {
      return { label: k, count: Number(op.rumpon.byJenis[k]) || 0 };
    }).sort(function (a, b) { return b.count - a.count; }) : [];
    var wppMapObj = _dashBuildWppMap(fleet, op);
    var kapalTeraktifList = fleet.slice().sort(function (a, b) { return b.hariOperasi - a.hariOperasi; }).slice(0, 5);

    var overviewHighlights = {
      operasi: {
        connected: opConn,
        totalKapal: opTotalKapal,
        kii: opKii,
        kia: opKia,
        kiiPct: opTotalKapal > 0 ? Math.round(opKii / opTotalKapal * 1000) / 10 : 0,
        kiaPct: opTotalKapal > 0 ? Math.round(opKia / opTotalKapal * 1000) / 10 : 0,
        wppAktif: opConn && op.kapal ? (Number(op.kapal.wppAktif) || opTopWpp.length) : 0,
        latestDate: opConn && op.kapal ? (op.kapal.latestDate || '') : '',
        topNegaraKia: opTopNegara.slice(0, 5),
        topKategori: opTopKat.slice(0, 5),
        topWpp: opTopWpp.slice(0, 5),
        topAlkap: opTopAlkap.slice(0, 5),
        rumpon: {
          totalObjek: opRumponObj,
          totalRecord: opConn && op.rumpon ? (Number(op.rumpon.totalRecord) || 0) : 0,
          byJenis: opRumponJenis
        }
      },
      armada: {
        total: totalArmada,
        operasional: opCount,
        siapPangkalan: pangkalanCount,
        galangan: galanganCount,
        byClass: wppMapObj.fleetSummary.byClass,
        kapalTeraktif: kapalTeraktifList.map(function (k) {
          return {
            id: k.id,
            nama: k.nama,
            kelasRomawi: k.kelasRomawi,
            kelasLabel: k.kelasLabel,
            wpp: k.wpp,
            pangkalan: (typeof utils_normPangkalanLabel === 'function') ? utils_normPangkalanLabel(k.pangkalan) : k.pangkalan,
            hariOperasi: k.hariOperasi,
            status: k.status,
            statusLabel: k.statusLabel
          };
        })
      }
    };

    var ikuSummary = null;
    if (typeof _ikuComputeSummary === 'function') {
      try {
        ikuSummary = _ikuComputeSummary((agg.meta && agg.meta.year) || new Date().getFullYear(), null);
      } catch (eIku) {
        Logger.log('[dashboard_getOverview] ikuSummary skipped: ' + eIku.message);
      }
    }

    var data = {
      periode: agg.meta.periodeAktif,
      meta: agg.meta,
      satellites: agg.satellites,
      ikuSummary: ikuSummary,
      headline: headline,
      divisi: divisi,
      executiveGrid: executiveGrid,
      overviewHighlights: overviewHighlights,
      paguTotal: ang.paguTotal,
      sikap: s,
      nakhoda: n,
      pusat: p,
      operasi: op,
      wppMap: wppMapObj,
      charts: {
        trendMonths: months,
        realisasi: { sp2d: ang.sp2dMonthly, akrual: ang.akrualMonthly },
        aknPostur: { labels: aknLabels, keseluruhan: aknKes, poa: aknPoa },
        armadaStatus: [
          { label: 'Operasional di Laut', val: opCount,        tone: 'deep' },
          { label: 'Siap di Pangkalan',   val: pangkalanCount, tone: 'ok' },
          { label: 'Galangan',            val: galanganCount,  tone: 'warn' }
        ],
        hariOperasi: { kapal: months.map(function () { return 0; }), pesawat: months.map(function () { return 0; }) },
        kesiapan: { siap: siapCount, tidakSiap: galanganCount, totalArmada: totalArmada },
        penindakan: [],
        kapalTeraktif: kapalTeraktifList.map(function (k) { return { label: k.nama, val: k.hariOperasi }; }),
        hariTanpaKapal: 0
      }
    };

    return { success: true, data: data };
  } catch (e) {
    Logger.log('[dashboard_getOverview] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// PROFIL KAPAL (TERFEDERASI)
// ===========================================================================

function dashboard_profilKapal(token, params) {
  try {
    _dashAssertApproved(token);
    var p = params || {};
    var kapalId = String(p.kapalId || '').trim();
    if (!kapalId) return { success: false, error: 'kapalId wajib diisi.' };

    var fleetSeed = null;
    for (var fi = 0; fi < FLEET_34_TACTICAL_SEED.length; fi++) {
      if (FLEET_34_TACTICAL_SEED[fi].id === kapalId) {
        fleetSeed = FLEET_34_TACTICAL_SEED[fi];
        break;
      }
    }

    var kapalInfo = _dashKapalInfo(kapalId);
    if (!kapalInfo && fleetSeed) {
      kapalInfo = {
        kapalId: fleetSeed.id,
        nama: fleetSeed.nama,
        kelas: fleetSeed.kelas,
        homebaseUpt: fleetSeed.pangkalan,
        statusAktif: fleetSeed.status !== 'GALANGAN'
      };
    }
    if (!kapalInfo) {
      return { success: false, error: 'Kapal dengan ID ' + kapalId + ' tidak ditemukan di master.' };
    }
    var clsInfo = _dashResolveShipClass(
      kapalInfo.kelasKapal || (fleetSeed && fleetSeed.kelasKapal),
      kapalInfo.kelas || (fleetSeed && fleetSeed.kelas),
      kapalInfo.panjangMeter || (fleetSeed && fleetSeed.panjangMeter)
    );
    kapalInfo.kelasKapal = clsInfo.kelasKapal;
    kapalInfo.kelasRomawi = clsInfo.kelasRomawi;
    kapalInfo.kelasLabel = clsInfo.kelasLabel;
    kapalInfo.kelasRentang = clsInfo.kelasRentang;
    kapalInfo.panjangMeter = clsInfo.panjangMeter;
    if (fleetSeed) {
      kapalInfo.wpp = kapalInfo.wppDefault || fleetSeed.wpp;
      kapalInfo.statusTaktis = fleetSeed.status;
      kapalInfo.komandan = fleetSeed.komandan;
      kapalInfo.pangkalan = kapalInfo.pangkalanHomebase || fleetSeed.pangkalan;
      kapalInfo.hariOperasi = fleetSeed.hari;
      kapalInfo.lat = fleetSeed.lat;
      kapalInfo.lng = fleetSeed.lng;
    } else {
      kapalInfo.wpp = kapalInfo.wppDefault || '';
      kapalInfo.pangkalan = kapalInfo.pangkalanHomebase || kapalInfo.homebaseUpt || '';
    }

    var spesifikasiMesin = _dashGetKapalMesin(kapalId);
    var dataOverhaul = _dashGetKapalOverhaul(kapalId);
    var totalAnomaliOverhaul = (dataOverhaul && dataOverhaul.unitMesin)
      ? dataOverhaul.unitMesin.filter(function (u) { return u.statusOverhaul === 'PERLU_VERIFIKASI'; }).length
      : 0;

    // Tarik penugasan awak aktif kapal dari satelit Nakhoda
    var nakhodaKeys = [PROP_KEY.NAKHODA_SS_ID, PROP_KEY.AWAK_SS_ID];
    var tgsRes = readSatelliteRows(nakhodaKeys, SHEET_NAKHODA.PENUGASAN_KAPAL, true);
    var awakRes = readSatelliteRows(nakhodaKeys, SHEET_NAKHODA.MASTER_AWAK, false);
    var awakMap = {};
    (awakRes.rows || []).forEach(function (a) {
      awakMap[String(a['PegawaiID'] || '')] = a;
    });

    var todayStr = Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd');
    var kruAktif = (tgsRes.rows || []).filter(function (t) {
      if (String(t['KapalID'] || '').trim() !== kapalId) return false;
      var tglTurun = String(t['TanggalTurun'] || '').trim();
      return !tglTurun || tglTurun >= todayStr;
    }).map(function (t) {
      var peg = awakMap[String(t['PegawaiID'] || '')] || {};
      return {
        pegawaiId: String(t['PegawaiID'] || ''),
        nama: String(peg['Nama'] || t['PegawaiID'] || ''),
        posSijil: String(t['PosSijil'] || ''),
        kategori: String(peg['KategoriKepegawaian'] || ''),
        tanggalNaik: String(t['TanggalNaik'] || '')
      };
    });

    // Tarik BMN melekat pada kapal dari satelit SIKAP
    var sikapKeys = [PROP_KEY.SIKAP_SS_ID, PROP_KEY.TU_SS_ID];
    var bmnRes = readSatelliteRows(sikapKeys, SHEET_SIKAP.BMN_ASET, true);
    var asetKapal = (bmnRes.rows || []).filter(function (b) {
      return String(b['KapalID'] || '').trim() === kapalId;
    });
    var asetList = asetKapal.slice(0, 25).map(function (b) {
      return {
        kodeBarang: String(b['KodeBarang'] || b['AsetID'] || ''),
        namaBarang: String(b['NamaBarang'] || b['NamaAset'] || ''),
        kondisi: String(b['Kondisi'] || 'BAIK'),
        nilaiBuku: Number(b['NilaiBuku']) || 0
      };
    });

    var totalNilaiBmn = asetKapal.reduce(function (sum, b) {
      return sum + (Number(b['NilaiBuku']) || 0);
    }, 0);
    var statusKesiapan = fleetSeed ? (fleetSeed.status !== 'GALANGAN') : kapalInfo.statusAktif;
    var dockingAktif = fleetSeed ? (fleetSeed.status === 'GALANGAN') : false;
    var statusTaktis = fleetSeed ? fleetSeed.status : (statusKesiapan ? 'OPERASIONAL' : 'GALANGAN');
    var statusLabel = statusTaktis === 'OPERASIONAL' ? 'Operasional di Laut'
      : (statusTaktis === 'SIAP_PANGKALAN' ? 'Siap di Pangkalan' : 'Pemeliharaan Galangan');
    kapalInfo.statusTaktis = statusTaktis;
    kapalInfo.statusLabel = statusLabel;

    return {
      success: true,
      data: {
        kapal: kapalInfo,
        summary: {
          statusKesiapan: statusKesiapan,
          statusTaktis: statusTaktis,
          statusLabel: statusLabel,
          statusKesiapanPeriode: getCurrentPeriode(),
          penyebabTidakSiap: dockingAktif ? 'Pemeliharaan terencana di galangan' : '',
          dockingAktif: dockingAktif,
          lokasiDocking: dockingAktif && fleetSeed ? fleetSeed.pangkalan : '',
          totalHariOperasiLaut: fleetSeed ? fleetSeed.hari : 0,
          totalKruAktif: kruAktif.length,
          kapasitasAbk: kapalInfo.jumlahAbk || null,
          estimasiEnduranceJam: kapalInfo.estimasiEnduranceJam || null,
          estimasiEnduranceHari: kapalInfo.estimasiEnduranceHari || null,
          totalAnomaliOverhaul: totalAnomaliOverhaul,
          totalBmnKapal: asetKapal.length,
          totalNilaiBmn: totalNilaiBmn,
          totalNilaiBmnLabel: totalNilaiBmn > 0 ? ('Rp ' + _dashCompact(totalNilaiBmn)) : '\u2014'
        },
        spesifikasiMesin: spesifikasiMesin,
        dataOverhaul: dataOverhaul,
        kruAktif: kruAktif,
        asetKapal: asetList,
        riwayat: {
          kesiapan: [], docking: [], operasiLaut: [], operasiUdara: [], amunisi: [], bbm: [], marabahaya: []
        }
      }
    };
  } catch (e) {
    Logger.log('[dashboard_profilKapal] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// LIVE-SYNC HEARTBEAT
// ===========================================================================

function app_getSyncState(token) {
  try {
    var session = _requireSession(token);
    assertScope(session, null, null);

    var cache = CacheService.getScriptCache();
    var txVersion = Number(cache.get('DASH_TX_VERSION') || '0');

    var cachedNotif = cache.get('SYNC_UNREAD_' + session.userId);
    var unreadNotif = cachedNotif !== null ? Number(cachedNotif) : null;

    var queueCount = null;
    if (session.role === ROLE.SUPERADMIN || session.role === ROLE.DIREKTUR || session.role === ROLE.KADIV) {
      var cachedQueue = cache.get('SYNC_QUEUE_' + session.userId);
      queueCount = cachedQueue !== null ? Number(cachedQueue) : null;
    }

    var lastTxMeta = null;
    var cachedMeta = cache.get('METADATA_LAST_TX');
    if (cachedMeta) {
      try { lastTxMeta = JSON.parse(cachedMeta); } catch (eM) {}
    }
    if (!lastTxMeta) {
      try {
        var propMeta = PropertiesService.getScriptProperties().getProperty('METADATA_LAST_TX');
        if (propMeta) lastTxMeta = JSON.parse(propMeta);
      } catch (eP) {}
    }

    return {
      success: true,
      data: {
        txVersion: txVersion,
        unreadNotif: unreadNotif,
        queueCount: queueCount,
        lastTxMetadata: lastTxMeta,
        serverTime: new Date().toISOString()
      }
    };
  } catch (e) {
    Logger.log('[app_getSyncState] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// 34 KAPAL PENGAWAS BESAR & SCORING ENGINE KAPAL TERBAIK
// ===========================================================================

var SHIP_CLASS_META = {
  KELAS_I:   { kelasKapal: 'KELAS_I',   kelasRomawi: 'I',   kelasLabel: 'Kelas I',   kelasRentang: '> 60 m',  defaultPanjang: 60 },
  KELAS_II:  { kelasKapal: 'KELAS_II',  kelasRomawi: 'II',  kelasLabel: 'Kelas II',  kelasRentang: '40\u201360 m', defaultPanjang: 42 },
  KELAS_III: { kelasKapal: 'KELAS_III', kelasRomawi: 'III', kelasLabel: 'Kelas III', kelasRentang: '28\u201340 m', defaultPanjang: 32 },
  KELAS_IV:  { kelasKapal: 'KELAS_IV',  kelasRomawi: 'IV',  kelasLabel: 'Kelas IV',  kelasRentang: '18\u201328 m', defaultPanjang: 22 },
  KELAS_V:   { kelasKapal: 'KELAS_V',   kelasRomawi: 'V',   kelasLabel: 'Kelas V',   kelasRentang: '< 18 m',  defaultPanjang: 14 }
};

function _dashResolveShipClass(kelasToken, seriesName, panjangMeter) {
  var tok = String(kelasToken || '').trim().toUpperCase();
  var ser = String(seriesName || '').trim().toUpperCase();
  var len = Number(panjangMeter) || 0;
  var key = '';
  if (SHIP_CLASS_META[tok]) {
    key = tok;
  } else if (ser.indexOf('ORCA') !== -1) {
    key = 'KELAS_I';
    if (!len) len = 60;
  } else if (ser.indexOf('PAUS') !== -1 || ser.indexOf('BARAKUDA') !== -1) {
    key = 'KELAS_II';
    if (!len) len = 42;
  } else if (ser.indexOf('TUTUL') !== -1) {
    key = 'KELAS_II';
    if (!len) len = 40;
  } else if (ser.indexOf('MACAN') !== -1) {
    key = 'KELAS_II';
    if (!len) len = 36;
  } else if (ser.indexOf('HIU') !== -1) {
    key = 'KELAS_III';
    if (!len) len = 32;
  } else if (ser.indexOf('AKAR') !== -1) {
    key = 'KELAS_IV';
    if (!len) len = 22;
  } else if (len > 60) {
    key = 'KELAS_I';
  } else if (len >= 40) {
    key = 'KELAS_II';
  } else if (len >= 28) {
    key = 'KELAS_III';
  } else if (len >= 18) {
    key = 'KELAS_IV';
  } else {
    key = 'KELAS_V';
    if (!len) len = 14;
  }
  var m = SHIP_CLASS_META[key] || SHIP_CLASS_META.KELAS_III;
  return {
    kelasKapal: m.kelasKapal,
    kelasRomawi: m.kelasRomawi,
    kelasLabel: m.kelasLabel,
    kelasRentang: m.kelasRentang,
    panjangMeter: len || m.defaultPanjang
  };
}

function _dashIntId(v) {
  var n = Math.round(Number(v) || 0);
  var sign = n < 0 ? '-' : '';
  var s = String(Math.abs(n));
  return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function _dashFmtDecId(n, digits) {
  var d = (digits !== undefined && digits !== null) ? digits : 1;
  return Number(n || 0).toFixed(d).replace('.', ',');
}

function _dashFmtDateId(v) {
  if (!v) return '\u2014';
  var d = new Date(v);
  if (isNaN(d)) return '\u2014';
  var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
  return d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear();
}

var FLEET_34_TACTICAL_SEED = [
  { id: 'KP-ORCA-01',      nama: 'KP. ORCA 01',      wpp: '715', hari: 36, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Tual/Ambon', komandan: 'Kapten Laut M. Ridwan',   lat: 2.10,  lng: 127.30 },
  { id: 'KP-ORCA-02',      nama: 'KP. ORCA 02',      wpp: '571', hari: 60, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Belawan',    komandan: 'Kapten Laut B. Prasetyo', lat: 4.10,  lng: 99.10 },
  { id: 'KP-ORCA-03',      nama: 'KP. ORCA 03',      wpp: '711', hari: 44, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Batam',      komandan: 'Kapten Laut H. Sitorus',  lat: 4.35,  lng: 107.15 },
  { id: 'KP-ORCA-04',      nama: 'KP. ORCA 04',      wpp: '712', hari: 44, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Jakarta',    komandan: 'Kapten Laut D. Kusuma',   lat: -4.40, lng: 109.85 },
  { id: 'KP-ORCA-05',      nama: 'KP. ORCA 05',      wpp: '715', hari: 69, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Bitung',     komandan: 'Kapten Laut Y. Manoppo',  lat: 0.45,  lng: 126.45 },
  { id: 'KP-ORCA-06',      nama: 'KP. ORCA 06',      wpp: '713', hari: 41, status: 'OPERASIONAL',    kelas: 'ORCA',       kelasKapal: 'KELAS_I',   panjangMeter: 60, pangkalan: 'Pangkalan Benoa',      komandan: 'Kapten Laut W. Sudarma',  lat: -1.35, lng: 117.75 },
  { id: 'KP-BARAKUDA-01',  nama: 'KP. BARAKUDA 01',  wpp: '712', hari: 42, status: 'OPERASIONAL',    kelas: 'BARAKUDA',   kelasKapal: 'KELAS_II',  panjangMeter: 42, pangkalan: 'Pangkalan Jakarta',    komandan: 'Penata T. Gunawan',       lat: -5.55, lng: 110.95 },
  { id: 'KP-PAUS-01',      nama: 'KP. PAUS 01',      wpp: '715', hari: 37, status: 'OPERASIONAL',    kelas: 'PAUS',       kelasKapal: 'KELAS_II',  panjangMeter: 42, pangkalan: 'Pangkalan Ambon',      komandan: 'Penata A. Pattipeilohy',  lat: -1.30, lng: 127.55 },
  { id: 'KP-HM-TUTUL-01',  nama: 'KP. H.M. TUTUL 01',wpp: '713', hari: 54, status: 'OPERASIONAL',    kelas: 'TUTUL',      kelasKapal: 'KELAS_II',  panjangMeter: 40, pangkalan: 'Pangkalan Kupang',     komandan: 'Penata F. Djami',         lat: -3.20, lng: 118.45 },
  { id: 'KP-HM-TUTUL-02',  nama: 'KP. H.M. TUTUL 02',wpp: '713', hari: 63, status: 'OPERASIONAL',    kelas: 'TUTUL',      kelasKapal: 'KELAS_II',  panjangMeter: 40, pangkalan: 'Pangkalan Tarakan',    komandan: 'Penata R. Simbolon',      lat: -4.65, lng: 119.05 },
  { id: 'KP-HIU-MACAN-04', nama: 'KP. HIU MACAN 04', wpp: '713', hari: 46, status: 'OPERASIONAL',    kelas: 'HIU_MACAN',  kelasKapal: 'KELAS_II',  panjangMeter: 36, pangkalan: 'Pangkalan Pontianak',  komandan: 'Penata E. Subroto',       lat: -5.40, lng: 120.75 },
  { id: 'KP-HIU-MACAN-06', nama: 'KP. HIU MACAN 06', wpp: '718', hari: 17, status: 'OPERASIONAL',    kelas: 'HIU_MACAN',  kelasKapal: 'KELAS_II',  panjangMeter: 36, pangkalan: 'Pangkalan Tual',       komandan: 'Penata I. Wattimena',     lat: -7.20, lng: 137.00 },
  { id: 'KP-HIU-01',       nama: 'KP. HIU 01',       wpp: '571', hari: 46, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Belawan',    komandan: 'Penata K. Siregar',       lat: 2.85,  lng: 100.65 },
  { id: 'KP-HIU-02',       nama: 'KP. HIU 02',       wpp: '714', hari: 45, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Ambon',      komandan: 'Penata J. Sahertian',     lat: -4.80, lng: 128.50 },
  { id: 'KP-HIU-04',       nama: 'KP. HIU 04',       wpp: '712', hari: 41, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Cilacap',    komandan: 'Penata B. Suharsono',     lat: -4.35, lng: 112.40 },
  { id: 'KP-HIU-05',       nama: 'KP. HIU 05',       wpp: '715', hari: 45, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Bitung',     komandan: 'Penata M. Runtunuwu',     lat: 2.55,  lng: 124.70 },
  { id: 'KP-HIU-07',       nama: 'KP. HIU 07',       wpp: '713', hari: 33, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Makassar',   komandan: 'Penata L. Daeng Masiri',  lat: -6.95, lng: 119.00 },
  { id: 'KP-HIU-08',       nama: 'KP. HIU 08',       wpp: '571', hari: 36, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Lampulo',    komandan: 'Penata T. Iskandar',      lat: 5.45,  lng: 96.45 },
  { id: 'KP-HIU-09',       nama: 'KP. HIU 09',       wpp: '712', hari: 28, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Cirebon',    komandan: 'Penata S. Wibowo',        lat: -5.65, lng: 109.05 },
  { id: 'KP-HIU-10',       nama: 'KP. HIU 10',       wpp: '712', hari: 22, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Banyuwangi', komandan: 'Penata N. Hidayat',       lat: -6.10, lng: 114.35 },
  { id: 'KP-HIU-11',       nama: 'KP. HIU 11',       wpp: '711', hari: 53, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Batam',      komandan: 'Penata A. Tanjung',       lat: 4.15,  lng: 109.10 },
  { id: 'KP-HIU-12',       nama: 'KP. HIU 12',       wpp: '571', hari: 43, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Sibolga',    komandan: 'Penata P. Lumban Gaol',   lat: 1.55,  lng: 98.10 },
  { id: 'KP-HIU-13',       nama: 'KP. HIU 13',       wpp: '715', hari: 32, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Ternate',    komandan: 'Penata O. Tomagola',      lat: 0.95,  lng: 129.15 },
  { id: 'KP-HIU-14',       nama: 'KP. HIU 14',       wpp: '715', hari: 36, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Sorong',     komandan: 'Penata Y. Rumbiak',       lat: -0.45, lng: 130.65 },
  { id: 'KP-HIU-15',       nama: 'KP. HIU 15',       wpp: '716', hari: 23, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Tahuna',     komandan: 'Penata S. Makagiansar',   lat: 3.85,  lng: 122.40 },
  { id: 'KP-HIU-16',       nama: 'KP. HIU 16',       wpp: '711', hari: 67, status: 'OPERASIONAL',    kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Ranai',      komandan: 'Penata D. Natuna',        lat: 2.35,  lng: 108.55 },
  { id: 'KP-AKAR-BAHAR-01',nama: 'KP. AKAR BAHAR 01',wpp: 'Pangkalan', hari: 35, status: 'SIAP_PANGKALAN', kelas: 'AKAR_BAHAR', kelasKapal: 'KELAS_IV',  panjangMeter: 22, pangkalan: 'Pangkalan Jakarta',    komandan: 'Penata K. Hartono',       lat: -5.90, lng: 105.85 },
  { id: 'KP-HIU-MACAN-01', nama: 'KP. HIU MACAN 01', wpp: 'Pangkalan', hari: 60, status: 'SIAP_PANGKALAN', kelas: 'HIU_MACAN',  kelasKapal: 'KELAS_II',  panjangMeter: 36, pangkalan: 'Pangkalan Batam',      komandan: 'Penata M. Basri',         lat: 1.45,  lng: 103.35 },
  { id: 'KP-HIU-MACAN-05', nama: 'KP. HIU MACAN 05', wpp: 'Pangkalan', hari: 42, status: 'SIAP_PANGKALAN', kelas: 'HIU_MACAN',  kelasKapal: 'KELAS_II',  panjangMeter: 36, pangkalan: 'Pangkalan Batam',      komandan: 'Penata G. Rangkuti',      lat: 0.15,  lng: 104.60 },
  { id: 'KP-HIU-03',       nama: 'KP. HIU 03',       wpp: 'Pangkalan', hari: 53, status: 'SIAP_PANGKALAN', kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Batam',      komandan: 'Penata Z. Abidin',        lat: 1.35,  lng: 105.05 },
  { id: 'KP-HIU-06',       nama: 'KP. HIU 06',       wpp: 'Pangkalan', hari: 38, status: 'SIAP_PANGKALAN', kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Jakarta',    komandan: 'Penata E. Permana',       lat: -5.45, lng: 107.30 },
  { id: 'KP-HIU-17',       nama: 'KP. HIU 17',       wpp: 'Pangkalan', hari: 48, status: 'SIAP_PANGKALAN', kelas: 'HIU',        kelasKapal: 'KELAS_III', panjangMeter: 32, pangkalan: 'Pangkalan Batam',      komandan: 'Penata R. Lubis',         lat: -0.85, lng: 104.95 },
  { id: 'KP-BARAKUDA-02',  nama: 'KP. BARAKUDA 02',  wpp: 'Galangan',  hari: 67, status: 'GALANGAN',       kelas: 'BARAKUDA',   kelasKapal: 'KELAS_II',  panjangMeter: 42, pangkalan: 'Galangan Jakarta',     komandan: 'Penata A. Wijaya',        lat: -6.40, lng: 107.60 },
  { id: 'KP-HIU-MACAN-03', nama: 'KP. HIU MACAN 03', wpp: 'Galangan',  hari: 36, status: 'GALANGAN',       kelas: 'HIU_MACAN',  kelasKapal: 'KELAS_II',  panjangMeter: 36, pangkalan: 'Galangan Lamongan',    komandan: 'Penata H. Soebagio',      lat: -6.90, lng: 112.45 }
];

function _dashGetTacticalFleet(lautYtd) {
  var txHari = {};
  if (lautYtd && lautYtd.length) {
    lautYtd.forEach(function (r) {
      var kid = String(r['KapalID'] || '').trim();
      if (!kid) return;
      txHari[kid] = (txHari[kid] || 0) + (Number(r['HariOperasi_Jumlah']) || 0);
    });
  }

  var masterMap = {};
  try {
    var mRows = sheetToObjects(openMasterSheet(SHEET_MASTER.KAPAL));
    (mRows || []).forEach(function (m) {
      var id = String(m['KapalID'] || '').trim();
      if (id) masterMap[id] = m;
    });
  } catch (eM) {}

  return FLEET_34_TACTICAL_SEED.map(function (k) {
    var m = masterMap[k.id] || {};
    var clsInfo = _dashResolveShipClass(
      m['KelasKapal'] || k.kelasKapal,
      m['Kelas'] || k.kelas,
      m['PanjangMeter'] || k.panjangMeter
    );
    var hari = txHari[k.id] ? txHari[k.id] : k.hari;
    var statusLbl = k.status === 'OPERASIONAL' ? 'Operasional di Laut'
      : (k.status === 'SIAP_PANGKALAN' ? 'Siap di Pangkalan' : 'Pemeliharaan Galangan');
    return {
      id: k.id,
      nama: k.nama,
      status: k.status,
      statusLabel: statusLbl,
      wpp: k.wpp,
      pangkalan: k.pangkalan,
      komandan: k.komandan,
      hariOperasi: hari,
      rerataNasional: 44,
      rerataPusat: 49,
      pctNasional: Math.round(hari / 44 * 100),
      pctPusat: Math.round(hari / 49 * 100),
      lat: k.lat,
      lng: k.lng,
      kelas: k.kelas,
      kelasKapal: clsInfo.kelasKapal,
      kelasRomawi: clsInfo.kelasRomawi,
      kelasLabel: clsInfo.kelasLabel,
      kelasRentang: clsInfo.kelasRentang,
      panjangMeter: clsInfo.panjangMeter
    };
  });
}

function dashboard_getTacticalFleet(token) {
  try {
    _dashAssertApproved(token);
    var fleet = _dashGetTacticalFleet([]);
    return {
      success: true,
      data: {
        fleet: fleet,
        totalArmada: 34,
        operasional: 26,
        siapPangkalan: 6,
        galangan: 2,
        rerataNasional: 44,
        rerataPusat: 49
      }
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

function dashboard_getMapOverview(token) {
  return dashboard_getTacticalFleet(token);
}

function dashboard_getScoringKapalTerbaik(token, filter) {
  try {
    _dashAssertApproved(token);
    filter = filter || {};
    var year = Number(filter.year) || new Date().getFullYear();
    var triwulan = Number(filter.triwulan) || Math.floor(new Date().getMonth() / 3) + 1;
    if (triwulan < 1 || triwulan > 4) triwulan = 1;

    var rawList = FLEET_34_TACTICAL_SEED.map(function (k, idx) {
      var clsInfo = _dashResolveShipClass(k.kelasKapal, k.kelas, k.panjangMeter);
      var statusLabel = k.status === 'OPERASIONAL' ? 'Operasional di Laut'
        : (k.status === 'SIAP_PANGKALAN' ? 'Siap di Pangkalan' : 'Pemeliharaan Galangan');
      var hari = Math.round(k.hari / 3.5);
      var kia = idx % 4 === 0 ? (idx % 8 === 0 ? 2 : 1) : 0;
      var kii = idx % 3 === 0 ? (idx % 6 === 0 ? 3 : 1) : 0;
      var rump = idx % 5 === 0 ? (idx % 10 === 0 ? 4 : 2) : 0;
      var riksa = Math.round((k.hari * 1.8) + (idx * 2));
      var valuasi = (kia * 12000000000) + (kii * 1500000000) + (rump * 45000000);
      var poinPenindakan = (15 * kia) + (5 * kii) + (3 * rump);
      return {
        id: k.id, nama: k.nama, kelas: k.kelas,
        kelasKapal: clsInfo.kelasKapal, kelasRomawi: clsInfo.kelasRomawi,
        kelasLabel: clsInfo.kelasLabel, panjangMeter: clsInfo.panjangMeter,
        wpp: k.wpp, pangkalan: k.pangkalan, komandan: k.komandan,
        status: k.status, statusLabel: statusLabel, eligiblePodium: k.status !== 'GALANGAN',
        hariLayar: hari, kia: kia, kii: kii, rumpon: rump,
        poinPenindakan: poinPenindakan, volumeRiksa: riksa, valuasi: valuasi
      };
    });

    var maxHari = 0, maxPoin = 0, maxRiksa = 0, maxValuasi = 0;
    rawList.forEach(function (r) {
      if (r.hariLayar > maxHari) maxHari = r.hariLayar;
      if (r.poinPenindakan > maxPoin) maxPoin = r.poinPenindakan;
      if (r.volumeRiksa > maxRiksa) maxRiksa = r.volumeRiksa;
      if (r.valuasi > maxValuasi) maxValuasi = r.valuasi;
    });

    rawList.forEach(function (r) {
      r.normHari = maxHari > 0 ? (r.hariLayar / maxHari) * 100 : 0;
      r.normPoin = maxPoin > 0 ? (r.poinPenindakan / maxPoin) * 100 : 0;
      r.normRiksa = maxRiksa > 0 ? (r.volumeRiksa / maxRiksa) * 100 : 0;
      r.normValuasi = maxValuasi > 0 ? (r.valuasi / maxValuasi) * 100 : 0;
      r.skor = Math.round(((0.40 * r.normHari) + (0.35 * r.normPoin) + (0.15 * r.normRiksa) + (0.10 * r.normValuasi)) * 10) / 10;
    });

    rawList.sort(function (a, b) {
      if (a.eligiblePodium !== b.eligiblePodium) return a.eligiblePodium ? -1 : 1;
      if (b.skor !== a.skor) return b.skor - a.skor;
      if (b.hariLayar !== a.hariLayar) return b.hariLayar - a.hariLayar;
      return b.poinPenindakan - a.poinPenindakan;
    });

    var sumHari = 0, sumTangkapan = 0, sumSkor = 0;
    var eligibleCount = 0, galanganCount = 0;
    rawList.forEach(function (r, idx) {
      r.rank = idx + 1;
      sumHari += r.hariLayar;
      sumTangkapan += (r.kia + r.kii);
      sumSkor += r.skor;
      if (r.eligiblePodium) eligibleCount++;
      else galanganCount++;
    });

    var twNames = ['TW I (Jan \u2013 Mar)', 'TW II (Apr \u2013 Jun)', 'TW III (Jul \u2013 Sep)', 'TW IV (Okt \u2013 Des)'];
    return {
      success: true,
      data: {
        year: year,
        triwulan: triwulan,
        triwulanLabel: twNames[triwulan - 1] + ' ' + year,
        totalArmada: 34,
        eligibleCount: eligibleCount,
        galanganCount: galanganCount,
        totalHariLayar: sumHari,
        totalTangkapan: sumTangkapan,
        rerataSkor: rawList.length > 0 ? Math.round((sumSkor / rawList.length) * 10) / 10 : 0,
        top3: rawList.filter(function (r) { return r.eligiblePodium; }).slice(0, 3),
        leaderboard: rawList
      }
    };
  } catch (e) {
    Logger.log('[dashboard_getScoringKapalTerbaik] ' + e.message);
    return { success: false, error: e.message };
  }
}

// ===========================================================================
// HELPERS INTERNAL
// ===========================================================================

function _dashAssertApproved(token) {
  var session = _requireSession(token);
  if (session.status !== USER_STATUS.APPROVED) {
    throw new Error('UNAUTHORIZED: Akun belum aktif.');
  }
  return session;
}

function _dashMelaporDetail() {
  return _dashMelaporDetailFromAgg(agg_collectAll(null, false));
}

function _dashMelaporDetailFromAgg(agg) {
  return [
    { label: 'Tata Usaha', divisiId: DIVISI_ID.TU,     melapor: !!(agg && agg.sikap && agg.sikap.melaporMingguIni) },
    { label: 'Operasi',    divisiId: DIVISI_ID.OPS,    melapor: !!(agg && agg.operasi && agg.operasi.melaporMingguIni) },
    { label: 'Intelijen',  divisiId: DIVISI_ID.INTEL,  melapor: false },
    { label: 'Pelayanan SPKP', divisiId: DIVISI_ID.PANTAU, melapor: false },
    { label: 'Perawatan',  divisiId: DIVISI_ID.RAWAT,  melapor: false },
    { label: 'Logistik',   divisiId: DIVISI_ID.LOG,    melapor: false },
    { label: 'Pengawakan', divisiId: DIVISI_ID.AWAK,   melapor: !!(agg && agg.nakhoda && agg.nakhoda.melaporMingguIni) }
  ];
}

function _dashConnectedCount(satellites) {
  return Object.keys(satellites || {}).filter(function (k) { return satellites[k] && satellites[k].connected; }).length;
}

function _dashBuildWppMap(fleet, operasi) {
  var rows = {};
  (WPP_NRI || []).forEach(function (w) {
    rows[w.WPPCode] = { kode: w.WPPCode, nama: w.NamaWilayah, kii: 0, kia: 0, penindakan: 0, rump: 0, rumpon: 0, cakupan: 0, laporan: 0, aktivitas: 0 };
  });
  var byClass = { KELAS_I: 0, KELAS_II: 0, KELAS_III: 0, KELAS_IV: 0, KELAS_V: 0 };
  var op = 0, siap = 0, gal = 0;
  (fleet || []).forEach(function (k) {
    if (rows[k.wpp]) rows[k.wpp].aktivitas += 1;
    var ck = k.kelasKapal || 'KELAS_III';
    byClass[ck] = (byClass[ck] || 0) + 1;
    if (k.status === 'OPERASIONAL') op++;
    else if (k.status === 'SIAP_PANGKALAN') siap++;
    else if (k.status === 'GALANGAN') gal++;
  });

  var opConnected = !!(operasi && operasi.connected);
  if (opConnected) {
    var kWpp = (operasi.kapal && operasi.kapal.byWpp) || {};
    Object.keys(kWpp).forEach(function (code) {
      if (!rows[code]) return;
      rows[code].kii = kWpp[code].kii || 0;
      rows[code].kia = kWpp[code].kia || 0;
      rows[code].penindakan = kWpp[code].total || 0;
    });
    var rWpp = (operasi.rumpon && operasi.rumpon.byWpp) || {};
    Object.keys(rWpp).forEach(function (code) {
      if (!rows[code]) return;
      rows[code].rump = rWpp[code] || 0;
      rows[code].rumpon = rWpp[code] || 0;
    });
  }

  var metrics = [{ key: 'aktivitas', label: 'Armada WPP', unit: 'kapal' }];
  if (opConnected) {
    metrics.push({ key: 'penindakan', label: 'Penindakan Kapal', unit: 'kasus' });
    metrics.push({ key: 'rumpon', label: 'Objek Rumpon', unit: 'objek' });
  }

  var topWppList = Object.keys(rows).map(function (c) {
    return { wpp: rows[c].nama, code: c, count: rows[c].aktivitas || 0 };
  }).filter(function (x) { return x.count > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 5);

  var pangkalanList = _dashBuildPangkalanMapList(fleet);

  return {
    metrics: metrics,
    rows: rows,
    tanpaWpp: 0,
    fleet: fleet,
    pangkalan: pangkalanList,
    topWpp: topWppList,
    operasiPoints: opConnected ? (operasi.points || null) : null,
    fleetSummary: {
      total: (fleet || []).length,
      operasional: op,
      siapPangkalan: siap,
      galangan: gal,
      byClass: byClass
    }
  };
}

function _dashBuildPangkalanMapList(fleet) {
  var list = (typeof UPT_PANGKALAN_PSDKP !== 'undefined' && UPT_PANGKALAN_PSDKP) ? UPT_PANGKALAN_PSDKP : [];
  var byUpt = {};
  if (typeof utils_findUptPangkalan === 'function') {
    (fleet || []).forEach(function (k) {
      var u = utils_findUptPangkalan(k.pangkalan || k.homebaseUpt || '');
      if (!u) return;
      if (!byUpt[u.id]) byUpt[u.id] = [];
      byUpt[u.id].push({
        id: k.id,
        nama: k.nama,
        kelasRomawi: k.kelasRomawi || '',
        statusLabel: k.statusLabel || ''
      });
    });
  }
  return list.map(function (u) {
    var ships = byUpt[u.id] || [];
    return {
      id: u.id,
      nama: u.nama,
      singkat: u.singkat,
      kelas: u.kelas,
      kelasNum: u.kelasNum,
      lokasi: u.lokasi,
      wpp: (u.wpp || []).slice(),
      satwas: (u.satwas || []).slice(),
      lat: u.lat,
      lng: u.lng,
      jumlahKapal: ships.length,
      kapal: ships
    };
  });
}

function _dashTopNegaraFromMap(byKebangsaan, totalKia) {
  var map = byKebangsaan || {};
  return Object.keys(map).filter(function (k) {
    return k && !/^indonesia$/i.test(k);
  }).sort(function (a, b) {
    return (map[b] - map[a]) || a.localeCompare(b);
  }).map(function (negara) {
    var cnt = Number(map[negara]) || 0;
    return { negara: negara, count: cnt, pct: totalKia > 0 ? Math.round(cnt / totalKia * 1000) / 10 : 0 };
  });
}

function _dashTopKatFromMap(byKategori, totalKapal) {
  var map = byKategori || {};
  return Object.keys(map).sort(function (a, b) {
    return (map[b] - map[a]) || a.localeCompare(b);
  }).map(function (kat) {
    var cnt = Number(map[kat]) || 0;
    return { label: kat, count: cnt, pct: totalKapal > 0 ? Math.round(cnt / totalKapal * 1000) / 10 : 0 };
  });
}

function _dashTopWppFromMap(byWpp) {
  var map = byWpp || {};
  return Object.keys(map).sort(function (a, b) {
    return ((map[b].total || 0) - (map[a].total || 0)) || a.localeCompare(b);
  }).map(function (code) {
    var w = map[code] || {};
    return { code: code, label: 'WPP ' + code, total: Number(w.total) || 0, kii: Number(w.kii) || 0, kia: Number(w.kia) || 0 };
  });
}

function _dashTopAlkapFromMap(byAlkap) {
  var map = byAlkap || {};
  return Object.keys(map).sort(function (a, b) {
    return (map[b] - map[a]) || a.localeCompare(b);
  }).slice(0, 5).map(function (label) {
    return { label: label, count: Number(map[label]) || 0 };
  });
}

function _dashSafeText(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, 'GMT+7', 'yyyy-MM-dd HH:mm:ss');
  }
  return String(v).trim();
}

function _dashSafeNum(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = Number(v);
  return isNaN(n) ? null : n;
}

function _dashKapalInfo(kapalId) {
  try {
    var rows = sheetToObjects(openMasterSheet(SHEET_MASTER.KAPAL));
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String(r['KapalID'] || '').trim() === kapalId) {
        var tahun = _dashSafeNum(r['TahunPembuatan']);
        var bbmLiter = _dashSafeNum(r['KapasitasBBMLiter']);
        var bbmKons = _dashSafeNum(r['KonsumsiBBMLiterJam']);
        var endJam = (bbmLiter > 0 && bbmKons > 0) ? Math.round((bbmLiter / bbmKons) * 10) / 10 : null;
        var endHari = endJam ? Math.round((endJam / 24) * 10) / 10 : null;
        var curYear = new Date().getFullYear();
        return {
          kapalId: String(r['KapalID']),
          nama: _dashSafeText(r['Nama']),
          kelas: _dashSafeText(r['Kelas']),
          kelasKapal: _dashSafeText(r['KelasKapal']),
          panjangMeter: _dashSafeNum(r['PanjangMeter']),
          lebarMeter: _dashSafeNum(r['LebarMeter']),
          tinggiMeter: _dashSafeNum(r['TinggiMeter']),
          saratMeter: _dashSafeNum(r['SaratMeter']),
          kecepatanKnot: _dashSafeNum(r['KecepatanKnot']),
          material: _dashSafeText(r['Material']),
          lokasiPembangunan: _dashSafeText(r['LokasiPembangunan']),
          tahunPembuatan: tahun,
          usiaKapalTahun: tahun ? (curYear - tahun) : null,
          kapasitasBbmLiter: bbmLiter,
          kapasitasBbmTeks: _dashSafeText(r['KapasitasBBMTeks']),
          konsumsiBbmLiterJam: bbmKons,
          estimasiEnduranceJam: endJam,
          estimasiEnduranceHari: endHari,
          jumlahAbk: _dashSafeNum(r['JumlahABK']),
          akomodasi: _dashSafeText(r['Akomodasi']),
          peralatanNavigasi: _dashSafeText(r['PeralatanNavigasi']),
          peralatanKomunikasi: _dashSafeText(r['PeralatanKomunikasi']),
          kendaliOperasi: _dashSafeText(r['KendaliOperasi']),
          wppDefault: _dashSafeText(r['WPPDefault']),
          pangkalanHomebase: _dashSafeText(r['PangkalanHomebase']),
          wilayahOperasiTeks: _dashSafeText(r['WilayahOperasiTeks']),
          fotoDriveId: _dashSafeText(r['FotoDriveID']),
          profilUpdatedAt: _dashSafeText(r['ProfilUpdatedAt']),
          homebaseUpt: _dashSafeText(r['Homebase_UPT']),
          statusAktif: r['StatusAktif'] === true || String(r['StatusAktif']).toUpperCase() === 'TRUE'
        };
      }
    }
  } catch (e) {}
  return null;
}

function _dashGetKapalMesin(kapalId) {
  try {
    var sheet = openMasterSheet(SHEET_MASTER.KAPAL_MESIN);
    if (!sheet) return null;
    var rows = sheetToObjects(sheet);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (_dashSafeText(r['KapalID']) === kapalId) {
        return {
          kapalId: kapalId,
          namaKapal: _dashSafeText(r['NamaKapal']),
          penanggungJawab: _dashSafeText(r['PenanggungJawab']),
          jumlahMesin: _dashSafeNum(r['JumlahMesin']),
          merkMesinUtama: _dashSafeText(r['MerkMesinUtama']),
          merkMesinBantu: _dashSafeText(r['MerkMesinBantu']),
          merkMesinHarbour: _dashSafeText(r['MerkMesinHarbour']),
          merkMesinEmergency: _dashSafeText(r['MerkMesinEmergency']),
          updatedAt: _dashSafeText(r['UpdatedAt']),
          updatedBy: _dashSafeText(r['UpdatedBy'])
        };
      }
    }
  } catch (e) {}
  return null;
}

function _dashBuildOverhaulSlot(unitName, kategori, merk, daya, seri, jamKerjaRaw, overhaulRaw) {
  var m = _dashSafeText(merk);
  var sr = _dashSafeText(seri);
  var jk = _dashSafeNum(jamKerjaRaw);
  var oh = _dashSafeNum(overhaulRaw);
  if (!m && !sr && (!jk || jk <= 0) && (!oh || oh <= 0)) return null;

  var jkNum = jk !== null ? jk : 0;
  var ohNum = oh !== null ? oh : 0;
  var selisih = null;
  var status = 'NORMAL';
  var catatan = '';

  if ((ohNum > 0 && jkNum > 0 && ohNum > jkNum) || jkNum >= 100000) {
    status = 'PERLU_VERIFIKASI';
    if (ohNum > jkNum && jkNum > 0) {
      catatan = 'Overhaul terakhir (' + ohNum + ' jam) melebihi jam kerja (' + jkNum + ' jam)';
    } else {
      catatan = 'Jam kerja outlier (' + jkNum + ' jam) perlu verifikasi pencatatan';
    }
  } else {
    selisih = (ohNum > 0 && jkNum >= ohNum) ? (jkNum - ohNum) : jkNum;
    if (kategori === 'UTAMA') {
      if (selisih >= 6000) status = 'JADWAL_OVERHAUL';
      else if (selisih >= 4000) status = 'MENDEKATI_OVERHAUL';
    } else {
      if (selisih >= 10000) status = 'JADWAL_OVERHAUL';
      else if (selisih >= 7500) status = 'MENDEKATI_OVERHAUL';
    }
  }

  return {
    unit: unitName,
    kategori: kategori,
    merk: m,
    daya: _dashSafeText(daya),
    seri: sr,
    jamKerja: jkNum,
    overhaulTerakhir: ohNum,
    selisihJam: selisih,
    statusOverhaul: status,
    catatan: catatan
  };
}

function _dashGetKapalOverhaul(kapalId) {
  try {
    var sheet = openMasterSheet(SHEET_MASTER.KAPAL_OVERHAUL);
    if (!sheet) return null;
    var rows = sheetToObjects(sheet);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (_dashSafeText(r['KapalID']) === kapalId) {
        var unitDefs = [
          ['Mesin Utama Kiri',    'UTAMA',     r['MerkMesinUtama'],     r['DayaMesinUtama'],     r['SeriUtamaKiri'],      r['JamKerjaUtamaKiri'],      r['OverhaulUtamaKiri']],
          ['Mesin Utama Kanan',   'UTAMA',     r['MerkMesinUtama'],     r['DayaMesinUtama'],     r['SeriUtamaKanan'],     r['JamKerjaUtamaKanan'],     r['OverhaulUtamaKanan']],
          ['Mesin Bantu Kiri',    'BANTU',     r['MerkMesinBantu'],     r['DayaMesinBantu'],     r['SeriBantuKiri'],      r['JamKerjaBantuKiri'],      r['OverhaulBantuKiri']],
          ['Mesin Bantu Kanan',   'BANTU',     r['MerkMesinBantu'],     r['DayaMesinBantu'],     r['SeriBantuKanan'],     r['JamKerjaBantuKanan'],     r['OverhaulBantuKanan']],
          ['Harbour Generator',   'HARBOUR',   r['MerkMesinHarbour'],   r['DayaMesinHarbour'],   r['SeriHarbourTengah'],  r['JamKerjaHarbourTengah'],  r['OverhaulHarbourTengah']],
          ['Emergency Generator', 'EMERGENCY', r['MerkMesinEmergency'], r['DayaMesinEmergency'], r['SeriEmergencyTengah'],r['JamKerjaEmergencyTengah'],r['OverhaulEmergencyTengah']]
        ];
        var units = [];
        for (var u = 0; u < unitDefs.length; u++) {
          var d = unitDefs[u];
          var slot = _dashBuildOverhaulSlot(d[0], d[1], d[2], d[3], d[4], d[5], d[6]);
          if (slot) units.push(slot);
        }
        return {
          kapalId: kapalId,
          penanggungJawab: _dashSafeText(r['PenanggungJawab']),
          merkShaftGenerator: _dashSafeText(r['MerkShaftGenerator']),
          anomaliCatatan: _dashSafeText(r['AnomaliCatatan']),
          updatedAt: _dashSafeText(r['UpdatedAt']),
          unitMesin: units
        };
      }
    }
  } catch (e) {}
  return null;
}

function _dashFmtDate(v) {
  if (!v) return '';
  var d = new Date(v);
  if (isNaN(d)) return '';
  var dd = d.getDate(), mm = d.getMonth() + 1, yyyy = d.getFullYear();
  return (dd < 10 ? '0' + dd : dd) + '-' + (mm < 10 ? '0' + mm : mm) + '-' + yyyy;
}

function _dashCompact(n) {
  n = Number(n) || 0;
  var a = Math.abs(n);
  if (a >= 1e12) return String(Math.round(n / 1e12 * 10) / 10).replace('.', ',') + ' T';
  if (a >= 1e9)  return String(Math.round(n / 1e9 * 10) / 10).replace('.', ',') + ' M';
  if (a >= 1e6)  return String(Math.round(n / 1e6 * 10) / 10).replace('.', ',') + ' jt';
  if (a >= 1e3)  return String(Math.round(n / 1e3 * 10) / 10).replace('.', ',') + ' rb';
  return String(n);
}
