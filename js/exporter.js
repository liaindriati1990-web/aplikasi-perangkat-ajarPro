import { PAPER_SIZES } from './config.js';
import { hasArabicScript, unpackStimulus } from './richText.js';
import { getEffectiveMeta, getMeta, getState, getUi, list, parseBool, parseJson } from './store.js';
import { getSemesterMonths, normalizeDistribusiMap } from './tahap2Builder.js';
import { formatTanggal, toast } from './ui.js';
import {
  auditConstructiveAlignment,
  cekJpAtp,
  cekJpProta,
  cekKeselarasanSoal,
  cekSkorAsesmen,
  hitungApe,
  klasifikasiBloomTp
} from './validators.js';

const DOCX_CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/docx@9.5.1/dist/index.iife.js',
  'https://unpkg.com/docx@9.5.1/dist/index.iife.js'
];

const XLSX_CDN_URLS = [
  'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
  'https://unpkg.com/xlsx@0.20.3/dist/xlsx.full.min.js'
];

const loadedScripts = new Map();

function loadExternalScript(urls, globalKey) {
  if (globalThis[globalKey]) return Promise.resolve(globalThis[globalKey]);
  if (loadedScripts.has(globalKey)) return loadedScripts.get(globalKey);

  if (typeof document === 'undefined') {
    return Promise.reject(new Error(`Pustaka ${globalKey} membutuhkan lingkungan peramban atau preloading.`));
  }

  const p = (async () => {
    for (const url of urls) {
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.async = true;
          s.crossOrigin = 'anonymous';
          s.onload = () => resolve();
          s.onerror = () => reject(new Error(`Gagal memuat ${url}`));
          document.head.appendChild(s);
        });
        if (globalThis[globalKey]) return globalThis[globalKey];
      } catch {
        // Coba CDN cadangan
      }
    }
    loadedScripts.delete(globalKey);
    throw new Error(
      `Gagal mengunduh pustaka ekspor (${globalKey}). Pastikan koneksi internet aktif saat mengekspor, atau gunakan tombol Cetak / PDF.`
    );
  })();

  loadedScripts.set(globalKey, p);
  return p;
}

export async function ensureDocxLib() {
  return loadExternalScript(DOCX_CDN_URLS, 'docx');
}

export async function ensureXlsxLib() {
  return loadExternalScript(XLSX_CDN_URLS, 'XLSX');
}

export function sanitizeFileName(name, fallback = 'perangkat-ajar') {
  const clean = String(name || fallback)
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
  return clean || fallback;
}

function downloadBlob(blob, filename) {
  if (typeof document === 'undefined') return filename;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

function getPaperSpec(moduleId, defaultOrientasi = null) {
  const meta = getMeta();
  const ui = getUi();
  const paperKey = ui.paperByModule?.[moduleId] || meta.ukuranKertas || 'A4';
  const orientasi = ui.orientasiByModule?.[moduleId] || defaultOrientasi || meta.orientasi || 'portrait';
  const spec = PAPER_SIZES[paperKey] || PAPER_SIZES.A4;
  return { paperKey, orientasi, wMm: spec.w, hMm: spec.h };
}

function getActiveMapel(mapelOrId, customState = null) {
  if (mapelOrId && typeof mapelOrId === 'object') return mapelOrId;
  const rows = customState && Array.isArray(customState.mapel)
    ? customState.mapel.filter((m) => !parseBool(m.isDeleted))
    : list('mapel');
  return rows.find((m) => m.id === mapelOrId) || null;
}

function buildXlsxSignatureRows(meta, totalCols = 5) {
  const kota = meta.kotaTtd || '.................';
  const tgl = formatTanggal(new Date());
  const rightCol = Math.max(2, Math.floor(totalCols * 0.55));
  const row = (leftVal = '', rightVal = '') => {
    const r = new Array(totalCols).fill('');
    r[0] = leftVal;
    r[rightCol] = rightVal;
    return r;
  };
  return [
    [],
    row('Mengetahui,', `${kota}, ${tgl}`),
    row('Kepala Sekolah', 'Guru Mata Pelajaran'),
    [],
    [],
    row(meta.namaKepsek || '....................................', meta.namaGuru || '....................................'),
    row(
      meta.nipKepsek ? `NIP. ${meta.nipKepsek}` : 'NIP. .................................',
      meta.nipGuru ? `NIP. ${meta.nipGuru}` : 'NIP. .................................'
    )
  ];
}

/* =========================================================
   PURE SHEET BUILDERS (.xlsx)
   ========================================================= */

export function buildApeSheetData(mapelOrId, semester = '1', customState = null) {
  const state = customState || getState();
  const mapel = getActiveMapel(mapelOrId, state);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const ta = meta.tahunAjaran || '2025/2026';
  const ape = (state.ape || []).find(
    (a) => !a.isDeleted && a.mapelId === mapel.id && String(a.semester) === String(semester)
  );
  if (!ape) throw new Error(`Data APE Semester ${semester} belum tersedia.`);

  const rows = parseJson(ape.rincianBulanJson, []);
  const calc = hitungApe(rows, ape.jpPerMinggu || mapel.jpPerMinggu, ape.cadanganJp || 0);
  const hari = parseJson(ape.hariMengajarJson, []).join(', ') || '-';

  const aoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`ANALISIS PEKAN EFEKTIF (APE) — SEMESTER ${String(semester) === '1' ? '1 (GANJIL)' : '2 (GENAP)'}`],
    [],
    ['Mata Pelajaran', `: ${mapel.namaMapel}`, '', 'Tahun Ajaran', `: ${ta}`],
    ['Fase / Kelas', `: Fase ${mapel.fase} / Kelas ${mapel.kelas}`, '', 'JP per Minggu', `: ${calc.jpPerMinggu} JP`],
    ['Hari Mengajar', `: ${hari}`, '', 'Alokasi Cadangan', `: ${calc.cadanganJp} JP`],
    [],
    ['No', 'Bulan', 'Jumlah Pekan', 'Pekan Tidak Efektif', 'Pekan Efektif', 'Keterangan Libur / Kegiatan'],
    ...calc.rincian.map((r, i) => [
      i + 1,
      r.bulan,
      r.jumlahPekan,
      r.pekanTidakEfektif,
      r.pekanEfektif,
      r.keterangan || '-'
    ]),
    ['', 'JUMLAH', calc.totalPekan, calc.totalPekanTidakEfektif, calc.totalPekanEfektif, ''],
    [],
    ['REKAPITULASI JAM EFEKTIF', '', 'Nilai'],
    ['Total Pekan Efektif', '', `${calc.totalPekanEfektif} pekan`],
    ['Total Jam Pelajaran Efektif', '', `${calc.totalJamEfektif} JP`],
    ['Jam Cadangan / Asesmen / Pengayaan', '', `${calc.cadanganJp} JP`],
    ['Jam Efektif Intrakurikuler', '', `${calc.jamEfektifIntrakurikuler} JP`],
    ...buildXlsxSignatureRows(meta, 6)
  ];

  return {
    sheetName: `APE Sem ${semester}`,
    filename: sanitizeFileName(`APE-${mapel.kodeMapel || mapel.namaMapel}-Sem${semester}`) + '.xlsx',
    aoa,
    colWidths: [6, 16, 14, 19, 14, 42]
  };
}

export function buildProtaSheetData(mapelOrId, semester = '1', customState = null) {
  const state = customState || getState();
  const mapel = getActiveMapel(mapelOrId, state);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const ta = meta.tahunAjaran || '2025/2026';
  const rows = (state.prota || [])
    .filter((r) => !r.isDeleted && r.mapelId === mapel.id && String(r.semester) === String(semester))
    .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
  if (!rows.length) throw new Error(`Data PROTA Semester ${semester} masih kosong.`);

  const cek = cekJpProta(mapel.id, semester, state);
  const aoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`PROGRAM TAHUNAN (PROTA) — SEMESTER ${String(semester) === '1' ? '1 (GANJIL)' : '2 (GENAP)'}`],
    [],
    ['Mata Pelajaran', `: ${mapel.namaMapel}`, 'Tahun Ajaran', `: ${ta}`],
    ['Fase / Kelas', `: Fase ${mapel.fase} / Kelas ${mapel.kelas}`, 'Target APE', `: ${cek.target || '-'} JP`],
    [],
    ['No', 'Jenis Kegiatan', 'Uraian Kegiatan / Kode & Lingkup Materi TP', 'Alokasi JP', 'Keterangan / Bab'],
    ...rows.map((r, i) => [
      i + 1,
      r.jenisBaris || 'TP',
      r.labelKegiatan || '-',
      Number(r.alokasiJp) || 0,
      r.keterangan || '-'
    ]),
    ['', 'TOTAL ALOKASI JP', '', cek.total, `Status APE: ${cek.status.toUpperCase()}`],
    ...buildXlsxSignatureRows(meta, 5)
  ];

  return {
    sheetName: `PROTA Sem ${semester}`,
    filename: sanitizeFileName(`PROTA-${mapel.kodeMapel || mapel.namaMapel}-Sem${semester}`) + '.xlsx',
    aoa,
    colWidths: [6, 16, 48, 12, 34]
  };
}

export function buildPromesSheetData(mapelOrId, semester = '1', customState = null) {
  const state = customState || getState();
  const mapel = getActiveMapel(mapelOrId, state);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const ta = meta.tahunAjaran || '2025/2026';
  const ape = (state.ape || []).find(
    (a) => !a.isDeleted && a.mapelId === mapel.id && String(a.semester) === String(semester)
  );
  const protaRows = (state.prota || []).filter(
    (r) => !r.isDeleted && r.mapelId === mapel.id && String(r.semester) === String(semester)
  );
  const protaMap = new Map(protaRows.map((p) => [p.id, p]));
  const promesRows = (state.promes || [])
    .filter((r) => !r.isDeleted && r.mapelId === mapel.id && String(r.semester) === String(semester))
    .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
  if (!promesRows.length) throw new Error(`Data PROMES Semester ${semester} masih kosong.`);

  const months = getSemesterMonths(ape, semester, ta);
  const headerTop = ['No', 'Kegiatan / Tujuan Pembelajaran', 'Target JP', 'Terjadwal'];
  const headerWeeks = ['', '', '', ''];
  const weekSlots = [];
  months.forEach((m) => {
    for (let w = 0; w < m.jumlahPekan; w++) {
      headerTop.push(w === 0 ? m.namaBulan : '');
      headerWeeks.push(`M${w + 1}${m.efektifMask[w] ? '' : '*'}`);
      weekSlots.push({ ym: m.ym, weekIdx: w, effective: m.efektifMask[w] });
    }
  });

  const weekSums = new Array(weekSlots.length).fill(0);
  const dataRows = promesRows.map((pm, idx) => {
    const pr = protaMap.get(pm.protaId);
    const label = pr?.labelKegiatan || pm.catatan || `Kegiatan ${idx + 1}`;
    const dist = normalizeDistribusiMap(months, pm.distribusiPekanJson);
    let scheduled = 0;
    const cells = weekSlots.map((slot, sIdx) => {
      const val = Number(dist[slot.ym]?.[slot.weekIdx] || 0);
      scheduled += val;
      weekSums[sIdx] += val;
      if (!slot.effective && val === 0) return 'X';
      return val || '';
    });
    return [idx + 1, label, Number(pm.totalJpTarget) || 0, scheduled, ...cells];
  });

  const totalTarget = promesRows.reduce((a, b) => a + (Number(b.totalJpTarget) || 0), 0);
  const totalScheduled = weekSums.reduce((a, b) => a + b, 0);
  const footerRow = ['', 'JUMLAH JP PER PEKAN (* = Pekan Tidak Efektif / X = Libur)', totalTarget, totalScheduled, ...weekSums];

  const aoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`PROGRAM SEMESTER (PROMES) — SEMESTER ${String(semester) === '1' ? '1 (GANJIL)' : '2 (GENAP)'}`],
    [`Mata Pelajaran: ${mapel.namaMapel} · Kelas ${mapel.kelas} · TA ${ta} · Beban ${mapel.jpPerMinggu} JP/Mg`],
    [],
    headerTop,
    headerWeeks,
    ...dataRows,
    footerRow,
    ...buildXlsxSignatureRows(meta, Math.max(8, headerTop.length))
  ];

  const colWidths = [5, 42, 10, 10, ...weekSlots.map(() => 5)];
  return {
    sheetName: `PROMES Sem ${semester}`,
    filename: sanitizeFileName(`PROMES-${mapel.kodeMapel || mapel.namaMapel}-Sem${semester}`) + '.xlsx',
    aoa,
    colWidths
  };
}

export function buildKktpSheetData(mapelOrId, filterSemester = 'all', customState = null) {
  const state = customState || getState();
  const mapel = getActiveMapel(mapelOrId, state);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const tps = (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted) && t.mapelId === mapel.id);
  const tpMap = new Map(tps.map((t) => [t.id, t]));
  const kktps = (state.kktp || [])
    .filter((k) => {
      if (parseBool(k.isDeleted) || k.mapelId !== mapel.id || !tpMap.has(k.tpId)) return false;
      if (filterSemester === 'all') return true;
      const tp = tpMap.get(k.tpId);
      return tp && String(tp.semester) === String(filterSemester);
    })
    .sort((a, b) => {
      const ta = tpMap.get(a.tpId) || {};
      const tb = tpMap.get(b.tpId) || {};
      return Number(ta.semester || 0) - Number(tb.semester || 0) || Number(ta.urutan || 0) - Number(tb.urutan || 0);
    });
  if (!kktps.length) throw new Error('Belum ada data KKTP pada filter terpilih.');

  const formatKriteria = (k) => {
    if (k.pendekatan === 'rubrik') {
      return parseJson(k.rubrikKriteriaJson, [])
        .map((r) => `${r.aspek}: [Cakap] ${r.cakap} | [Mahir] ${r.mahir}`)
        .join(' ; ');
    }
    if (k.pendekatan === 'interval') {
      return parseJson(k.skalaIntervalJson, [])
        .map((s) => `${s.min}-${s.max}%: ${s.label}`)
        .join(' ; ');
    }
    return parseJson(k.deskripsiKriteriaJson, [])
      .map((d) => `${d.kriteria} (${d.memadai ? 'Memadai' : 'Perlu Bimbingan'})`)
      .join(' ; ');
  };

  const aoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`KRITERIA KETERCAPAIAN TUJUAN PEMBELAJARAN (KKTP) — ${mapel.namaMapel}`],
    [`Fase ${mapel.fase} · Kelas ${mapel.kelas} · Tahun Ajaran ${meta.tahunAjaran || '-'}`],
    [],
    ['No', 'Kode TP', 'Sem', 'Lingkup Materi', 'Pendekatan', 'Batas Tuntas', 'Rincian Kriteria / Skala Ketuntasan'],
    ...kktps.map((k, idx) => {
      const tp = tpMap.get(k.tpId) || {};
      return [
        idx + 1,
        tp.kodeTp || '-',
        tp.semester || '-',
        tp.lingkupMateri || '-',
        (k.pendekatan || 'rubrik').toUpperCase(),
        `${k.batasTuntas || 75}%`,
        formatKriteria(k)
      ];
    }),
    ...buildXlsxSignatureRows(meta, 7)
  ];

  return {
    sheetName: 'KKTP',
    filename: sanitizeFileName(`KKTP-${mapel.kodeMapel || mapel.namaMapel}`) + '.xlsx',
    aoa,
    colWidths: [5, 10, 6, 32, 13, 13, 62]
  };
}

export function buildKisiKisiSheetData(asesmenId, customState = null) {
  const state = customState || getState();
  const paket = (state.asesmen || []).find((a) => !parseBool(a.isDeleted) && a.id === asesmenId);
  if (!paket) throw new Error('Paket asesmen belum dipilih.');

  const mapel = getActiveMapel(paket.mapelId, state);
  const meta = getEffectiveMeta(mapel, state);
  const tps = (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted) && t.mapelId === paket.mapelId);
  const tpMap = new Map(tps.map((t) => [t.id, t]));
  const soals = (state.asesmenSoal || [])
    .filter((s) => !parseBool(s.isDeleted) && s.asesmenId === paket.id)
    .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
  if (!soals.length) throw new Error('Paket asesmen ini belum memiliki butir soal.');

  const totalSkor = soals.reduce((a, b) => a + (Number(b.skorMaks) || 0), 0);

  const kisiAoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`KISI-KISI PENULISAN SOAL: ${paket.judulPaket}`],
    [`Mapel: ${mapel?.namaMapel || '-'} · Kelas ${mapel?.kelas || '-'} · Jenis: ${paket.jenisAsesmen} · Durasi: ${paket.durasiMenit} menit`],
    [],
    ['No Soal', 'Kode TP', 'Elemen / Materi Pokok', 'Indikator Soal', 'Bentuk Soal', 'Level Kognitif', 'HOTS', 'Skor Maks'],
    ...soals.map((s, idx) => {
      const tp = tpMap.get(s.tpId);
      return [
        s.nomorUrut || idx + 1,
        tp?.kodeTp || '-',
        `${tp?.elemen || '-'}${tp?.lingkupMateri ? ` — ${tp.lingkupMateri}` : ''}`,
        s.indikatorSoal || '-',
        s.bentukSoal || 'PG',
        s.levelKognitif || 'L2',
        parseBool(s.isHots) ? 'Ya (HOTS)' : 'Non-HOTS',
        Number(s.skorMaks) || 0
      ];
    }),
    ['', '', '', 'TOTAL SKOR MAKSIMAL', '', '', '', totalSkor],
    ...buildXlsxSignatureRows(meta, 8)
  ];

  const kunciAoa = [
    [`KUNCI JAWABAN & PEDOMAN PENSKORAN: ${paket.judulPaket}`],
    [],
    ['No Soal', 'Bentuk Soal', 'Kunci Jawaban', 'Pembahasan Ringkas', 'Pedoman Penskoran', 'Skor Maks'],
    ...soals.map((s, idx) => [
      s.nomorUrut || idx + 1,
      s.bentukSoal || 'PG',
      s.kunciJawaban || '-',
      s.pembahasan || '-',
      s.pedomanPenskoran || '-',
      Number(s.skorMaks) || 0
    ]),
    ['', 'TOTAL', '', '', '', totalSkor],
    ...buildXlsxSignatureRows(meta, 6)
  ];

  return {
    filename: sanitizeFileName(`Kisi-Kisi-${paket.judulPaket}`) + '.xlsx',
    sheets: [
      { name: 'Kisi-Kisi Soal', aoa: kisiAoa, colWidths: [9, 10, 32, 46, 14, 13, 12, 11] },
      { name: 'Kunci & Penskoran', aoa: kunciAoa, colWidths: [9, 14, 24, 42, 34, 11] }
    ]
  };
}

function applyColWidths(ws, widths = []) {
  ws['!cols'] = widths.map((wch) => ({ wch }));
}

export async function exportApeXlsx(mapelOrId, semester) {
  const data = buildApeSheetData(mapelOrId, semester);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data.aoa);
  applyColWidths(ws, data.colWidths);
  XLSX.utils.book_append_sheet(wb, ws, data.sheetName);
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

export async function exportProtaXlsx(mapelOrId, semester) {
  const data = buildProtaSheetData(mapelOrId, semester);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data.aoa);
  applyColWidths(ws, data.colWidths);
  XLSX.utils.book_append_sheet(wb, ws, data.sheetName);
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

export async function exportPromesXlsx(mapelOrId, semester) {
  const data = buildPromesSheetData(mapelOrId, semester);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data.aoa);
  applyColWidths(ws, data.colWidths);
  XLSX.utils.book_append_sheet(wb, ws, data.sheetName);
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

export async function exportKktpXlsx(mapelOrId, filterSemester = 'all') {
  const data = buildKktpSheetData(mapelOrId, filterSemester);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data.aoa);
  applyColWidths(ws, data.colWidths);
  XLSX.utils.book_append_sheet(wb, ws, data.sheetName);
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

export function buildAnalisisKktpSheetData(mapelOrId, { tp, rombel, analysis }, customState = null) {
  const state = customState || getState();
  const mapel = getActiveMapel(mapelOrId, state);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  if (!analysis || !analysis.count) throw new Error('Belum ada data nilai siswa untuk diekspor.');
  const meta = getEffectiveMeta(mapel, state);

  const ta = meta.tahunAjaran || '2025/2026';
  const mainAoa = [
    [meta.instansi || 'DINAS PENDIDIKAN'],
    [meta.namaSekolah || 'SATUAN PENDIDIKAN'],
    [`LAPORAN ANALISIS KETUNTASAN KKTP & PROGRAM TINDAK LANJUT — TA ${ta}`],
    [],
    ['Mata Pelajaran', `: ${mapel.namaMapel}`, '', 'Kelas / Rombel', `: ${rombel || mapel.kelas}`],
    ['Tujuan Pembelajaran', `: ${tp ? `[${tp.kodeTp}] ${tp.lingkupMateri}` : '-'}`, '', 'Batas Tuntas KKTP', `: >= ${analysis.batasTuntas}`],
    ['Rata-Rata Kelas', `: ${analysis.avg} (Min ${analysis.min} - Maks ${analysis.max})`, '', 'Ketuntasan Klasikal', `: ${analysis.pctTuntas}% (${analysis.tuntasCount}/${analysis.count} siswa)`],
    ['Rekomendasi Klasikal', `: ${analysis.rekomendasiKlasikal}`],
    [],
    ['No', 'Nama Peserta Didik', 'Nilai', 'Kategori KKTP', 'Status Ketuntasan', 'Rekomendasi Tindak Lanjut (Remedial / Pengayaan)'],
    ...analysis.students.map((s) => [
      s.no,
      s.nama,
      s.nilai,
      s.kategori,
      s.tuntas ? 'Tuntas' : 'Belum Tuntas (Remedial)',
      s.tindakLanjut
    ]),
    ...buildXlsxSignatureRows(meta, 6)
  ];

  const groupAoa = [
    [`PENGELOMPOKAN LAYANAN DIFERENSIASI TINDAK LANJUT — ${mapel.namaMapel} (${rombel || mapel.kelas})`],
    [],
    ['A. KELOMPOK LAYANAN REMEDIAL (BELUM TUNTAS)'],
    ['No', 'Nama Peserta Didik', 'Nilai', 'Tingkat KKTP', 'Fokus Pendampingan Remedial'],
    ...(analysis.remedialList.length
      ? analysis.remedialList.map((s, i) => [i + 1, s.nama, s.nilai, s.kategori, s.tindakLanjut])
      : [['-', 'Seluruh siswa telah melampaui batas ketuntasan', '', '', '']]),
    [],
    ['B. KELOMPOK LAYANAN PENGAYAAN & TUTOR SEBAYA (TUNTAS)'],
    ['No', 'Nama Peserta Didik', 'Nilai', 'Tingkat KKTP', 'Program Pengayaan'],
    ...(analysis.pengayaanList.length
      ? analysis.pengayaanList.map((s, i) => [i + 1, s.nama, s.nilai, s.kategori, s.tindakLanjut])
      : [['-', 'Belum ada siswa pada kelompok pengayaan', '', '', '']])
  ];

  return {
    filename: sanitizeFileName(`Analisis-KKTP-${mapel.kodeMapel || mapel.namaMapel}-${rombel || mapel.kelas}`) + '.xlsx',
    sheets: [
      { name: 'Analisis Ketuntasan', aoa: mainAoa, colWidths: [6, 28, 10, 18, 22, 52] },
      { name: 'Remedial & Pengayaan', aoa: groupAoa, colWidths: [6, 28, 10, 18, 52] }
    ]
  };
}

export async function exportAnalisisKktpXlsx(mapelOrId, payload) {
  const data = buildAnalisisKktpSheetData(mapelOrId, payload);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  data.sheets.forEach((sh) => {
    const ws = XLSX.utils.aoa_to_sheet(sh.aoa);
    applyColWidths(ws, sh.colWidths);
    XLSX.utils.book_append_sheet(wb, ws, sh.name);
  });
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

export async function exportKisiKisiXlsx(asesmenId) {
  const data = buildKisiKisiSheetData(asesmenId);
  const XLSX = await ensureXlsxLib();
  const wb = XLSX.utils.book_new();
  data.sheets.forEach((sh) => {
    const ws = XLSX.utils.aoa_to_sheet(sh.aoa);
    applyColWidths(ws, sh.colWidths);
    XLSX.utils.book_append_sheet(wb, ws, sh.name);
  });
  XLSX.writeFile(wb, data.filename);
  return data.filename;
}

/* =========================================================
   GOOGLE FORMS GENERATOR (.gs) — TEPAT 100 POIN
   ========================================================= */

function splitIntegerPoints(total, count) {
  const n = Math.max(1, count);
  const t = Math.max(n, Math.round(total));
  const base = Math.floor(t / n);
  const rem = t % n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

function alphaLabel(idx) {
  let n = Math.max(0, Math.floor(idx));
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function parseComplexKeyIndices(rawKey, optionCount = 4) {
  const cleaned = String(rawKey || 'A')
    .replace(/\b(dan|atau|serta|and|or|opsi|pilihan|jawaban|kunci)\b/gi, ',')
    .toUpperCase();
  const set = new Set();
  const tokens = cleaned.split(/[^A-Z]+/).filter(Boolean);
  for (const tok of tokens) {
    for (const ch of tok) {
      const idx = ch.charCodeAt(0) - 65;
      if (idx >= 0 && idx < optionCount) set.add(idx);
    }
  }
  if (!set.size) set.add(0);
  return set;
}

function rotateMenjodohkanRight(pairs = []) {
  return pairs.length > 1 ? [...pairs.slice(1), pairs[0]] : pairs;
}

function safeGsComment(str) {
  return String(str ?? '')
    .replace(/\*\//g, '* /')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export function computeGFormsPointPlan(soals = [], targetTotal = 100) {
  const target = Math.max(1, Math.round(Number(targetTotal) || 100));
  const rawPts = soals.map((s) => Math.max(1, Math.round(Number(s.skorMaks) || 5)));
  const sumRaw = rawPts.reduce((a, b) => a + b, 0) || soals.length || 1;
  const scaled = rawPts.map((p) => Math.max(1, Math.round((p / sumRaw) * target)));

  let diff = target - scaled.reduce((a, b) => a + b, 0);
  let idx = scaled.length - 1;
  let guard = 0;
  while (diff !== 0 && guard < 1000 && scaled.length > 0) {
    if (diff > 0) {
      scaled[idx] += 1;
      diff -= 1;
    } else if (scaled[idx] > 1) {
      scaled[idx] -= 1;
      diff += 1;
    }
    idx = (idx - 1 + scaled.length) % scaled.length;
    guard += 1;
  }
  return scaled;
}

function gsStr(val) {
  return JSON.stringify(String(val ?? ''));
}

export function generateGoogleFormsScript(asesmenId, customState = null) {
  const state = customState || getState();
  const meta = state._meta || getMeta();
  const paket = (state.asesmen || []).find((a) => !parseBool(a.isDeleted) && a.id === asesmenId);
  if (!paket) throw new Error('Paket asesmen belum dipilih.');

  const mapel = getActiveMapel(paket.mapelId, state);
  const soals = (state.asesmenSoal || [])
    .filter((s) => !parseBool(s.isDeleted) && s.asesmenId === paket.id)
    .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
  if (!soals.length) throw new Error('Paket asesmen belum memiliki butir soal.');

  const targetSkor = Math.max(soals.length, 10, Math.round(Number(paket.totalSkorTarget) || 100));
  const pointPlan = computeGFormsPointPlan(soals, targetSkor);
  const lines = [];

  lines.push('/**');
  lines.push(` * Generator Kuis Google Forms Otomatis — ${safeGsComment(paket.judulPaket)}`);
  lines.push(` * Sekolah : ${safeGsComment(meta.namaSekolah || 'SMA Kurikulum Merdeka')}`);
  lines.push(` * Mapel   : ${safeGsComment(mapel?.namaMapel || '-')} (Kelas ${safeGsComment(mapel?.kelas || '-')})`);
  lines.push(` * Jenis   : ${safeGsComment(paket.jenisAsesmen)} · Durasi ${Number(paket.durasiMenit) || 60} menit · Target Poin: ${targetSkor}`);
  lines.push(' *');
  lines.push(' * Cara Jalankan:');
  lines.push(' * 1. Buka https://script.new -> buat proyek Apps Script baru.');
  lines.push(' * 2. Hapus kode bawaan lalu tempel seluruh skrip ini.');
  lines.push(' * 3. Klik Run / Jalankan fungsi buatKuisPerangkatAjar() dan beri izin Forms.');
  lines.push(' * 4. Tautan Form Edit & Form Siswa akan tampil di Execution Log.');
  lines.push(' */');
  lines.push('function buatKuisPerangkatAjar() {');
  lines.push(`  var form = FormApp.create(${gsStr(`${paket.judulPaket} — ${mapel?.namaMapel || ''}`.trim())});`);
  lines.push('  form.setIsQuiz(true);');
  lines.push('  form.setCollectEmail(true);');
  lines.push(`  form.setDescription(${gsStr(`${meta.namaSekolah || ''}\n${paket.petunjukUmum || ''}\nTotal Skor Kuis: ${targetSkor} poin.`.trim())});`);
  lines.push('');
  lines.push('  // Identitas Peserta Didik (0 poin)');
  lines.push('  form.addTextItem().setTitle("Nama Lengkap Siswa").setRequired(true);');
  lines.push('  form.addTextItem().setTitle("Kelas / Rombel").setRequired(true);');
  lines.push('  form.addPageBreakItem().setTitle("Naskah Soal");');
  lines.push('');

  let emittedTotalPoints = 0;

  soals.forEach((s, i) => {
    const no = s.nomorUrut || i + 1;
    const varBase = `q_${i + 1}`;
    const pts = pointPlan[i];
    const titlePrefix = `${no}. `;
    const stimObj = unpackStimulus(s.stimulus);
    const imgNote = stimObj.imageDataUrl
      ? `[Perhatikan gambar stimulus${stimObj.imageCaption ? `: ${stimObj.imageCaption}` : ''}]\n`
      : '';
    const stimText = stimObj.text ? `${stimObj.text}\n\n` : '';
    const fullQuestion = `${imgNote}${stimText}${s.pertanyaan || ''}`.trim();
    const opsi = parseJson(s.opsiJson, []);
    const bentuk = s.bentukSoal || 'PG';
    const fbOk = s.pembahasan ? `Pembahasan: ${s.pembahasan}` : 'Jawaban tepat!';
    const fbErr = s.pembahasan ? `Kurang tepat. Pembahasan: ${s.pembahasan}` : 'Pelajari kembali materi terkait.';

    lines.push(`  // Soal ${safeGsComment(no)} (${safeGsComment(bentuk)} · ${pts} poin)`);

    if (bentuk === 'PG') {
      const choices = Array.isArray(opsi) && opsi.length ? opsi : ['Opsi A', 'Opsi B'];
      const keyMatch = String(s.kunciJawaban || 'A').toUpperCase().match(/[A-Z]/);
      const rawIdx = keyMatch ? keyMatch[0].charCodeAt(0) - 65 : 0;
      const keyIdx = rawIdx >= 0 && rawIdx < choices.length ? rawIdx : 0;
      lines.push(`  var ${varBase} = form.addMultipleChoiceItem();`);
      lines.push(`  ${varBase}.setTitle(${gsStr(titlePrefix + fullQuestion)})`);
      lines.push(`    .setPoints(${pts})`);
      lines.push(`    .setRequired(true)`);
      const choiceExprs = choices.map((opt, oi) =>
        `${varBase}.createChoice(${gsStr(`${alphaLabel(oi)}. ${opt}`)}, ${oi === keyIdx ? 'true' : 'false'})`
      );
      lines.push(`    .setChoices([${choiceExprs.join(', ')}]);`);
      lines.push(`  ${varBase}.setFeedbackForCorrect(FormApp.createFeedback().setText(${gsStr(fbOk)}).build());`);
      lines.push(`  ${varBase}.setFeedbackForIncorrect(FormApp.createFeedback().setText(${gsStr(fbErr)}).build());`);
      emittedTotalPoints += pts;
    } else if (bentuk === 'PG Kompleks') {
      const choices = Array.isArray(opsi) && opsi.length ? opsi : ['Opsi A', 'Opsi B'];
      const keys = parseComplexKeyIndices(s.kunciJawaban, choices.length);
      lines.push(`  var ${varBase} = form.addCheckboxItem();`);
      lines.push(`  ${varBase}.setTitle(${gsStr(titlePrefix + fullQuestion + ' (Pilih lebih dari satu jawaban benar)')})`);
      lines.push(`    .setPoints(${pts})`);
      lines.push(`    .setRequired(true)`);
      const choiceExprs = choices.map((opt, oi) =>
        `${varBase}.createChoice(${gsStr(`${alphaLabel(oi)}. ${opt}`)}, ${keys.has(oi) ? 'true' : 'false'})`
      );
      lines.push(`    .setChoices([${choiceExprs.join(', ')}]);`);
      lines.push(`  ${varBase}.setFeedbackForCorrect(FormApp.createFeedback().setText(${gsStr(fbOk)}).build());`);
      lines.push(`  ${varBase}.setFeedbackForIncorrect(FormApp.createFeedback().setText(${gsStr(fbErr)}).build());`);
      emittedTotalPoints += pts;
    } else if (bentuk === 'Benar-Salah') {
      const rows = Array.isArray(opsi) && opsi.length ? opsi : [{ pernyataan: fullQuestion, kunci: 'Benar' }];
      const subPts = splitIntegerPoints(pts, rows.length);
      lines.push(`  form.addSectionHeaderItem().setTitle(${gsStr(`Soal ${no} (Benar / Salah)`)}).setHelpText(${gsStr(fullQuestion)});`);
      rows.forEach((r, ri) => {
        const subVar = `${varBase}_${ri + 1}`;
        const isBenar = String(r.kunci || 'Benar').toLowerCase() === 'benar';
        const p = subPts[ri];
        lines.push(`  var ${subVar} = form.addMultipleChoiceItem();`);
        lines.push(`  ${subVar}.setTitle(${gsStr(`${no}${String.fromCharCode(97 + (ri % 26))}. ${r.pernyataan || ''}`)})`);
        lines.push(`    .setPoints(${p})`);
        lines.push(`    .setRequired(true)`);
        lines.push(`    .setChoices([${subVar}.createChoice("Benar", ${isBenar}), ${subVar}.createChoice("Salah", ${!isBenar})]);`);
        lines.push(`  ${subVar}.setFeedbackForCorrect(FormApp.createFeedback().setText(${gsStr(fbOk)}).build());`);
        lines.push(`  ${subVar}.setFeedbackForIncorrect(FormApp.createFeedback().setText(${gsStr(fbErr)}).build());`);
        emittedTotalPoints += p;
      });
    } else if (bentuk === 'Menjodohkan') {
      const pairs = Array.isArray(opsi) && opsi.length ? opsi : [{ kiri: 'Premis 1', kanan: 'Pasangan 1' }];
      const rotatedRight = rotateMenjodohkanRight(pairs);
      const subPts = splitIntegerPoints(pts, pairs.length);
      // Parse pairing "1-C, 2-A, 3-B" (atau "1-6" bila >26 pasangan) terhadap Kolom B yang sudah diputar konsisten dengan Naskah Cetak/Word
      const keyMap = {};
      String(s.kunciJawaban || '').split(',').forEach((tok) => {
        const mAlpha = tok.trim().match(/^(\d+)\s*-\s*([A-Z]+)$/i);
        if (mAlpha) {
          const letters = mAlpha[2].toUpperCase();
          let colIdx = 0;
          for (let li = 0; li < letters.length; li++) {
            colIdx = colIdx * 26 + (letters.charCodeAt(li) - 64);
          }
          keyMap[Number(mAlpha[1]) - 1] = colIdx - 1;
          return;
        }
        const mNum = tok.trim().match(/^(\d+)\s*-\s*(\d+)$/);
        if (mNum) {
          keyMap[Number(mNum[1]) - 1] = Number(mNum[2]) - 1;
        }
      });
      const colB = rotatedRight.map((pr, pi) => `${alphaLabel(pi)}. ${pr?.kanan || ''}`);
      lines.push(`  form.addSectionHeaderItem().setTitle(${gsStr(`Soal ${no} (Menjodohkan)`)}).setHelpText(${gsStr(fullQuestion)});`);
      pairs.forEach((pr, pi) => {
        const subVar = `${varBase}_${pi + 1}`;
        const defaultRotatedIdx = pairs.length > 1 ? (pi - 1 + pairs.length) % pairs.length : 0;
        const correctColIdx =
          Number.isInteger(keyMap[pi]) && keyMap[pi] >= 0 && keyMap[pi] < pairs.length
            ? keyMap[pi]
            : defaultRotatedIdx;
        const p = subPts[pi];
        lines.push(`  var ${subVar} = form.addMultipleChoiceItem();`);
        lines.push(`  ${subVar}.setTitle(${gsStr(`${no}.${pi + 1} Pasangan untuk: "${pr.kiri || ''}"`)})`);
        lines.push(`    .setPoints(${p})`);
        lines.push(`    .setRequired(true)`);
        const ch = colB.map((label, bi) => `${subVar}.createChoice(${gsStr(label)}, ${bi === correctColIdx})`);
        lines.push(`    .setChoices([${ch.join(', ')}]);`);
        lines.push(`  ${subVar}.setFeedbackForCorrect(FormApp.createFeedback().setText(${gsStr(fbOk)}).build());`);
        lines.push(`  ${subVar}.setFeedbackForIncorrect(FormApp.createFeedback().setText(${gsStr(fbErr)}).build());`);
        emittedTotalPoints += p;
      });
    } else {
      lines.push(`  var ${varBase} = form.addParagraphTextItem();`);
      lines.push(`  ${varBase}.setTitle(${gsStr(titlePrefix + fullQuestion)})`);
      lines.push(`    .setHelpText(${gsStr(`Dinilai manual oleh guru sesuai pedoman penskoran (maks. ${pts} poin).`)})`);
      lines.push(`    .setPoints(${pts})`);
      lines.push(`    .setRequired(true);`);
      emittedTotalPoints += pts;
    }
    lines.push('');
  });

  lines.push(`  // Verifikasi total skor kuis: ${emittedTotalPoints} poin`);
  lines.push('  Logger.log("Berhasil membuat Google Form Kuis!");');
  lines.push('  Logger.log("Link Editor Guru : " + form.getEditUrl());');
  lines.push('  Logger.log("Link Siswa (Isi) : " + form.getPublishedUrl());');
  lines.push('}');

  return {
    filename: sanitizeFileName(`GoogleForms-${paket.judulPaket}`) + '.gs',
    totalPoints: emittedTotalPoints,
    script: lines.join('\n')
  };
}

export function downloadGoogleFormsScript(asesmenId) {
  const res = generateGoogleFormsScript(asesmenId);
  const blob = new Blob([res.script], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, res.filename);
  return res;
}

/* =========================================================
   DOCX WORD BUILDERS (.docx) via window.docx
   ========================================================= */

function readImageDimensionsFromBytes(bytes, type) {
  try {
    if (type === 'png' && bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
      const w = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
      const h = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
      if (w > 0 && h > 0) return { width: w, height: h };
    }
    if (type === 'jpg' && bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = bytes[offset + 1];
        if (marker === 0xd8 || marker === 0xd9) {
          offset += 2;
          continue;
        }
        const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
        if (segLen < 2) break;
        if (
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf)
        ) {
          const h = (bytes[offset + 5] << 8) | bytes[offset + 6];
          const w = (bytes[offset + 7] << 8) | bytes[offset + 8];
          if (w > 0 && h > 0) return { width: w, height: h };
        }
        offset += 2 + segLen;
      }
    }
  } catch {
    // Gunakan fallback ukuran standar
  }
  return null;
}

function fitAspectBox(natW, natH, maxW, maxH) {
  if (!natW || !natH || natW <= 0 || natH <= 0) {
    return { width: maxW, height: maxH };
  }
  const ratio = Math.min(maxW / natW, maxH / natH, 1.4);
  return {
    width: Math.max(20, Math.round(natW * ratio)),
    height: Math.max(20, Math.round(natH * ratio))
  };
}

async function dataUrlToImageSpec(dataUrl, { maxW = 250, maxH = 165 } = {}) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  if (typeof document === 'undefined' && typeof atob === 'undefined') return null;

  const decodeBase64 = (b64) => {
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  };

  try {
    if (dataUrl.startsWith('data:image/png;base64,')) {
      const bytes = decodeBase64(dataUrl.split(',')[1]);
      const dims = readImageDimensionsFromBytes(bytes, 'png');
      const box = dims ? fitAspectBox(dims.width, dims.height, maxW, maxH) : { width: maxW, height: maxH };
      return { bytes, type: 'png', ...box };
    }
    if (dataUrl.startsWith('data:image/jpeg;base64,') || dataUrl.startsWith('data:image/jpg;base64,')) {
      const bytes = decodeBase64(dataUrl.split(',')[1]);
      const dims = readImageDimensionsFromBytes(bytes, 'jpg');
      const box = dims ? fitAspectBox(dims.width, dims.height, maxW, maxH) : { width: maxW, height: maxH };
      return { bytes, type: 'jpg', ...box };
    }
    if (typeof document !== 'undefined') {
      // Rasterisasi SVG, WebP, atau GIF secara proporsional ke PNG
      const rasterized = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const natW = img.naturalWidth || img.width || 240;
            const natH = img.naturalHeight || img.height || 240;
            const box = fitAspectBox(natW, natH, maxW, maxH);
            const c = document.createElement('canvas');
            c.width = box.width * 2;
            c.height = box.height * 2;
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, c.width, c.height);
            c.toBlob(async (b) => {
              if (!b) return resolve(null);
              resolve({ bytes: new Uint8Array(await b.arrayBuffer()), type: 'png', ...box });
            }, 'image/png');
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      });
      return rasterized;
    }
  } catch {
    return null;
  }
  return null;
}

async function buildStimulusDocxParagraphs(D, rawStimulus, { prefixLabel = '' } = {}) {
  const { text, imageDataUrl, imageCaption } = unpackStimulus(rawStimulus);
  const out = [];
  if (imageDataUrl) {
    const spec = await dataUrlToImageSpec(imageDataUrl, { maxW: 260, maxH: 170 });
    if (spec) {
      out.push(
        new D.Paragraph({
          alignment: D.AlignmentType.CENTER,
          spacing: { before: 60, after: 40 },
          children: [
            new D.ImageRun({
              data: spec.bytes,
              transformation: { width: spec.width, height: spec.height },
              type: spec.type
            })
          ]
        })
      );
      if (imageCaption) {
        out.push(pText(D, imageCaption, { italic: true, size: 18, align: 'center', spacingAfter: 50 }));
      }
    }
  }
  if (text.trim()) {
    const full = prefixLabel ? `${prefixLabel}${text}` : text;
    out.push(...pMultiLine(D, full, { italic: Boolean(prefixLabel), size: 20, spacingAfter: 40 }));
  } else if (!out.length && prefixLabel === '') {
    out.push(pText(D, '-', { size: 20, spacingAfter: 40 }));
  }
  return out;
}

const NO_BORDER = { style: 'none', size: 0, color: 'FFFFFF' };
const SOLID_BORDER = { style: 'single', size: 6, color: '111111' };

function buildFormattedRuns(D, rawStr, { bold, italic, underline, size, color }) {
  const str = String(rawStr ?? '');
  const tokens = [];
  const subSupRe = /(\^|\_)\{([^}]{1,24})\}/g;
  let last = 0;
  let m;
  while ((m = subSupRe.exec(str)) !== null) {
    if (m.index > last) {
      tokens.push({ text: str.slice(last, m.index), mode: 'normal' });
    }
    tokens.push({ text: m[2], mode: m[1] === '^' ? 'sup' : 'sub' });
    last = m.index + m[0].length;
  }
  if (last < str.length || tokens.length === 0) {
    tokens.push({ text: str.slice(last), mode: 'normal' });
  }

  return tokens.map((tok) => {
    const isArab = hasArabicScript(tok.text);
    return new D.TextRun({
      text: tok.text,
      bold,
      italics: italic,
      underline: underline ? {} : undefined,
      superScript: tok.mode === 'sup' ? true : undefined,
      subScript: tok.mode === 'sub' ? true : undefined,
      rightToLeft: isArab ? true : undefined,
      size: isArab ? Math.round(size * 1.18) : size,
      font: isArab ? 'Traditional Arabic' : 'Times New Roman',
      color
    });
  });
}

function pText(D, text, { bold = false, italic = false, underline = false, size = 22, align = 'left', spacingAfter = 80, spacingBefore = 0, color = '111111' } = {}) {
  const raw = String(text ?? '');
  const trimmed = raw.trim();
  const isPureArabicLine =
    hasArabicScript(trimmed) && !/[A-Za-z]/.test(trimmed) && trimmed.length >= 2;
  const alignMap = {
    left: D.AlignmentType.LEFT,
    center: D.AlignmentType.CENTER,
    right: D.AlignmentType.RIGHT,
    justify: D.AlignmentType.JUSTIFIED
  };
  const effectiveAlign = isPureArabicLine && align === 'left' ? 'right' : align;
  return new D.Paragraph({
    alignment: alignMap[effectiveAlign] || D.AlignmentType.LEFT,
    bidirectional: isPureArabicLine ? true : undefined,
    spacing: { before: spacingBefore, after: spacingAfter, line: isPureArabicLine ? 340 : 276 },
    children: buildFormattedRuns(D, raw, { bold, italic, underline, size, color })
  });
}

function pMultiLine(D, multilineText, opts = {}) {
  const lines = String(multilineText || '-').split(/\r?\n/);
  return lines.map((line, i) =>
    pText(D, line || ' ', { ...opts, spacingAfter: i === lines.length - 1 ? opts.spacingAfter ?? 80 : 30 })
  );
}

function makeCell(D, children, { widthPct, shading, margins = { top: 80, bottom: 80, left: 100, right: 100 }, border = true } = {}) {
  const cellBorders = border
    ? { top: SOLID_BORDER, bottom: SOLID_BORDER, left: SOLID_BORDER, right: SOLID_BORDER }
    : { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER };
  return new D.TableCell({
    width: widthPct ? { size: widthPct, type: D.WidthType.PERCENTAGE } : undefined,
    shading: shading ? { type: D.ShadingType.CLEAR, fill: shading } : undefined,
    margins,
    borders: cellBorders,
    children: Array.isArray(children) ? children : [children]
  });
}

async function buildKopSuratDocx(D, meta) {
  const leftSpec = await dataUrlToImageSpec(meta.logoInstansi, { maxW: 54, maxH: 54 });
  const rightSpec = await dataUrlToImageSpec(meta.logoSekolah, { maxW: 54, maxH: 54 });

  const imgPara = (spec) =>
    spec
      ? new D.Paragraph({
          alignment: D.AlignmentType.CENTER,
          children: [
            new D.ImageRun({
              data: spec.bytes,
              transformation: { width: spec.width, height: spec.height },
              type: spec.type
            })
          ]
        })
      : pText(D, ' ', { align: 'center' });

  const contacts = [meta.alamat, meta.telepon ? `Telp. ${meta.telepon}` : '', meta.email ? `Email: ${meta.email}` : '', meta.website]
    .filter(Boolean)
    .join(' · ');

  const midChildren = [
    ...(meta.instansi ? [pText(D, meta.instansi.toUpperCase(), { bold: true, size: 22, align: 'center', spacingAfter: 20 })] : []),
    pText(D, (meta.namaSekolah || 'NAMA SEKOLAH').toUpperCase(), { bold: true, size: 26, align: 'center', spacingAfter: 20 }),
    ...(contacts ? [pText(D, contacts, { size: 18, align: 'center', spacingAfter: 20 })] : []),
    ...(meta.npsn ? [pText(D, `NPSN: ${meta.npsn}`, { size: 18, align: 'center', spacingAfter: 40 })] : [])
  ];

  const kopBorder = { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: { style: 'double', size: 12, color: '111111' } };
  const table = new D.Table({
    width: { size: 100, type: D.WidthType.PERCENTAGE },
    rows: [
      new D.TableRow({
        children: [
          new D.TableCell({
            width: { size: 14, type: D.WidthType.PERCENTAGE },
            borders: kopBorder,
            verticalAlign: D.VerticalAlign.CENTER,
            children: [imgPara(leftSpec)]
          }),
          new D.TableCell({
            width: { size: 72, type: D.WidthType.PERCENTAGE },
            borders: kopBorder,
            verticalAlign: D.VerticalAlign.CENTER,
            children: midChildren
          }),
          new D.TableCell({
            width: { size: 14, type: D.WidthType.PERCENTAGE },
            borders: kopBorder,
            verticalAlign: D.VerticalAlign.CENTER,
            children: [imgPara(rightSpec)]
          })
        ]
      })
    ]
  });

  return [table, pText(D, '', { spacingAfter: 80 })];
}

function buildTtdDocx(D, meta, opts = {}) {
  const kota = meta.kotaTtd || '.................';
  const tgl = opts.tanggal || formatTanggal(new Date());
  const nipKepsek = meta.nipKepsek ? `NIP. ${meta.nipKepsek}` : 'NIP. .................................';
  const nipGuru = meta.nipGuru ? `NIP. ${meta.nipGuru}` : 'NIP. .................................';

  return [
    pText(D, '', { spacingBefore: 160, spacingAfter: 40 }),
    new D.Table({
      width: { size: 100, type: D.WidthType.PERCENTAGE },
      rows: [
        new D.TableRow({
          cantSplit: true,
          children: [
            makeCell(
              D,
              [
                pText(D, 'Mengetahui,', { spacingAfter: 20 }),
                pText(D, 'Kepala Sekolah', { spacingAfter: 520 }),
                pText(D, meta.namaKepsek || '....................................', { bold: true, underline: true, spacingAfter: 20 }),
                pText(D, nipKepsek, { spacingAfter: 0 })
              ],
              { widthPct: 37, border: false, margins: { top: 40, bottom: 40, left: 160, right: 60 } }
            ),
            makeCell(
              D,
              pText(D, '', { spacingAfter: 0 }),
              { widthPct: 26, border: false, margins: { top: 0, bottom: 0, left: 0, right: 0 } }
            ),
            makeCell(
              D,
              [
                pText(D, `${kota}, ${tgl}`, { spacingAfter: 20 }),
                pText(D, 'Guru Mata Pelajaran', { spacingAfter: 520 }),
                pText(D, meta.namaGuru || '....................................', { bold: true, underline: true, spacingAfter: 20 }),
                pText(D, nipGuru, { spacingAfter: 0 })
              ],
              { widthPct: 37, border: false, margins: { top: 40, bottom: 40, left: 40, right: 140 } }
            )
          ]
        })
      ]
    })
  ];
}

function buildDataTableDocx(D, headers, rows, colWidths = []) {
  const headerRow = new D.TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((hdr, idx) =>
      makeCell(D, pText(D, hdr, { bold: true, size: 19, align: 'center', spacingAfter: 0 }), {
        widthPct: colWidths[idx],
        shading: 'EEF2F7'
      })
    )
  });

  const bodyRows = rows.map(
    (r) =>
      new D.TableRow({
        cantSplit: true,
        children: r.map((cellVal, idx) => {
          const rawItems = Array.isArray(cellVal) ? cellVal : [cellVal];
          const textList = rawItems.flatMap((item) => String(item ?? '').split(/\r?\n/));
          return makeCell(
            D,
            textList.map((ln, li) =>
              pText(D, ln || ' ', { size: 19, spacingAfter: li === textList.length - 1 ? 0 : 30 })
            ),
            { widthPct: colWidths[idx] }
          );
        })
      })
  );

  return new D.Table({
    width: { size: 100, type: D.WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows]
  });
}

function buildMetaTableDocx(D, pairs) {
  return new D.Table({
    width: { size: 100, type: D.WidthType.PERCENTAGE },
    rows: pairs.map(
      ([k, v]) =>
        new D.TableRow({
          children: [
            makeCell(D, pText(D, k, { bold: true, size: 20, spacingAfter: 0 }), { widthPct: 30, border: false, margins: { top: 30, bottom: 30, left: 40, right: 40 } }),
            makeCell(D, pText(D, `: ${v || '-'}`, { size: 20, spacingAfter: 0 }), { widthPct: 70, border: false, margins: { top: 30, bottom: 30, left: 40, right: 40 } })
          ]
        })
    )
  });
}

async function packDocxSections(D, meta, paperSpec, children, filename) {
  const isLand = paperSpec.orientasi === 'landscape';
  const pageW = D.convertMillimetersToTwip(isLand ? paperSpec.hMm : paperSpec.wMm);
  const pageH = D.convertMillimetersToTwip(isLand ? paperSpec.wMm : paperSpec.hMm);
  const margin = D.convertMillimetersToTwip(14);
  const kop = await buildKopSuratDocx(D, meta);
  const ttd = buildTtdDocx(D, meta);

  const doc = new D.Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageW,
              height: pageH,
              orientation: isLand ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT
            },
            margin: { top: margin, right: margin, bottom: margin, left: margin }
          }
        },
        children: [...kop, ...children, ...ttd]
      }
    ]
  });

  const blob = await D.Packer.toBlob(doc);
  downloadBlob(blob, filename);
  return filename;
}

export async function exportCpTpAtpDocx(mapelOrId, semester = '1') {
  const D = await ensureDocxLib();
  const state = getState();
  const mapel = getActiveMapel(mapelOrId);
  if (!mapel) throw new Error('Mata pelajaran belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const tps = (state.cpTpAtp || [])
    .filter((t) => !t.isDeleted && t.mapelId === mapel.id && String(t.semester) === String(semester))
    .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
  if (!tps.length) throw new Error(`Belum ada data TP/ATP pada Semester ${semester}.`);

  const cek = cekJpAtp(mapel.id, semester, state);
  const children = [
    pText(D, 'ALUR TUJUAN PEMBELAJARAN (CP - TP - ATP)', { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
    pText(D, `Semester ${String(semester) === '1' ? '1 (Ganjil)' : '2 (Genap)'} · Tahun Ajaran ${meta.tahunAjaran || '-'}`, { align: 'center', size: 21, spacingAfter: 120 }),
    buildMetaTableDocx(D, [
      ['Mata Pelajaran', mapel.namaMapel],
      ['Fase / Kelas', `Fase ${mapel.fase} / Kelas ${mapel.kelas}`],
      ['Kurikulum', mapel.kurikulum || 'Kurikulum Merdeka'],
      ['Total JP ATP / Target APE', `${cek.total} JP / ${cek.target || '-'} JP`]
    ]),
    pText(D, '', { spacingAfter: 60 }),
    buildDataTableDocx(
      D,
      ['Kode', 'Bab & Elemen', 'Capaian Pembelajaran (CP)', 'Rumusan TP & Materi', 'KKO & Dimensi Profil', 'JP'],
      tps.map((t) => {
        const dims = parseJson(t.dimensiProfilJson, []).join(', ');
        return [
          t.kodeTp || '-',
          [t.bab || '-', `Elemen: ${t.elemen || '-'}`],
          t.rumusanCp || '-',
          [t.rumusanTp || '-', `Materi: ${t.lingkupMateri || '-'}`],
          [`KKO: ${t.kataKerjaOperasional || '-'}`, dims ? `Dimensi: ${dims}` : '-'],
          String(t.alokasiJp || 0)
        ];
      }),
      [8, 16, 24, 28, 17, 7]
    )
  ];

  const spec = getPaperSpec('cptpatp', 'landscape');
  const fname = sanitizeFileName(`ATP-${mapel.kodeMapel || mapel.namaMapel}-Sem${semester}`) + '.docx';
  return packDocxSections(D, meta, spec, children, fname);
}

export async function exportModulAjarDocx(modulId) {
  const D = await ensureDocxLib();
  const state = getState();
  const modul = (state.modulAjar || []).find((m) => !m.isDeleted && m.id === modulId)
    || (state.modulAjar || []).find((m) => !m.isDeleted && m.mapelId === state._ui?.activeMapelId);
  if (!modul) throw new Error('Modul Ajar belum tersedia untuk diekspor.');

  const mapel = getActiveMapel(modul.mapelId);
  const meta = getEffectiveMeta(mapel, state);
  const tpIds = parseJson(modul.tpIdsJson, []);
  const tps = (state.cpTpAtp || []).filter((t) => !t.isDeleted && tpIds.includes(t.id));
  const idf = parseJson(modul.identifikasiJson, {});
  const des = parseJson(modul.desainJson, {});
  const peng = parseJson(modul.pengalamanBelajarJson, {});
  const ases = parseJson(modul.asesmenJson, {});
  const dif = parseJson(modul.diferensiasiJson, {});

  const children = [
    pText(D, 'RENCANA PEMBELAJARAN MENDALAM (MODUL AJAR)', { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
    pText(D, modul.judulModul || '-', { bold: true, size: 22, align: 'center', spacingAfter: 120 }),
    buildMetaTableDocx(D, [
      ['Satuan Pendidikan', meta.namaSekolah || '-'],
      ['Mata Pelajaran', `${mapel?.namaMapel || '-'} (Fase ${mapel?.fase || '-'} / Kelas ${mapel?.kelas || '-'})`],
      ['Semester / Pertemuan', `Semester ${modul.semester} · Pertemuan ke-${modul.pertemuanKe || 1}`],
      ['Alokasi Waktu', `${modul.alokasiJp || 0} JP`],
      ['Tujuan Pembelajaran', tps.map((t) => `[${t.kodeTp}] ${t.rumusanTp}`).join(' | ') || '-']
    ]),
    pText(D, 'A. IDENTIFIKASI PESERTA DIDIK & MATERI', { bold: true, size: 22, spacingBefore: 140, spacingAfter: 60 }),
    buildMetaTableDocx(D, [
      ['Kesiapan Peserta Didik', idf.kesiapanPesertaDidik || '-'],
      ['Karakteristik Materi', idf.karakteristikMateri || '-'],
      ['Dimensi Profil Lulusan', (idf.dimensiProfil || []).join(', ') || '-']
    ]),
    pText(D, 'B. DESAIN PEMBELAJARAN', { bold: true, size: 22, spacingBefore: 140, spacingAfter: 60 }),
    buildMetaTableDocx(D, [
      ['Lintas Disiplin Ilmu', des.lintasDisiplin || '-'],
      ['Topik Pembelajaran', des.topikPembelajaran || '-'],
      ['Praktik Pedagogis & Model', `${des.praktikPedagogis || '-'} (${des.modelPembelajaran || '-'})`],
      ['Kemitraan & Lingkungan', `${des.kemitraan || '-'} · ${des.lingkunganBelajar || '-'}`],
      ['Pemanfaatan Digital', des.pemanfaatanDigital || '-']
    ]),
    pText(D, 'C. SUMBER AJAR & BAHAN EKSPLORASI', { bold: true, size: 22, spacingBefore: 140, spacingAfter: 60 }),
    ...pMultiLine(D, des.sumberAjar || 'Sumber ajar belum disusun.', { size: 20 }),
    pText(D, 'D. PENGALAMAN BELAJAR (MEMAHAMI — MENGAPLIKASI — MEREFLEKSI)', { bold: true, size: 22, spacingBefore: 140, spacingAfter: 60 }),
    pText(D, `Prinsip: ${(peng.prinsipPembelajaran || []).join(', ') || '-'}`, { italic: true, size: 20, spacingAfter: 60 }),
    pText(D, '1. Kegiatan Pendahuluan / Awal', { bold: true, size: 20, spacingAfter: 30 }),
    ...pMultiLine(D, peng.kegiatanAwal, { size: 20 }),
    pText(D, '2. Kegiatan Inti — Tahap Memahami', { bold: true, size: 20, spacingAfter: 30 }),
    ...pMultiLine(D, peng.memahami, { size: 20 }),
    pText(D, '3. Kegiatan Inti — Tahap Mengaplikasi', { bold: true, size: 20, spacingAfter: 30 }),
    ...pMultiLine(D, peng.mengaplikasi, { size: 20 }),
    pText(D, '4. Kegiatan Inti — Tahap Merefleksi', { bold: true, size: 20, spacingAfter: 30 }),
    ...pMultiLine(D, peng.merefleksi, { size: 20 }),
    pText(D, '5. Kegiatan Penutup', { bold: true, size: 20, spacingAfter: 30 }),
    ...pMultiLine(D, peng.kegiatanPenutup, { size: 20 }),
    pText(D, 'E. ASESMEN & DIFERENSIASI', { bold: true, size: 22, spacingBefore: 120, spacingAfter: 60 }),
    buildMetaTableDocx(D, [
      ['Asesmen Awal', ases.awal || '-'],
      ['Asesmen Proses', ases.proses || '-'],
      ['Asesmen Akhir', ases.akhir || '-'],
      ['Layanan Remedial', dif.remedial || '-'],
      ['Layanan Pengayaan', dif.pengayaan || '-']
    ]),
    pText(D, 'F. REFLEKSI GURU', { bold: true, size: 22, spacingBefore: 120, spacingAfter: 40 }),
    ...pMultiLine(D, modul.refleksiGuru, { size: 20 })
  ];

  const spec = getPaperSpec('modul', 'portrait');
  const fname = sanitizeFileName(`ModulAjar-${mapel?.kodeMapel || 'Mapel'}-${modul.judulModul}`) + '.docx';
  return packDocxSections(D, meta, spec, children, fname);
}

export async function exportLkpdDocx(lkpdId) {
  const D = await ensureDocxLib();
  const state = getState();
  const lkpd = (state.lkpd || []).find((l) => !l.isDeleted && l.id === lkpdId)
    || (state.lkpd || []).find((l) => !l.isDeleted && l.mapelId === state._ui?.activeMapelId);
  if (!lkpd) throw new Error('LKPD belum tersedia untuk diekspor.');

  const mapel = getActiveMapel(lkpd.mapelId);
  const meta = getEffectiveMeta(mapel, state);
  const tp = (state.cpTpAtp || []).find((t) => !t.isDeleted && t.id === lkpd.tpId);
  const petunjuk = parseJson(lkpd.petunjukJson, []);
  const aktivitas = parseJson(lkpd.aktivitasJson, []);
  const rubrik = parseJson(lkpd.rubrikPenilaianJson, []);

  const stimNodes = await buildStimulusDocxParagraphs(D, lkpd.stimulus);
  const stimulusBox = new D.Table({
    width: { size: 100, type: D.WidthType.PERCENTAGE },
    rows: [
      new D.TableRow({
        children: [
          makeCell(
            D,
            [
              pText(D, 'STIMULUS & PEMANTIK MASALAH', { bold: true, size: 20, spacingAfter: 40 }),
              ...stimNodes
            ],
            { widthPct: 100, shading: 'F8FAFC' }
          )
        ]
      })
    ]
  });

  const children = [
    pText(D, 'LEMBAR KERJA PESERTA DIDIK (LKPD)', { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
    pText(D, lkpd.judulLkpd || '-', { bold: true, size: 22, align: 'center', spacingAfter: 100 }),
    buildMetaTableDocx(D, [
      ['Mata Pelajaran', `${mapel?.namaMapel || '-'} (Kelas ${mapel?.kelas || '-'})`],
      ['Tujuan Pembelajaran', tp ? `[${tp.kodeTp}] ${tp.rumusanTp}` : '-'],
      ['Tipe Kerja / Durasi', `${lkpd.tipeKerja || 'Kelompok'} · ${lkpd.alokasiMenit || 90} menit`],
      ['Nama / Kelompok', '........................................................................   Kelas: ............']
    ]),
    pText(D, 'Petunjuk Pengerjaan:', { bold: true, size: 21, spacingBefore: 100, spacingAfter: 40 }),
    ...petunjuk.map((pt, i) => pText(D, `${i + 1}. ${pt}`, { size: 20, spacingAfter: 30 })),
    pText(D, '', { spacingAfter: 40 }),
    stimulusBox,
    pText(D, 'Aktivitas Pembelajaran Mendalam:', { bold: true, size: 21, spacingBefore: 120, spacingAfter: 60 }),
    buildDataTableDocx(
      D,
      ['No', 'Tahap', 'Instruksi Aktivitas & Format Jawaban', 'Ruang Jawaban Siswa', 'Skor'],
      aktivitas.map((a, i) => [
        String(a.nomor || i + 1),
        a.tahap || '-',
        [a.instruksi || '-', `(${a.formatJawaban || 'Uraian'})`],
        [' ', ' ', ' '],
        String(a.skorMaks || 0)
      ]),
      [6, 14, 38, 34, 8]
    ),
    pText(D, 'Rubrik Penilaian LKPD:', { bold: true, size: 21, spacingBefore: 120, spacingAfter: 60 }),
    buildDataTableDocx(
      D,
      ['No', 'Aspek Penilaian', 'Kriteria Skor Maksimal', 'Skor'],
      rubrik.map((r, i) => [String(i + 1), r.aspek || '-', r.kriteria || '-', String(r.skorMaks || 0)]),
      [8, 32, 50, 10]
    )
  ];

  const spec = getPaperSpec('lkpd', 'portrait');
  const fname = sanitizeFileName(`LKPD-${mapel?.kodeMapel || 'Mapel'}-${lkpd.judulLkpd}`) + '.docx';
  return packDocxSections(D, meta, spec, children, fname);
}

export async function exportAsesmenNaskahDocx(asesmenId) {
  const D = await ensureDocxLib();
  const state = getState();
  const paket = (state.asesmen || []).find((a) => !a.isDeleted && a.id === asesmenId);
  if (!paket) throw new Error('Paket asesmen belum dipilih.');

  const mapel = getActiveMapel(paket.mapelId);
  const meta = getEffectiveMeta(mapel, state);
  const soals = (state.asesmenSoal || [])
    .filter((s) => !s.isDeleted && s.asesmenId === paket.id)
    .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
  if (!soals.length) throw new Error('Paket soal masih kosong.');

  const soalParagraphs = [];
  for (let idx = 0; idx < soals.length; idx++) {
    const s = soals[idx];
    const no = s.nomorUrut || idx + 1;
    const opsi = parseJson(s.opsiJson, []);
    const bentuk = s.bentukSoal || 'PG';

    if (s.stimulus) {
      const stimParas = await buildStimulusDocxParagraphs(D, s.stimulus, {
        prefixLabel: `[Stimulus Soal No. ${no}] `
      });
      soalParagraphs.push(...stimParas);
    }
    soalParagraphs.push(pText(D, `${no}. ${s.pertanyaan || '-'} (${bentuk} · Skor ${s.skorMaks})`, { bold: true, size: 21, spacingBefore: 60, spacingAfter: 40 }));

    if (bentuk === 'PG' || bentuk === 'PG Kompleks') {
      const prefix = bentuk === 'PG Kompleks' ? '[ ] ' : '';
      opsi.forEach((opt, oi) => {
        soalParagraphs.push(pText(D, `    ${prefix}${alphaLabel(oi)}. ${opt}`, { size: 20, spacingAfter: 25 }));
      });
    } else if (bentuk === 'Benar-Salah') {
      soalParagraphs.push(
        buildDataTableDocx(
          D,
          ['No', 'Pernyataan', 'Benar', 'Salah'],
          opsi.map((o, oi) => [String(oi + 1), o?.pernyataan || '-', '[  ]', '[  ]']),
          [8, 68, 12, 12]
        )
      );
    } else if (bentuk === 'Menjodohkan') {
      const rotatedRight = rotateMenjodohkanRight(Array.isArray(opsi) ? opsi : []);
      soalParagraphs.push(
        buildDataTableDocx(
          D,
          ['No', 'Kolom A (Premis)', 'Jawab', 'Kolom B (Pilihan)'],
          (Array.isArray(opsi) ? opsi : []).map((o, oi) => [
            String(oi + 1),
            o?.kiri || '-',
            '....',
            `${alphaLabel(oi)}. ${rotatedRight[oi]?.kanan || '-'}`
          ]),
          [8, 40, 12, 40]
        )
      );
    } else {
      soalParagraphs.push(pText(D, 'Jawaban: ..........................................................................................................', { size: 20, spacingAfter: 40 }));
      soalParagraphs.push(pText(D, '..........................................................................................................................', { size: 20, spacingAfter: 80 }));
    }
  }

  const children = [
    pText(D, `${(paket.jenisAsesmen || 'ASESMEN').toUpperCase()} — ${(paket.judulPaket || '').toUpperCase()}`, { bold: true, size: 24, align: 'center', spacingAfter: 60 }),
    buildMetaTableDocx(D, [
      ['Mata Pelajaran', `${mapel?.namaMapel || '-'} (Fase ${mapel?.fase || '-'} / Kelas ${mapel?.kelas || '-'})`],
      ['Semester / Durasi', `Semester ${paket.semester} · Waktu: ${paket.durasiMenit || 60} menit`],
      ['Nama / Kelas Peserta', '....................................................   Kelas / No: ................']
    ]),
    pText(D, 'Petunjuk Umum:', { bold: true, size: 21, spacingBefore: 100, spacingAfter: 30 }),
    ...pMultiLine(D, paket.petunjukUmum, { size: 20 }),
    pText(D, 'NASKAH SOAL', { bold: true, size: 22, spacingBefore: 100, spacingAfter: 40 }),
    ...soalParagraphs
  ];

  const spec = getPaperSpec('asesmen', 'portrait');
  const fname = sanitizeFileName(`NaskahSoal-${paket.judulPaket}`) + '.docx';
  return packDocxSections(D, meta, spec, children, fname);
}

export async function exportAsesmenKisiDocx(asesmenId) {
  const D = await ensureDocxLib();
  const state = getState();
  const paket = (state.asesmen || []).find((a) => !a.isDeleted && a.id === asesmenId);
  const mapel = paket ? getActiveMapel(paket.mapelId, state) : null;
  const meta = getEffectiveMeta(mapel, state);
  const soals = (state.asesmenSoal || [])
    .filter((s) => !s.isDeleted && s.asesmenId === asesmenId)
    .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
  const data = buildKisiKisiSheetData(asesmenId, state);
  const kisiRows = data.sheets[0].aoa.slice(6, 6 + soals.length);
  const skor = cekSkorAsesmen(asesmenId, state);

  const children = [
    pText(D, `KISI-KISI, KUNCI JAWABAN & PEDOMAN PENSKORAN`, { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
    pText(D, paket?.judulPaket || '-', { bold: true, size: 21, align: 'center', spacingAfter: 100 }),
    pText(D, `A. Kisi-Kisi Soal (Total Skor: ${skor.total} poin)`, { bold: true, size: 21, spacingAfter: 60 }),
    buildDataTableDocx(
      D,
      ['No', 'TP', 'Materi Pokok', 'Indikator Soal', 'Bentuk', 'Level', 'Skor'],
      kisiRows.map((r) => [String(r[0]), String(r[1]), String(r[2]), String(r[3]), String(r[4]), String(r[5]), String(r[7])]),
      [6, 8, 22, 36, 12, 8, 8]
    ),
    pText(D, 'B. Kunci Jawaban, Pembahasan & Pedoman Penskoran', { bold: true, size: 21, spacingBefore: 140, spacingAfter: 60 }),
    buildDataTableDocx(
      D,
      ['No', 'Bentuk', 'Kunci Jawaban', 'Pembahasan & Pedoman Penskoran', 'Skor'],
      soals.map((s, i) => [
        String(s.nomorUrut || i + 1),
        s.bentukSoal || 'PG',
        s.kunciJawaban || '-',
        [s.pembahasan || '-', `Pedoman: ${s.pedomanPenskoran || '-'}`],
        String(s.skorMaks || 0)
      ]),
      [7, 13, 22, 50, 8]
    )
  ];

  const spec = getPaperSpec('asesmen', 'landscape');
  const fname = sanitizeFileName(`KisiKisi-Kunci-${paket?.judulPaket || 'Asesmen'}`) + '.docx';
  return packDocxSections(D, meta, spec, children, fname);
}

export async function exportBundelSupervisiDocx(mapelOrId, supervisiCfg = null) {
  const D = await ensureDocxLib();
  const state = getState();
  const mapel = getActiveMapel(mapelOrId);
  if (!mapel) throw new Error('Mata pelajaran aktif belum dipilih.');
  const meta = getEffectiveMeta(mapel, state);

  const cfg = {
    semesterScope: 'all',
    modulMode: 'sample',
    namaPengawas: '',
    nipPengawas: '',
    tanggalPengesahan: '',
    ...(state._ui?.supervisiConfig || {}),
    ...(supervisiCfg || {}),
    sections: {
      cover: true,
      pengesahan: true,
      daftarIsi: true,
      ape: true,
      cptpatp: true,
      prota: true,
      promes: true,
      kktp: true,
      modul: true,
      lkpd: true,
      asesmen: true,
      ...(state._ui?.supervisiConfig?.sections || {}),
      ...(supervisiCfg?.sections || {})
    }
  };

  const sems = cfg.semesterScope === '1' ? ['1'] : cfg.semesterScope === '2' ? ['2'] : ['1', '2'];
  const semTitle =
    cfg.semesterScope === '1'
      ? 'SEMESTER 1 (GANJIL)'
      : cfg.semesterScope === '2'
        ? 'SEMESTER 2 (GENAP)'
        : 'SEMESTER 1 (GANJIL) DAN SEMESTER 2 (GENAP)';
  const tgl = cfg.tanggalPengesahan || formatTanggal(new Date());
  const rombel = parseJson(mapel.daftarRombelJson, []);
  const audit = auditConstructiveAlignment(mapel.id, state);
  const paperSpec = getPaperSpec('supervisi', 'portrait');
  const margin = D.convertMillimetersToTwip(14);

  const makeSection = (children, landscape = false) => ({
    properties: {
      page: {
        size: {
          width: D.convertMillimetersToTwip(landscape ? paperSpec.hMm : paperSpec.wMm),
          height: D.convertMillimetersToTwip(landscape ? paperSpec.wMm : paperSpec.hMm),
          orientation: landscape ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT
        },
        margin: { top: margin, right: margin, bottom: margin, left: margin }
      }
    },
    children
  });

  const docSections = [];

  // 1. Cover Page
  if (cfg.sections.cover) {
    const logoSpec =
      (await dataUrlToImageSpec(meta.logoSekolah, { maxW: 84, maxH: 84 })) ||
      (await dataUrlToImageSpec(meta.logoInstansi, { maxW: 84, maxH: 84 }));
    const coverChildren = [
      pText(D, 'KURIKULUM MERDEKA · PENDEKATAN PEMBELAJARAN MENDALAM', { bold: true, size: 20, align: 'center', color: '1E3A8A', spacingBefore: 240, spacingAfter: 180 }),
      ...(logoSpec
        ? [
            new D.Paragraph({
              alignment: D.AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new D.ImageRun({
                  data: logoSpec.bytes,
                  transformation: { width: logoSpec.width, height: logoSpec.height },
                  type: logoSpec.type
                })
              ]
            })
          ]
        : []),
      pText(D, 'PORTOFOLIO PERANGKAT PEMBELAJARAN', { bold: true, size: 34, align: 'center', spacingAfter: 80 }),
      pText(D, `${semTitle} · TAHUN AJARAN ${meta.tahunAjaran || '-'}`, { bold: true, size: 24, align: 'center', spacingAfter: 360 }),
      pText(D, 'MATA PELAJARAN:', { bold: true, size: 20, align: 'center', spacingAfter: 40 }),
      pText(D, (mapel.namaMapel || '-').toUpperCase(), { bold: true, size: 30, align: 'center', spacingAfter: 60 }),
      pText(D, `Fase ${mapel.fase} · Kelas ${mapel.kelas}${rombel.length ? ` (${rombel.join(', ')})` : ''} · ${mapel.jpPerMinggu} JP/Minggu`, { size: 22, align: 'center', spacingAfter: 420 }),
      buildMetaTableDocx(D, [
        ['Disusun Oleh', meta.namaGuru || '-'],
        ['NIP', meta.nipGuru || '-'],
        ['Satuan Pendidikan', meta.namaSekolah || '-'],
        ['NPSN', meta.npsn || '-']
      ]),
      pText(D, (meta.instansi || '').toUpperCase(), { bold: true, size: 22, align: 'center', spacingBefore: 560, spacingAfter: 40 }),
      pText(D, (meta.namaSekolah || 'SATUAN PENDIDIKAN').toUpperCase(), { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
      pText(D, meta.kotaTtd || '', { size: 21, align: 'center' })
    ];
    docSections.push(makeSection(coverChildren, false));
  }

  // 2. Lembar Pengesahan
  if (cfg.sections.pengesahan) {
    const pengawasExtra = String(cfg.namaPengawas || '').trim()
      ? [
          pText(D, 'Mengetahui / Mengesahkan,', { align: 'center', spacingBefore: 240, spacingAfter: 20 }),
          pText(D, 'Pengawas Sekolah Pembina', { align: 'center', spacingAfter: 520 }),
          pText(D, cfg.namaPengawas, { bold: true, underline: true, align: 'center', spacingAfter: 20 }),
          pText(D, cfg.nipPengawas ? `NIP. ${cfg.nipPengawas}` : 'NIP. .................................', { align: 'center' })
        ]
      : [];

    docSections.push(
      makeSection(
        [
          ...(await buildKopSuratDocx(D, meta)),
          pText(D, 'LEMBAR PENGESAHAN PERANGKAT PEMBELAJARAN', { bold: true, size: 26, align: 'center', spacingAfter: 40 }),
          pText(D, `TAHUN AJARAN ${meta.tahunAjaran || '-'}`, { bold: true, size: 22, align: 'center', spacingAfter: 160 }),
          pText(
            D,
            'Setelah dilakukan pemeriksaan kelengkapan administrasi, kesesuaian alokasi jam efektif, serta keterpaduan Constructive Alignment berbasis Pembelajaran Mendalam pada Kurikulum Merdeka, maka dokumen Perangkat Pembelajaran berikut:',
            { align: 'justify', size: 22, spacingAfter: 120 }
          ),
          buildDataTableDocx(
            D,
            ['Atribut Dokumen', 'Keterangan'],
            [
              ['Mata Pelajaran', `${mapel.namaMapel} (${mapel.kodeMapel || '-'})`],
              ['Fase / Kelas / Rombel', `Fase ${mapel.fase} / Kelas ${mapel.kelas}${rombel.length ? ` (${rombel.join(', ')})` : ''}`],
              ['Cakupan Semester', semTitle],
              ['Guru Penyusun', `${meta.namaGuru || '-'}${meta.nipGuru ? ` (NIP. ${meta.nipGuru})` : ''}`],
              ['Satuan Pendidikan', `${meta.namaSekolah || '-'}${meta.npsn ? ` (NPSN: ${meta.npsn})` : ''}`]
            ],
            [34, 66]
          ),
          pText(
            D,
            `dinyatakan SAH dan LAYAK DIGUNAKAN sebagai pedoman pelaksanaan pembelajaran, asesmen, dan dokumen supervisi akademik Tahun Ajaran ${meta.tahunAjaran || '-'}.`,
            { align: 'justify', size: 22, spacingBefore: 140, spacingAfter: 100 }
          ),
          ...buildTtdDocx(D, meta, { tanggal: tgl }),
          ...pengawasExtra
        ],
        false
      )
    );
  }

  // 3. Daftar Isi & Rekapitulasi Audit Supervisi
  if (cfg.sections.daftarIsi) {
    const tps = (state.cpTpAtp || []).filter((r) => !r.isDeleted && r.mapelId === mapel.id && sems.includes(String(r.semester)));
    const protas = (state.prota || []).filter((r) => !r.isDeleted && r.mapelId === mapel.id && sems.includes(String(r.semester)));
    const moduls = (state.modulAjar || []).filter((r) => !r.isDeleted && r.mapelId === mapel.id && sems.includes(String(r.semester)));
    const asesmens = (state.asesmen || []).filter((r) => !r.isDeleted && r.mapelId === mapel.id && sems.includes(String(r.semester)));

    docSections.push(
      makeSection(
        [
          ...(await buildKopSuratDocx(D, meta)),
          pText(D, 'DAFTAR ISI & REKAPITULASI AUDIT SUPERVISI AKADEMIK', { bold: true, size: 24, align: 'center', spacingAfter: 120 }),
          buildDataTableDocx(
            D,
            ['No', 'Komponen Perangkat Pembelajaran', 'Status', 'Catatan Validasi'],
            [
              ['1', 'Sampul Resmi & Lembar Pengesahan', 'Lengkap', `Tanggal ${tgl}`],
              ['2', 'Analisis Pekan Efektif (APE)', cfg.sections.ape ? 'Terlampir' : 'Dilewati', sems.map((s) => `Smt ${s}`).join(' & ')],
              ['3', 'CP - TP - ATP', `${tps.length} TP`, sems.map((s) => { const c = cekJpAtp(mapel.id, s, state); return `Smt ${s}: ${c.total}/${c.target} JP`; }).join(' · ')],
              ['4', 'Program Tahunan (PROTA) & PROMES', `${protas.length} baris`, sems.map((s) => { const c = cekJpProta(mapel.id, s, state); return `Smt ${s}: ${c.total}/${c.target} JP`; }).join(' · ')],
              ['5', 'KKTP', `${audit.tpCoveredKktp}/${audit.tpTotal} TP`, 'Rubrik / Interval / Deskripsi'],
              ['6', 'Modul Ajar / RPM & LKPD', `${moduls.length} Modul`, 'Memahami — Mengaplikasi — Merefleksi'],
              ['7', 'Instrumen Asesmen & Kisi-Kisi', `${asesmens.length} Paket`, `Constructive Alignment: ${audit.score}% (${audit.alignedSoalCount}/${audit.soalTotal} soal selaras)`]
            ],
            [7, 41, 16, 36]
          )
        ],
        false
      )
    );
  }

  // 4. APE
  if (cfg.sections.ape) {
    for (const sem of sems) {
      const ape = (state.ape || []).find((r) => !r.isDeleted && r.mapelId === mapel.id && String(r.semester) === sem);
      if (!ape) continue;
      const calc = hitungApe(parseJson(ape.rincianBulanJson, []), ape.jpPerMinggu || mapel.jpPerMinggu, ape.cadanganJp);
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, `ANALISIS PEKAN EFEKTIF (APE) — SEMESTER ${sem}`, { bold: true, size: 24, align: 'center', spacingAfter: 100 }),
            buildDataTableDocx(
              D,
              ['No', 'Bulan', 'Jml Pekan', 'Tdk Efektif', 'Efektif', 'Keterangan'],
              [
                ...calc.rincian.map((r, i) => [String(i + 1), r.bulan, String(r.jumlahPekan), String(r.pekanTidakEfektif), String(r.pekanEfektif), r.keterangan || '-']),
                ['', 'JUMLAH', String(calc.totalPekan), String(calc.totalPekanTidakEfektif), String(calc.totalPekanEfektif), `Total: ${calc.totalJamEfektif} JP (Intrakurikuler: ${calc.jamEfektifIntrakurikuler} JP)`]
              ],
              [7, 20, 13, 14, 13, 33]
            ),
              ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          false
        )
      );
    }
  }

  // 5. CP-TP-ATP (Landscape)
  if (cfg.sections.cptpatp) {
    const tps = (state.cpTpAtp || [])
      .filter((t) => !parseBool(t.isDeleted) && t.mapelId === mapel.id && sems.includes(String(t.semester)))
      .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
    if (tps.length) {
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, 'CAPAIAN, TUJUAN & ALUR TUJUAN PEMBELAJARAN (CP-TP-ATP)', { bold: true, size: 24, align: 'center', spacingAfter: 100 }),
            buildDataTableDocx(
              D,
              ['No', 'Smt', 'Elemen', 'Kode', 'Lingkup Materi & Rumusan TP', 'Bloom', 'JP', 'Dimensi Profil'],
              tps.map((t, i) => {
                const bl = klasifikasiBloomTp(t);
                return [
                  String(i + 1),
                  String(t.semester),
                  t.elemen || '-',
                  t.kodeTp || '-',
                  `${t.lingkupMateri || ''}: ${t.rumusanTp || ''}`,
                  `${bl.level} (${bl.kategori})`,
                  String(t.alokasiJp || 0),
                  parseJson(t.dimensiProfilJson, []).join(', ') || '-'
                ];
              }),
              [5, 6, 15, 8, 35, 9, 6, 16]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          true
        )
      );
    }
  }

  // 6a. PROTA
  if (cfg.sections.prota) {
    const protas = (state.prota || [])
      .filter((p) => !parseBool(p.isDeleted) && p.mapelId === mapel.id && sems.includes(String(p.semester)))
      .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
    if (protas.length) {
      const tpMap = new Map(
        (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted)).map((t) => [t.id, t])
      );
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, 'PROGRAM TAHUNAN (PROTA)', { bold: true, size: 24, align: 'center', spacingAfter: 100 }),
            buildDataTableDocx(
              D,
              ['No', 'Smt', 'Jenis', 'Kode TP', 'Uraian Kegiatan / Tujuan Pembelajaran', 'JP', 'Keterangan'],
              protas.map((p, i) => [
                String(i + 1),
                String(p.semester),
                p.jenisBaris || 'TP',
                tpMap.get(p.tpId)?.kodeTp || '-',
                p.labelKegiatan || '-',
                String(p.alokasiJp || 0),
                p.keterangan || '-'
              ]),
              [6, 7, 12, 10, 39, 8, 18]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          false
        )
      );
    }
  }

  // 6b. PROMES (Landscape)
  if (cfg.sections.promes) {
    const ta = meta.tahunAjaran || '2025/2026';
    const protaMap = new Map(
      (state.prota || []).filter((p) => !parseBool(p.isDeleted)).map((p) => [p.id, p])
    );
    const tpMap = new Map(
      (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted)).map((t) => [t.id, t])
    );
    for (const sem of sems) {
      const promesRows = (state.promes || [])
        .filter((r) => !parseBool(r.isDeleted) && r.mapelId === mapel.id && String(r.semester) === sem)
        .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
      if (!promesRows.length) continue;
      const ape = (state.ape || []).find(
        (r) => !parseBool(r.isDeleted) && r.mapelId === mapel.id && String(r.semester) === sem
      );
      const months = getSemesterMonths(ape, sem, ta);
      const headers = ['No', 'TP / Kegiatan Pembelajaran', 'JP', ...months.map((m) => `${m.shortName} (M1-M${m.jumlahPekan})`)];
      const monthWidth = Math.floor(62 / Math.max(1, months.length));
      const widths = [5, 100 - 5 - 7 - monthWidth * months.length, 7, ...months.map(() => monthWidth)];

      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, `PROGRAM SEMESTER (PROMES) — SEMESTER ${sem === '1' ? '1 (GANJIL)' : '2 (GENAP)'}`, {
              bold: true,
              size: 24,
              align: 'center',
              spacingAfter: 100
            }),
            buildDataTableDocx(
              D,
              headers,
              promesRows.map((r, i) => {
                const p = protaMap.get(r.protaId);
                const tp = tpMap.get(r.tpId);
                const dist = normalizeDistribusiMap(months, r.distribusiPekanJson);
                const label = tp ? `[${tp.kodeTp}] ${tp.lingkupMateri}` : p?.labelKegiatan || r.catatan || '-';
                return [
                  String(i + 1),
                  label,
                  String(r.totalJpTarget || 0),
                  ...months.map((m) => {
                    const wks = (dist[m.ym] || []).slice(0, m.jumlahPekan);
                    const active = wks
                      .map((v, wi) => (Number(v) > 0 ? `M${wi + 1}:${v}` : ''))
                      .filter(Boolean)
                      .join(', ');
                    return active || '-';
                  })
                ];
              }),
              widths
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          true
        )
      );
    }
  }

  // 7. KKTP
  if (cfg.sections.kktp) {
    const tpMap = new Map(
      (state.cpTpAtp || [])
        .filter((t) => !parseBool(t.isDeleted) && t.mapelId === mapel.id && sems.includes(String(t.semester)))
        .map((t) => [t.id, t])
    );
    const kktps = (state.kktp || [])
      .filter((k) => !parseBool(k.isDeleted) && k.mapelId === mapel.id && tpMap.has(k.tpId))
      .sort((a, b) => {
        const ta = tpMap.get(a.tpId) || {};
        const tb = tpMap.get(b.tpId) || {};
        return Number(ta.semester || 0) - Number(tb.semester || 0) || Number(ta.urutan || 0) - Number(tb.urutan || 0);
      });
    if (kktps.length) {
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, 'KRITERIA KETERCAPAIAN TUJUAN PEMBELAJARAN (KKTP)', { bold: true, size: 24, align: 'center', spacingAfter: 100 }),
            buildDataTableDocx(
              D,
              ['No', 'Kode TP', 'Materi', 'Pendekatan', 'Kriteria Ketercapaian', 'Batas Tuntas'],
              kktps.map((k, i) => {
                const tp = tpMap.get(k.tpId);
                const rub = parseJson(k.rubrikKriteriaJson, []);
                const intv = parseJson(k.skalaIntervalJson, []);
                const desk = parseJson(k.deskripsiKriteriaJson, []);
                const info =
                  k.pendekatan === 'rubrik'
                    ? rub.map((r) => `${r.aspek}: Cakap (${r.cakap || '-'})`).join('; ')
                    : k.pendekatan === 'interval'
                      ? intv.map((x) => `${x.min}-${x.max}%: ${x.label}`).join(' | ')
                      : desk
                          .map((d) =>
                            d && typeof d === 'object'
                              ? `${d.kriteria || d.indikator || '-'} (${d.memadai !== false ? 'Memadai' : 'Perlu Bimbingan'})`
                              : String(d || '-')
                          )
                          .join('; ');
                return [String(i + 1), tp?.kodeTp || '-', tp?.lingkupMateri || '-', k.pendekatan, info || '-', `${k.batasTuntas || 75}%`];
              }),
              [6, 10, 22, 12, 40, 10]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          true
        )
      );
    }
  }

  // 8. Modul Ajar
  if (cfg.sections.modul) {
    const allMods = (state.modulAjar || []).filter(
      (m) => !parseBool(m.isDeleted) && m.mapelId === mapel.id && sems.includes(String(m.semester))
    );
    const selectedMods =
      cfg.modulMode === 'all' ? allMods : sems.map((s) => allMods.find((m) => String(m.semester) === s)).filter(Boolean);
    const allTps = (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted) && t.mapelId === mapel.id);

    for (const mod of selectedMods) {
      const ident = parseJson(mod.identifikasiJson, {});
      const desain = parseJson(mod.desainJson, {});
      const peng = parseJson(mod.pengalamanBelajarJson, {});
      const as = parseJson(mod.asesmenJson, {});
      const dif = parseJson(mod.diferensiasiJson, {});
      const tpIds = parseJson(mod.tpIdsJson, []);
      const linked = allTps.filter((t) => tpIds.includes(t.id));

      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, 'RENCANA PEMBELAJARAN MENDALAM (MODUL AJAR / RPM)', { bold: true, size: 24, align: 'center', spacingAfter: 40 }),
            pText(D, `${mod.judulModul} (Semester ${mod.semester} · ${mod.alokasiJp || 2} JP)`, { bold: true, size: 21, align: 'center', spacingAfter: 100 }),
            buildDataTableDocx(
              D,
              ['Komponen RPM', 'Uraian Pembelajaran'],
              [
                ['Tujuan Pembelajaran', linked.map((t) => `[${t.kodeTp}] ${t.rumusanTp}`).join('\n') || '-'],
                ['Identifikasi & Dimensi Profil', `${ident.kesiapanPesertaDidik || '-'}\nDimensi: ${(ident.dimensiProfil || []).join(', ')}`],
                ['Desain & Lingkungan Belajar', `Model: ${desain.modelPembelajaran || '-'} · ${desain.praktikPedagogis || '-'}\nLintas Disiplin: ${desain.lintasDisiplin || '-'}\nDigital: ${desain.pemanfaatanDigital || '-'}`],
                ['Kegiatan Awal', peng.kegiatanAwal || '-'],
                ['Inti 1 — Memahami', peng.memahami || '-'],
                ['Inti 2 — Mengaplikasi', peng.mengaplikasi || '-'],
                ['Inti 3 — Merefleksi', peng.merefleksi || '-'],
                ['Kegiatan Penutup', peng.kegiatanPenutup || '-'],
                ['Asesmen & Diferensiasi', `Awal: ${as.awal || '-'}\nProses: ${as.proses || '-'}\nAkhir: ${as.akhir || '-'}\nRemedial: ${dif.remedial || '-'} | Pengayaan: ${dif.pengayaan || '-'}`]
              ],
              [28, 72]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          false
        )
      );
    }
  }

  // 9. LKPD
  if (cfg.sections.lkpd) {
    const modSemMap = new Map(
      (state.modulAjar || []).filter((m) => !parseBool(m.isDeleted)).map((m) => [m.id, String(m.semester)])
    );
    const tpSemMap = new Map(
      (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted)).map((t) => [t.id, String(t.semester)])
    );
    const getLkpdSem = (l) => modSemMap.get(l.modulId) || tpSemMap.get(l.tpId) || '1';
    const lkpds = (state.lkpd || []).filter(
      (l) => !parseBool(l.isDeleted) && l.mapelId === mapel.id && sems.includes(getLkpdSem(l))
    );
    const selectedLkpds =
      cfg.modulMode === 'all'
        ? lkpds
        : sems.map((s) => lkpds.find((l) => getLkpdSem(l) === s)).filter(Boolean);
    for (const lkpd of selectedLkpds) {
      const acts = parseJson(lkpd.aktivitasJson, []);
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, `LEMBAR KERJA PESERTA DIDIK (LKPD) — ${lkpd.judulLkpd}`, { bold: true, size: 23, align: 'center', spacingAfter: 80 }),
            ...(lkpd.stimulus ? await buildStimulusDocxParagraphs(D, lkpd.stimulus, { prefixLabel: 'Stimulus: ' }) : []),
            buildDataTableDocx(
              D,
              ['No', 'Tahap PM', 'Instruksi Aktivitas', 'Format Produk', 'Skor'],
              acts.map((a, i) => [String(a.nomor || i + 1), a.tahap || '-', a.instruksi || '-', a.formatJawaban || '-', String(a.skorMaks || 0)]),
              [7, 18, 49, 17, 9]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          false
        )
      );
    }
  }

  // 10. Kisi-Kisi & Asesmen
  if (cfg.sections.asesmen) {
    const pakets = (state.asesmen || []).filter(
      (a) => !parseBool(a.isDeleted) && a.mapelId === mapel.id && sems.includes(String(a.semester))
    );
    const selectedPakets =
      cfg.modulMode === 'all' ? pakets : sems.map((s) => pakets.find((p) => String(p.semester) === s)).filter(Boolean);
    const tpMap = new Map(
      (state.cpTpAtp || []).filter((t) => !parseBool(t.isDeleted)).map((t) => [t.id, t])
    );

    for (const paket of selectedPakets) {
      const soals = (state.asesmenSoal || [])
        .filter((s) => !parseBool(s.isDeleted) && s.asesmenId === paket.id)
        .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
      if (!soals.length) continue;
      docSections.push(
        makeSection(
          [
            ...(await buildKopSuratDocx(D, meta)),
            pText(D, `KISI-KISI & INSTRUMEN ASESMEN — ${paket.judulPaket}`, { bold: true, size: 23, align: 'center', spacingAfter: 80 }),
            buildDataTableDocx(
              D,
              ['No', 'TP & KKO', 'Pokok Soal & Indikator', 'Bentuk', 'Level & Alignment', 'Kunci', 'Skor'],
              soals.map((s) => {
                const tp = tpMap.get(s.tpId);
                const bl = tp ? klasifikasiBloomTp(tp) : null;
                const al = cekKeselarasanSoal(s, tp || null);
                return [
                  String(s.nomorUrut),
                  `${tp?.kodeTp || '-'} (${bl ? bl.level : '-'})`,
                  [s.pertanyaan || '-', s.indikatorSoal ? `Indikator: ${s.indikatorSoal}` : ''].filter(Boolean),
                  s.bentukSoal || 'PG',
                  `${s.levelKognitif || 'L2'} (${al.status})`,
                  String(s.kunciJawaban || '-'),
                  String(s.skorMaks || 0)
                ];
              }),
              [6, 12, 38, 12, 14, 10, 8]
            ),
            ...buildTtdDocx(D, meta, { tanggal: tgl })
          ],
          true
        )
      );
    }
  }

  if (!docSections.length) {
    throw new Error('Pilih minimal satu komponen dokumen untuk diekspor.');
  }

  const doc = new D.Document({ sections: docSections });
  const blob = await D.Packer.toBlob(doc);
  const fname = sanitizeFileName(`Bundel-Supervisi-${mapel.kodeMapel || mapel.namaMapel}-Kelas-${mapel.kelas}`) + '.docx';
  return downloadBlob(blob, fname);
}

export async function runExportWithToast(fn, loadingMsg = 'Menyiapkan dokumen ekspor...') {
  toast(loadingMsg, 'info', 2200);
  try {
    const res = await fn();
    const fname = typeof res === 'string' ? res : res?.filename || 'berkas';
    toast(`Ekspor selesai: ${fname}`, 'success', 4200);
    return res;
  } catch (err) {
    toast(err?.message || 'Gagal mengekspor dokumen.', 'error', 5200);
    throw err;
  }
}
