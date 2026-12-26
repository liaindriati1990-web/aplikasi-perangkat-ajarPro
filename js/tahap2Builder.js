import { BULAN_SEMESTER } from './config.js';
import { parseJson, toJson } from './store.js';

export function parseTahunAjaranYears(tahunAjaran = '2025/2026') {
  const match = String(tahunAjaran || '').match(/(\d{4})\s*\/\s*(\d{4})/);
  if (match) {
    return { startYear: Number(match[1]), endYear: Number(match[2]) };
  }
  const nowYear = new Date().getFullYear();
  return { startYear: nowYear, endYear: nowYear + 1 };
}

export function getSemesterMonths(ape, semester, tahunAjaran = '2025/2026') {
  const sem = String(semester) === '2' ? 2 : 1;
  const { startYear, endYear } = parseTahunAjaranYears(ape?.tahunAjaran || tahunAjaran);
  const year = sem === 1 ? startYear : endYear;
  const monthNames = BULAN_SEMESTER[sem];
  const monthNums = sem === 1 ? [7, 8, 9, 10, 11, 12] : [1, 2, 3, 4, 5, 6];
  const rincian = parseJson(ape?.rincianBulanJson, []);
  const defaultWeeks = sem === 1 ? [4, 5, 4, 5, 4, 4] : [4, 4, 4, 5, 4, 4];

  return monthNames.map((namaBulan, idx) => {
    const r = rincian[idx] || {};
    const jumlahPekan = Math.min(6, Math.max(1, Number(r.jumlahPekan) || defaultWeeks[idx] || 4));
    const pekanTidakEfektif = Math.min(jumlahPekan, Math.max(0, Number(r.pekanTidakEfektif) || 0));
    const efektifMask = new Array(jumlahPekan).fill(true);

    // Awal semester (Juli / Januari): pekan tidak efektif di awal bulan; bulan lain di akhir bulan
    const fromStart = namaBulan === 'Juli' || namaBulan === 'Januari';
    for (let i = 0; i < pekanTidakEfektif; i++) {
      const targetIdx = fromStart ? i : jumlahPekan - 1 - i;
      efektifMask[targetIdx] = false;
    }

    const ym = `${year}-${String(monthNums[idx]).padStart(2, '0')}`;
    return {
      ym,
      namaBulan,
      shortName: namaBulan.slice(0, 3),
      jumlahPekan,
      pekanTidakEfektif,
      pekanEfektif: Math.max(0, jumlahPekan - pekanTidakEfektif),
      efektifMask,
      keterangan: String(r.keterangan || '')
    };
  });
}

export function normalizeDistribusiMap(months, rawDist) {
  const parsed = parseJson(rawDist, {});
  const parsedKeys = parsed && typeof parsed === 'object' ? Object.keys(parsed) : [];
  const result = {};
  for (const m of months) {
    const monthSuffix = m.ym.slice(4); // "-07", "-01", dst.
    let arr = Array.isArray(parsed?.[m.ym]) ? parsed[m.ym] : null;
    if (!arr && parsedKeys.length) {
      // Migrasi transparan jika tahun ajaran diganti (misal "2025-07" -> "2026-07") agar jadwal tidak hilang
      const fallbackKey = parsedKeys.find((k) => String(k).endsWith(monthSuffix) && Array.isArray(parsed[k]));
      if (fallbackKey) arr = parsed[fallbackKey];
    }
    const safeArr = arr || [];
    const slotCount = Math.max(5, Number(m.jumlahPekan) || 5);
    const padded = new Array(slotCount).fill(0);
    for (let i = 0; i < slotCount; i++) {
      padded[i] = i < m.jumlahPekan ? Math.max(0, Number(safeArr[i]) || 0) : 0;
    }
    result[m.ym] = padded;
  }
  return result;
}

export function buildProtaDrafts({ mapelId, tahunAjaran, semester, tps = [], ape = null, includeCadangan = true }) {
  const sem = String(semester);
  const sortedTps = [...tps].sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
  const tpRows = sortedTps.map((tp) => ({
    mapelId,
    tahunAjaran,
    semester: sem,
    urutan: 0,
    jenisBaris: 'TP',
    tpId: tp.id,
    labelKegiatan: `${tp.kodeTp} — ${tp.lingkupMateri}`,
    alokasiJp: Math.max(1, Number(tp.alokasiJp) || 2),
    keterangan: tp.bab || tp.elemen || ''
  }));

  const rows = [...tpRows];
  if (includeCadangan && ape) {
    const totalTarget = Math.max(0, Number(ape.totalJamEfektif) || 0);
    const sumTp = tpRows.reduce((acc, r) => acc + r.alokasiJp, 0);
    let sisa = totalTarget - sumTp;
    const midIdx = Math.ceil(tpRows.length / 2);

    if (sisa >= 2) {
      rows.splice(midIdx, 0, {
        mapelId,
        tahunAjaran,
        semester: sem,
        urutan: 0,
        jenisBaris: 'STS',
        tpId: '',
        labelKegiatan: `Sumatif Tengah Semester (STS) ${sem === '1' ? 'Ganjil' : 'Genap'}`,
        alokasiJp: 2,
        keterangan: 'Asesmen sumatif tengah semester'
      });
      sisa -= 2;
    }

    if (sisa >= 2) {
      rows.push({
        mapelId,
        tahunAjaran,
        semester: sem,
        urutan: 0,
        jenisBaris: 'SAS',
        tpId: '',
        labelKegiatan: sem === '1' ? 'Sumatif Akhir Semester (SAS) Ganjil' : 'Sumatif Akhir Tahun / Semester Genap',
        alokasiJp: 2,
        keterangan: 'Asesmen sumatif akhir semester'
      });
      sisa -= 2;
    }

    if (sisa >= 4) {
      rows.push({
        mapelId,
        tahunAjaran,
        semester: sem,
        urutan: 0,
        jenisBaris: 'Kokurikuler',
        tpId: '',
        labelKegiatan: 'Penguatan Profil Lulusan / Kokurikuler',
        alokasiJp: 2,
        keterangan: 'Penguatan karakter lintas disiplin'
      });
      sisa -= 2;
    }

    if (sisa > 0) {
      rows.push({
        mapelId,
        tahunAjaran,
        semester: sem,
        urutan: 0,
        jenisBaris: 'Cadangan',
        tpId: '',
        labelKegiatan: 'Cadangan / Pengayaan / Remedial',
        alokasiJp: sisa,
        keterangan: 'Penyesuaian jam efektif & pendalaman materi'
      });
    }
  }

  return rows.map((row, idx) => ({ ...row, urutan: idx + 1 }));
}

export function distributePromesAuto({ protaRows = [], ape, semester, tahunAjaran, jpPerMinggu }) {
  const ordered = [...protaRows].sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
  const months = getSemesterMonths(ape, semester, tahunAjaran);
  const jp = Math.max(1, Number(jpPerMinggu) || Number(ape?.jpPerMinggu) || 2);

  // Kumpulkan slot pekan efektif berurutan
  const slots = [];
  for (const m of months) {
    for (let w = 0; w < m.jumlahPekan; w++) {
      if (m.efektifMask[w]) {
        slots.push({ ym: m.ym, weekIdx: w, cap: jp });
      }
    }
  }

  let slotCursor = 0;
  return ordered.map((pRow, idx) => {
    const dist = {};
    for (const m of months) {
      dist[m.ym] = new Array(Math.max(5, Number(m.jumlahPekan) || 5)).fill(0);
    }

    let need = Math.max(0, Number(pRow.alokasiJp) || 0);
    while (need > 0 && slotCursor < slots.length) {
      const slot = slots[slotCursor];
      if (slot.cap <= 0) {
        slotCursor += 1;
        continue;
      }
      const take = Math.min(need, slot.cap);
      dist[slot.ym][slot.weekIdx] += take;
      slot.cap -= take;
      need -= take;
      if (slot.cap <= 0) slotCursor += 1;
    }

    return {
      mapelId: pRow.mapelId,
      semester: String(semester),
      protaId: pRow.id,
      tpId: pRow.tpId || '',
      urutan: idx + 1,
      totalJpTarget: Math.max(0, Number(pRow.alokasiJp) || 0),
      distribusiPekanJson: toJson(dist),
      catatan: pRow.jenisBaris !== 'TP' ? pRow.labelKegiatan : ''
    };
  });
}

export function buildDefaultInterval(batasTuntas = 75) {
  const b = Math.min(95, Math.max(50, Math.round(Number(batasTuntas) || 75)));
  const lowMax = Math.max(30, b - 21);
  const midHigh = Math.min(98, Math.max(b + 1, Math.round(b + (100 - b) * 0.56)));
  return [
    {
      min: 0,
      max: lowMax,
      label: 'Belum Mencapai',
      tindakLanjut: 'Remedial di seluruh bagian materi'
    },
    {
      min: lowMax + 1,
      max: b - 1,
      label: 'Belum Mencapai Ketuntasan',
      tindakLanjut: 'Remedial pada bagian indikator yang belum dikuasai'
    },
    {
      min: b,
      max: midHigh,
      label: 'Sudah Mencapai Ketuntasan',
      tindakLanjut: 'Tuntas — tidak perlu remedial'
    },
    {
      min: midHigh + 1,
      max: 100,
      label: 'Sudah Mencapai (Sangat Baik)',
      tindakLanjut: 'Pengayaan atau tantangan proyek lanjutan'
    }
  ];
}

function getContextualRubrikAndDeskripsi(tp) {
  const el = String(tp?.elemen || '').toLowerCase();
  const materi = String(tp?.lingkupMateri || 'materi pembelajaran').trim();

  if (el.includes("qur'an") || el.includes('quran') || el.includes('hadis')) {
    return {
      rubrik: [
        {
          aspek: 'Kelancaran membaca & hafalan (tajwid)',
          baruBerkembang: 'Masih terbata-bata membaca dalil dan belum tepat menerapkan hukum tajwid dasar.',
          layak: 'Mampu membaca dalil cukup lancar meski masih ada sedikit kekeliruan makhraj/tajwid.',
          cakap: 'Mampu membaca tartil sesuai tajwid dan menghafal dalil terkait dengan lancar.',
          mahir: 'Membaca sangat tartil, hafal fasih, serta mampu menjelaskan hukum tajwidnya kepada teman.'
        },
        {
          aspek: `Pemahaman & analisis kandungan (${materi})`,
          baruBerkembang: 'Menyebutkan arti kosakata kunci secara terbatas tanpa keterkaitan isi ayat.',
          layak: 'Menjelaskan isi pokok ayat/hadis secara umum dengan bantuan guru.',
          cakap: 'Menganalisis pesan utama ayat/hadis dan mengaitkannya dengan konteks kehidupan remaja.',
          mahir: 'Menganalisis secara kritis, membandingkan sumber pendukung, dan merumuskan solusi kontekstual.'
        },
        {
          aspek: 'Pengamalan & pembiasaan sikap',
          baruBerkembang: 'Belum menunjukkan pembiasaan sikap sesuai pesan dalil dalam keseharian.',
          layak: 'Mulai membiasakan sikap sesuai pesan ayat/hadis ketika diingatkan.',
          cakap: 'Konsisten menerapkan pesan ayat/hadis dalam aktivitas belajar dan pergaulan.',
          mahir: 'Menjadi teladan positif dan mengajak teman membiasakan nilai ayat/hadis.'
        }
      ],
      deskripsi: [
        { kriteria: 'Membaca ayat Al-Qur’an/hadis terkait dengan tartil sesuai kaidah tajwid.', memadai: true, catatan: '' },
        { kriteria: `Menjelaskan dan menganalisis pesan pokok tentang ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Menunjukkan sikap atau rencana aksi nyata sesuai kandungan dalil.', memadai: true, catatan: '' }
      ]
    };
  }

  if (el.includes('akidah') || el.includes('akhlak')) {
    return {
      rubrik: [
        {
          aspek: `Penguasaan konsep (${materi})`,
          baruBerkembang: 'Menyebutkan pengertian dasar secara terputus-putus.',
          layak: 'Menjelaskan konsep utama namun belum lengkap mengaitkan contoh konkret.',
          cakap: 'Menganalisis makna, dalil, dan manfaat materi secara runtut serta akurat.',
          mahir: 'Mengevaluasi isu aktual secara kritis berlandaskan nilai akidah/akhlak Islam.'
        },
        {
          aspek: 'Studi kasus & solusi islami',
          baruBerkembang: 'Kesulitan mengidentifikasi masalah moral/sosial pada kasus yang diberikan.',
          layak: 'Mengidentifikasi masalah namun solusi yang diajukan masih umum.',
          cakap: 'Merumuskan solusi etis yang realistis dan sesuai nilai rahmatan lil ‘alamin.',
          mahir: 'Menyajikan solusi inovatif, argumentatif, dan berdampak bagi lingkungan sekolah.'
        },
        {
          aspek: 'Refleksi & pembiasaan karakter',
          baruBerkembang: 'Refleksi diri masih singkat dan belum menggambarkan perubahan sikap.',
          layak: 'Menuliskan komitmen perubahan sikap sederhana.',
          cakap: 'Menunjukkan konsistensi sikap terpuji selama proses diskusi dan kolaborasi.',
          mahir: 'Menjadi penggerak pembiasaan akhlak mulia dan etika bermasyarakat di kelas.'
        }
      ],
      deskripsi: [
        { kriteria: `Memahami konsep, dalil, dan urgensi materi ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Mampu mengevaluasi contoh kasus nyata dan memberi solusi berkarakter.', memadai: true, catatan: '' },
        { kriteria: 'Menunjukkan refleksi serta pembiasaan sikap terpuji dalam aktivitas belajar.', memadai: true, catatan: '' }
      ]
    };
  }

  if (el.includes('fikih')) {
    return {
      rubrik: [
        {
          aspek: `Pemahaman ketentuan hukum (${materi})`,
          baruBerkembang: 'Mengenali istilah umum tanpa memahami syarat atau rukunnya.',
          layak: 'Menjelaskan sebagian syarat, rukun, atau ketentuan pokok secara garis besar.',
          cakap: 'Menganalisis ketentuan hukum, syarat, rukun, serta hikmahnya secara tepat.',
          mahir: 'Menganalisis kasus fikih kontemporer secara tepat beserta dalil dan prinsip keadilannya.'
        },
        {
          aspek: 'Penerapan / simulasi praktik',
          baruBerkembang: 'Memerlukan bimbingan penuh saat melakukan simulasi/perhitungan.',
          layak: 'Melakukan praktik/perhitungan dengan beberapa koreksi.',
          cakap: 'Mendemonstrasikan praktik/perhitungan secara runtut dan benar.',
          mahir: 'Mendemonstrasikan dengan sangat akurat dan membimbing rekan kelompok.'
        },
        {
          aspek: 'Sikap taat syariat & tanggung jawab',
          baruBerkembang: 'Kurang menyadari relevansi aturan hukum Islam dengan kehidupan nyata.',
          layak: 'Memahami pentingnya mematuhi ketentuan dalam konteks tertentu.',
          cakap: 'Menunjukkan kesadaran hukum dan sikap adil dalam diskusi kasus.',
          mahir: 'Mengintegrasikan nilai keadilan dan kemaslahatan dalam kehidupan bermasyarakat.'
        }
      ],
      deskripsi: [
        { kriteria: `Menjelaskan rukun, syarat, dan dasar hukum tentang ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Menerapkan atau menyimulasikan ketentuan hukum pada kasus nyata dengan tepat.', memadai: true, catatan: '' },
        { kriteria: 'Menyajikan simpulan hikmah serta nilai kemaslahatan syariat.', memadai: true, catatan: '' }
      ]
    };
  }

  if (el.includes('peradaban islam')) {
    return {
      rubrik: [
        {
          aspek: `Kronologi & analisis fakta (${materi})`,
          baruBerkembang: 'Menyebutkan tokoh atau peristiwa tanpa konteks waktu/kausalitas.',
          layak: 'Menjelaskan urutan peristiwa utama secara sederhana.',
          cakap: 'Menganalisis peran tokoh, strategi dakwah, dan dinamika sejarah secara runtut.',
          mahir: 'Mengevaluasi dampak sejarah secara kritis dan menghubungkannya dengan isu masa kini.'
        },
        {
          aspek: 'Penyajian karya / presentasi',
          baruBerkembang: 'Karya/ringkasan kurang terstruktur dan belum merujuk sumber terpercaya.',
          layak: 'Karya cukup jelas dengan informasi pokok yang memadai.',
          cakap: 'Karya tersaji menarik, sistematis, dan menggunakan sumber rujukan yang relevan.',
          mahir: 'Karya kreatif, komunikatif, dan menginspirasi diskusi reflektif di kelas.'
        },
        {
          aspek: 'Peneladanan ibrah (hikmah sejarah)',
          baruBerkembang: 'Kesulitan menarik pesan moral dari peristiwa sejarah.',
          layak: 'Menyebutkan satu pesan moral secara umum.',
          cakap: 'Merumuskan nilai keteladanan ulama/tokoh yang relevan bagi pelajar.',
          mahir: 'Mengintegrasikan ibrah sejarah ke dalam rencana kontribusi nyata bagi bangsa.'
        }
      ],
      deskripsi: [
        { kriteria: `Menguraikan alur sejarah dan peran tokoh pada materi ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Menyajikan hasil telaah sejarah dalam bentuk ringkasan/presentasi terstruktur.', memadai: true, catatan: '' },
        { kriteria: 'Menyimpulkan hikmah (ibrah) yang relevan untuk kehidupan masa kini.', memadai: true, catatan: '' }
      ]
    };
  }

  if (el.includes('sejarah')) {
    return {
      rubrik: [
        {
          aspek: `Kronologi & analisis fakta historis (${materi})`,
          baruBerkembang: 'Menyebutkan tokoh atau peristiwa tanpa konteks waktu dan hubungan sebab-akibat.',
          layak: 'Menjelaskan urutan peristiwa utama secara sederhana berdasarkan sumber buku ajar.',
          cakap: 'Menganalisis kronologi, peran tokoh, dan kausalitas peristiwa sejarah secara runtut serta kritis.',
          mahir: 'Mengevaluasi sumber sejarah secara kritis dan menghubungkan relevansi peristiwa dengan dinamika masa kini.'
        },
        {
          aspek: 'Keterampilan historiografi & penyajian karya',
          baruBerkembang: 'Ringkasan/karya belum terstruktur dan belum merujuk pada sumber sejarah yang valid.',
          layak: 'Menyajikan informasi sejarah pokok dengan struktur cukup jelas.',
          cakap: 'Menyajikan kajian sejarah secara sistematis, objektif, dan merujuk sumber yang kredibel.',
          mahir: 'Menyajikan karya sejarah kreatif, komunikatif, dan memicu diskusi reflektif di kelas.'
        },
        {
          aspek: 'Refleksi nilai & kesadaran sejarah',
          baruBerkembang: 'Belum mampu mengaitkan makna peristiwa sejarah dengan kehidupan berbangsa.',
          layak: 'Menyebutkan nilai keteladanan umum dari peristiwa atau tokoh yang dipelajari.',
          cakap: 'Merumuskan nilai keteladanan dan pembelajaran historis yang relevan bagi generasi muda.',
          mahir: 'Mengintegrasikan kesadaran sejarah ke dalam komitmen nyata menjaga persatuan dan kemajuan bangsa.'
        }
      ],
      deskripsi: [
        { kriteria: `Menganalisis kronologi, kausalitas, dan peran tokoh pada materi ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Menyajikan hasil kajian sejarah secara sistematis dengan rujukan sumber yang valid.', memadai: true, catatan: '' },
        { kriteria: 'Menyimpulkan makna serta nilai keteladanan historis untuk kehidupan masa kini.', memadai: true, catatan: '' }
      ]
    };
  }

  if (el.includes('pancasila') || el.includes('undang-undang') || el.includes('bhinneka') || el.includes('negara kesatuan')) {
    return {
      rubrik: [
        {
          aspek: `Analisis konsep kewarganegaraan (${materi})`,
          baruBerkembang: 'Menyebutkan pengertian umum tanpa mengaitkan dasar konstitusi atau nilai Pancasila.',
          layak: 'Menjelaskan konsep utama dengan contoh sederhana di lingkungan sekitar.',
          cakap: 'Menganalisis persoalan secara kritis berdasarkan Pancasila dan UUD NRI Tahun 1945.',
          mahir: 'Mengevaluasi isu aktual lintas skala (lokal–global) disertai argumentasi konstitusional kuat.'
        },
        {
          aspek: 'Gagasan solutif & proyek gotong royong',
          baruBerkembang: 'Belum mampu mengajukan solusi konkret atas permasalahan kasus.',
          layak: 'Mengajukan solusi sederhana yang cukup relevan dengan masalah.',
          cakap: 'Merumuskan gagasan solutif berkeadilan dan berkolaborasi aktif dalam kelompok.',
          mahir: 'Menghasilkan rancangan aksi nyata yang kreatif, inklusif, dan berdampak sosial.'
        },
        {
          aspek: 'Sikap kebangsaan & komunikasi',
          baruBerkembang: 'Kurang aktif menyampaikan pendapat atau menghargai perbedaan.',
          layak: 'Mulai berpartisipasi dan menghargai pendapat rekan dengan arahan.',
          cakap: 'Menunjukkan sikap demokratis, toleran, taat aturan, dan komunikasi santun.',
          mahir: 'Menjadi teladan kewargaan aktif dan memfasilitasi musyawarah yang inklusif.'
        }
      ],
      deskripsi: [
        { kriteria: `Menganalisis konsep dan dasar hukum pada materi ${materi}.`, memadai: true, catatan: '' },
        { kriteria: 'Merumuskan solusi berkeadilan atas kasus aktual di lingkungan sekolah/masyarakat.', memadai: true, catatan: '' },
        { kriteria: 'Menunjukkan sikap demokratis, gotong royong, dan menghargai keberagaman.', memadai: true, catatan: '' }
      ]
    };
  }

  return {
    rubrik: [
      {
        aspek: `Pemahaman konsep (${materi})`,
        baruBerkembang: 'Belum mampu menjelaskan konsep inti secara runtut.',
        layak: 'Mampu menjelaskan sebagian konsep inti dengan bantuan.',
        cakap: 'Mampu menjelaskan dan menerapkan konsep secara tepat dan mandiri.',
        mahir: 'Mampu menganalisis, mengevaluasi, dan mentransfer konsep ke konteks baru.'
      },
      {
        aspek: 'Keterampilan & penyajian hasil',
        baruBerkembang: 'Produk/jawaban belum lengkap dan kurang terorganisasi.',
        layak: 'Produk/jawaban cukup lengkap meski perlu penyempurnaan struktur.',
        cakap: 'Produk/jawaban lengkap, sistematis, dan jelas.',
        mahir: 'Produk/jawaban sangat kreatif, mendalam, dan komunikatif.'
      }
    ],
    deskripsi: [
      { kriteria: `Menunjukkan pemahaman konsep utama pada materi ${materi}.`, memadai: true, catatan: '' },
      { kriteria: 'Menerapkan pemahaman pada latihan atau studi kasus dengan tepat.', memadai: true, catatan: '' },
      { kriteria: 'Menyampaikan hasil kerja dan refleksi belajar dengan jelas.', memadai: true, catatan: '' }
    ]
  };
}

export function buildDefaultKktpForTp(tp, { pendekatan = 'rubrik', batasTuntas = 75 } = {}) {
  const { rubrik, deskripsi } = getContextualRubrikAndDeskripsi(tp);
  return {
    mapelId: tp.mapelId,
    tpId: tp.id,
    pendekatan,
    batasTuntas: Number(batasTuntas) || 75,
    skalaIntervalJson: toJson(buildDefaultInterval(batasTuntas)),
    rubrikKriteriaJson: toJson(rubrik),
    deskripsiKriteriaJson: toJson(deskripsi)
  };
}
