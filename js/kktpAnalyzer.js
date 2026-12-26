import { parseJson } from './store.js';

const SAMPLE_STUDENTS = [
  ['Aditya Pratama', 88],
  ['Aisyah Nur Rahma', 94],
  ['Bagas Saputra', 72],
  ['Citra Lestari', 81],
  ['Daffa Alfarizi', 64],
  ['Dewi Anggraini', 91],
  ['Eka Putra Wijaya', 78],
  ['Fajar Siddiq', 56],
  ['Gita Permata Sari', 85],
  ['Hafiz Maulana', 96],
  ['Indah Kusuma', 76],
  ['Joko Susilo', 69],
  ['Kayla Azzahra', 89],
  ['Lutfi Hakim', 82],
  ['Maya Puspita', 74],
  ['Nabila Syifa', 92],
  ['Oki Setiawan', 58],
  ['Putri Maharani', 84],
  ['Rafi Ahmad Dani', 79],
  ['Salsabila Khairunnisa', 95],
  ['Taufik Hidayat', 67],
  ['Vina Melati', 80],
  ['Wahyu Nugroho', 77],
  ['Zahra Amalia', 90]
];

function splitCsvLine(line, sep) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === sep && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols.map((c) => c.replace(/^"|"$/g, '').trim());
}

function parseNumericScore(raw) {
  if (raw === null || raw === undefined) return NaN;
  const s = String(raw).trim();
  if (!s) return NaN;
  // Format Google Forms "85 / 100" atau "85.00 / 100"
  const slashMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
  if (slashMatch) {
    const got = Number(slashMatch[1].replace(',', '.'));
    const max = Number(slashMatch[2].replace(',', '.'));
    if (!Number.isFinite(got) || !Number.isFinite(max) || max <= 0 || got < 0 || got > max) {
      return NaN;
    }
    return Math.round((got / max) * 1000) / 10;
  }
  const cleaned = s.replace('%', '').replace(',', '.').trim();
  // Tolak kode seperti NISN berawalan '00...' atau angka di luar rentang wajar nilai 0..100
  if (/^0\d{3,}$/.test(cleaned)) return NaN;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return NaN;
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val < 0 || val > 100) return NaN;
  return Math.round(val * 10) / 10;
}

/**
 * Mem-parsing teks CSV / TSV (Excel Indonesia `;`, CSV `,`, tempelan Excel `\t`, maupun ekspor Google Forms).
 */
export function parseNilaiCsv(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];

  const first = lines[0];
  const sep = first.includes('\t')
    ? '\t'
    : first.split(';').length >= first.split(',').length && first.includes(';')
      ? ';'
      : ',';

  const parsedRows = lines.map((ln) => splitCsvLine(ln, sep));
  const headerCandidate = parsedRows[0].map((h) => h.toLowerCase().trim());
  const firstRowHasScore =
    headerCandidate.length >= 2 &&
    headerCandidate.slice(1).some((cell) => !Number.isNaN(parseNumericScore(cell)));
  const hasHeader =
    !firstRowHasScore &&
    headerCandidate.some((h) =>
      /^(no\.?|nomor|nama|siswa|peserta|nilai|skor|score|total\s+points?|timestamp|email|nisn?)\b/i.test(h)
    );

  let nameCol = -1;
  let scoreCol = -1;
  let noCol = -1;

  if (hasHeader) {
    noCol = headerCandidate.findIndex((h) => /^(no\.?|nomor|absen)\b/i.test(h));
    nameCol = headerCandidate.findIndex((h) => /\b(nama|siswa|peserta|student|murid)\b/i.test(h));
    scoreCol = headerCandidate.findIndex((h) => /\b(nilai|skor|score|angka|hasil|points?)\b/i.test(h));
  } else if (
    parsedRows.length >= 2 &&
    parsedRows[0].length >= 3 &&
    /^\d+$/.test(parsedRows[0][0]) &&
    Number(parsedRows[0][0]) === 1 &&
    Number(parsedRows[1][0]) === 2
  ) {
    // Kolom pertama adalah nomor urut (1, 2, ...) -> jangan pernah dipakai sebagai nilai siswa
    noCol = 0;
  }

  const startIdx = hasHeader ? 1 : 0;
  const students = [];

  for (let r = startIdx; r < parsedRows.length; r++) {
    const cols = parsedRows[r];
    if (!cols.length || cols.every((c) => !c)) continue;

    let nama = '';
    let nilai = NaN;
    let rowScoreCol = scoreCol;

    if (nameCol !== -1 && scoreCol !== -1) {
      nama = cols[nameCol] || '';
      nilai = parseNumericScore(cols[scoreCol]);
    } else if (cols.length >= 2) {
      if (scoreCol !== -1) {
        nilai = parseNumericScore(cols[scoreCol]);
        rowScoreCol = scoreCol;
      } else {
        for (let c = cols.length - 1; c >= 0; c--) {
          if (c === noCol || c === nameCol) continue;
          const sc = parseNumericScore(cols[c]);
          if (!Number.isNaN(sc)) {
            nilai = sc;
            rowScoreCol = c;
            break;
          }
        }
      }

      if (nameCol !== -1) {
        nama = cols[nameCol] || '';
      } else {
        for (let c = 0; c < cols.length; c++) {
          if (c === rowScoreCol || c === noCol) continue;
          if (cols[c] && Number.isNaN(Number(cols[c])) && !cols[c].includes('@')) {
            nama = cols[c];
            break;
          }
        }
      }
    }

    if (nama && !Number.isNaN(nilai)) {
      students.push({ nama: nama.trim(), nilai });
    }
  }

  return students;
}

export function formatRowsToCsvText(rows = []) {
  return rows.map((r) => `${r.nama};${r.nilai}`).join('\n');
}

export function getSampleNilaiRows() {
  return SAMPLE_STUDENTS.map(([nama, nilai]) => ({ nama, nilai }));
}

export function buildTemplateNilaiCsv(kelas = 'X-1') {
  const lines = [
    'No;Nama Siswa;Kelas;Nilai',
    ...SAMPLE_STUDENTS.slice(0, 10).map(([nama, nilai], idx) => `${idx + 1};${nama};${kelas};${nilai}`)
  ];
  return lines.join('\n');
}

export function analyzeNilaiKktp(rows = [], kktp = null) {
  const batas = Math.min(95, Math.max(50, Number(kktp?.batasTuntas) || 75));
  const customIntervals =
    kktp?.pendekatan === 'interval' ? parseJson(kktp?.skalaIntervalJson, []) : [];

  const bbUpper = Math.max(40, batas - 16);
  const cakapUpper = Math.min(98, Math.round(batas + (100 - batas) * 0.56));

  const classify = (nilai) => {
    const n = Number(nilai) || 0;
    const isTuntas = n >= batas;

    if (Array.isArray(customIntervals) && customIntervals.length >= 3) {
      const sorted = [...customIntervals].sort((a, b) => Number(a.min) - Number(b.min));
      let hitIdx = sorted.findIndex((it) => n >= Number(it.min) && n <= Number(it.max));
      if (hitIdx === -1) {
        // Tangani nilai desimal di celah antar-interval integer (misal 74.6 di antara 60-74 dan 75-87)
        hitIdx = 0;
        for (let idx = 0; idx < sorted.length; idx++) {
          if (n >= Number(sorted[idx].min)) {
            hitIdx = idx;
          }
        }
      }
      const keys = ['baru_berkembang', 'layak', 'cakap', 'mahir'];
      const shortLabels = ['Baru Berkembang', 'Layak', 'Cakap', 'Mahir'];
      let mappedTier = Math.min(3, Math.round((hitIdx / Math.max(1, sorted.length - 1)) * 3));
      // Pastikan tierKey selalu selaras dengan status ketuntasan batasTuntas agar siswa tidak terhitung ganda
      if (isTuntas && mappedTier < 2) mappedTier = 2;
      if (!isTuntas && mappedTier >= 2) mappedTier = 1;

      const tierKey = keys[mappedTier];
      const customLabel = String(sorted[hitIdx]?.label || '').trim();
      return {
        tierKey,
        kategori: customLabel || shortLabels[mappedTier],
        tuntas: isTuntas,
        tindakLanjut:
          (isTuntas === (Number(sorted[hitIdx]?.min) >= batas) ? sorted[hitIdx]?.tindakLanjut : '') ||
          (isTuntas ? 'Tuntas — Penguatan / Pengayaan proyek kontekstual' : 'Remedial terfokus pada kriteria yang belum tuntas')
      };
    }

    if (n <= bbUpper) {
      return {
        tierKey: 'baru_berkembang',
        kategori: 'Baru Berkembang',
        tuntas: false,
        tindakLanjut: 'Remedial bimbingan intensif dari konsep dasar & pendampingan bertahap'
      };
    }
    if (n < batas) {
      return {
        tierKey: 'layak',
        kategori: 'Layak',
        tuntas: false,
        tindakLanjut: 'Remedial terfokus pada indikator yang belum dikuasai & tutor sebaya'
      };
    }
    if (n <= cakapUpper) {
      return {
        tierKey: 'cakap',
        kategori: 'Cakap',
        tuntas: true,
        tindakLanjut: 'Tuntas — Penguatan latihan aplikatif & diskusi kontekstual'
      };
    }
    return {
      tierKey: 'mahir',
      kategori: 'Mahir',
      tuntas: true,
      tindakLanjut: 'Tuntas Unggul — Pengayaan tantangan HOTS / menjadi tutor sebaya'
    };
  };

  const students = rows.map((r, i) => {
    const nilai = Math.min(100, Math.max(0, Number(r.nilai) || 0));
    const cls = classify(nilai);
    return {
      no: i + 1,
      nama: String(r.nama || `Siswa ${i + 1}`),
      nilai,
      ...cls
    };
  });

  const count = students.length;
  const sum = students.reduce((a, s) => a + s.nilai, 0);
  const avg = count ? Math.round((sum / count) * 10) / 10 : 0;
  const max = count ? Math.max(...students.map((s) => s.nilai)) : 0;
  const min = count ? Math.min(...students.map((s) => s.nilai)) : 0;
  const tuntasCount = students.filter((s) => s.tuntas).length;
  const belumTuntasCount = count - tuntasCount;
  const pctTuntas = count ? Math.round((tuntasCount / count) * 1000) / 10 : 0;

  const tiers = {
    baru_berkembang: students.filter((s) => s.tierKey === 'baru_berkembang').length,
    layak: students.filter((s) => s.tierKey === 'layak').length,
    cakap: students.filter((s) => s.tierKey === 'cakap').length,
    mahir: students.filter((s) => s.tierKey === 'mahir').length
  };

  const remedialList = students.filter((s) => !s.tuntas).sort((a, b) => a.nilai - b.nilai);
  const pengayaanList = students.filter((s) => s.tuntas).sort((a, b) => b.nilai - a.nilai);

  let rekomendasiKlasikal = 'Masukkan atau impor daftar nilai siswa untuk melihat rekomendasi tindak lanjut pembelajaran.';
  if (count > 0) {
    if (pctTuntas >= 85) {
      rekomendasiKlasikal =
        belumTuntasCount === 0
          ? 'Ketuntasan klasikal sangat optimal (100%). Pembelajaran langsung dilanjutkan ke TP berikutnya dengan tantangan pengayaan HOTS.'
          : `Ketuntasan klasikal tercapai (${pctTuntas}% ≥ 85%). Pembelajaran dilanjutkan ke TP berikutnya; berikan pendampingan remedial individual/tutor sebaya bagi ${belumTuntasCount} siswa.`;
    } else if (pctTuntas >= 50) {
      rekomendasiKlasikal = `Ketuntasan klasikal ${pctTuntas}% (50%–84%). Disarankan melakukan pembelajaran ulang kelompok kecil pada indikator esensial bagi ${belumTuntasCount} siswa dengan bantuan ${tiers.mahir} siswa Mahir sebagai tutor sebaya.`;
    } else {
      rekomendasiKlasikal = `Ketuntasan klasikal masih ${pctTuntas}% (< 50%). Disarankan melakukan pembelajaran ulang secara klasikal menggunakan metode, media visual, dan pendekatan Pembelajaran Mendalam yang lebih konkret.`;
    }
  }

  return {
    batasTuntas: batas,
    count,
    avg,
    max,
    min,
    tuntasCount,
    belumTuntasCount,
    pctTuntas,
    isKlasikalTuntas: pctTuntas >= 85,
    tiers,
    students,
    remedialList,
    pengayaanList,
    rekomendasiKlasikal
  };
}
