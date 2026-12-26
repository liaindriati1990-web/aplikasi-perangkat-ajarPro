import {
  DIMENSI_PROFIL,
  MODEL_PEMBELAJARAN,
  PRAKTIK_PEDAGOGIS,
  PRINSIP_PM
} from './config.js';
import { parseJson, toJson } from './store.js';
import { klasifikasiBloomTp } from './validators.js';

function detectDomain(mapel, tp) {
  const el = String(tp?.elemen || '').toLowerCase();
  const nm = String(mapel?.namaMapel || '').toLowerCase();
  const kd = String(mapel?.kodeMapel || '').toLowerCase();

  if (el.includes("qur'an") || el.includes('quran') || el.includes('hadis')) return 'pai_quran';
  if (el.includes('akidah') || el.includes('akhlak')) return 'pai_akidah';
  if (el.includes('fikih')) return 'pai_fikih';
  if (el.includes('peradaban islam')) return 'pai_spi';
  if (nm.includes('agama islam') || kd.startsWith('pai-')) return 'pai_akidah';

  if (
    el.includes('pancasila') ||
    el.includes('undang') ||
    el.includes('bhinneka') ||
    el.includes('negara kesatuan') ||
    nm.includes('pancasila')
  ) return 'pp';

  if (nm.includes('agama ') || kd.startsWith('pak') || kd.startsWith('pah') || kd.startsWith('pab')) {
    return 'agama_umum';
  }
  if (
    nm.includes('matematika') ||
    el.includes('kalkulus') ||
    el.includes('aljabar') ||
    el.includes('bilangan') ||
    el.includes('geometri')
  ) return 'matematika';
  if (
    nm.includes('koding') ||
    nm.includes('kecerdasan artifisial') ||
    nm.includes('informatika') ||
    el.includes('komputasional') ||
    el.includes('algoritma')
  ) return 'informatika';
  if (
    nm.includes('fisika') ||
    nm.includes('kimia') ||
    nm.includes('biologi') ||
    nm.includes('pengetahuan alam') ||
    kd.startsWith('ipa')
  ) return 'sains';
  if (
    nm.includes('ekonomi') ||
    nm.includes('sosiologi') ||
    nm.includes('geografi') ||
    nm.includes('sejarah') ||
    nm.includes('antropologi') ||
    nm.includes('pengetahuan sosial') ||
    kd.startsWith('ips')
  ) return 'ips';
  if (
    nm.includes('bahasa') ||
    el.includes('menyimak') ||
    el.includes('membaca') ||
    el.includes('menulis')
  ) return 'bahasa';
  if (
    nm.includes('jasmani') ||
    nm.includes('pjok') ||
    el.includes('bergerak')
  ) return 'pjok';
  if (
    nm.includes('seni') ||
    nm.includes('prakarya') ||
    nm.includes('kewirausahaan') ||
    el.includes('artistik') ||
    el.includes('produksi')
  ) return 'seni_pkwu';

  return 'umum';
}

function getDomainDesignDefaults(domain, tp) {
  const materi = tp?.lingkupMateri || 'materi pembelajaran';
  const defaults = {
    pai_quran: {
      lintasDisiplin: 'Bahasa Arab (kaidah tajwid & kosakata), Sosiologi, dan Literasi Digital',
      kemitraan: 'Guru BTQ/Tahfiz, Remaja Islam Masjid (Rohis), orang tua, dan takmir masjid sekolah',
      lingkungan: 'Ruang kelas kolaboratif, musala/masjid sekolah, dan perpustakaan digital Al-Qur’an',
      digital: 'Mushaf digital Kemenag, audio murattal, papan kolaborasi daring, dan infografis kanvas',
      mediaAwal: 'Murattal ayat pilihan dan studi fenomena aktual remaja'
    },
    pai_akidah: {
      lintasDisiplin: 'Bimbingan Konseling (psikologi remaja), Sosiologi, dan Etika Digital',
      kemitraan: 'Guru BK, pembina Rohis, orang tua, dan komunitas literasi digital sekolah',
      lingkungan: 'Kelas diskusi melingkar (U-shape), musala sekolah, dan lingkungan sosial sekolah',
      digital: 'Video studi kasus etika digital, survei refleksi cepat, dan poster kampanye karakter',
      mediaAwal: 'Video dilema etis atau cuplikan berita interaksi sosial remaja'
    },
    pai_fikih: {
      lintasDisiplin: 'Ekonomi/Matematika (perhitungan syariah/waris), Sosiologi, dan Hukum',
      kemitraan: 'Praktisi ekonomi syariah/KUA setempat, orang tua, dan komunitas masjid',
      lingkungan: 'Ruang kelas berbasis simulasi/roleplay dan laboratorium komputer untuk kalkulasi',
      digital: 'Kalkulator fikih/waris interaktif, bagan alur hukum Islam, dan kuis interaktif',
      mediaAwal: 'Simulasi kasus nyata masyarakat terkait hukum Islam kontemporer'
    },
    pai_spi: {
      lintasDisiplin: 'Sejarah Indonesia, Geografi, dan Seni Budaya',
      kemitraan: 'Guru Sejarah, perpustakaan daerah, dan tokoh budaya/sejarawan lokal',
      lingkungan: 'Kelas galeri karya (gallery walk) dan ruang multimedia sejarah',
      digital: 'Peta interaktif jalur dakwah Nusantara, lini masa digital, dan presentasi visual',
      mediaAwal: 'Peta jalur sejarah peradaban Islam dan artefak budaya Nusantara'
    },
    agama_umum: {
      lintasDisiplin: 'Pendidikan Pancasila, Sosiologi, Bimbingan Konseling, dan Etika Digital',
      kemitraan: 'Pembina rohani sekolah, tokoh masyarakat lintas iman, dan orang tua',
      lingkungan: 'Ruang kelas diskusi reflektif dan lingkungan kegiatan sosial kemasyarakatan',
      digital: 'Kitab suci digital, video inspiratif kemanusiaan, dan jurnal refleksi daring',
      mediaAwal: 'Kisah keteladanan iman dan studi dilema moral pelajar masa kini'
    },
    pp: {
      lintasDisiplin: 'Sejarah Indonesia, Sosiologi, Hukum Tata Negara, dan Literasi Digital',
      kemitraan: 'OSIS/MPK, perangkat desa/kelurahan atau DPRD setempat, dan orang tua',
      lingkungan: 'Kelas simulasi sidang/musyawarah, aula sekolah, dan lingkungan masyarakat sekitar',
      digital: 'Naskah UUD NRI Tahun 1945 & JDIH digital, video dokumenter kebangsaan, dan polling kelas',
      mediaAwal: 'Tayangan peristiwa kebangsaan aktual atau naskah historis BPUPK/UUD 1945'
    },
    bahasa: {
      lintasDisiplin: 'Sosiologi, Sejarah Budaya, Jurnalistik Sekolah, dan Literasi Digital',
      kemitraan: 'Tim mading/pers siswa, perpustakaan daerah, dan komunitas literasi',
      lingkungan: 'Kelas diskusi sastra/literasi, perpustakaan sekolah, dan ruang audiovisual',
      digital: 'KBBI/tesaurus daring, audio gelar wicara/podcast, papan anotasi teks kolaboratif',
      mediaAwal: 'Teks multimodal autentik (artikel, video pendek, atau karya sastra pilihan)'
    },
    matematika: {
      lintasDisiplin: 'Fisika, Ekonomi/Keuangan, Informatika (pemodelan data), dan Statistika',
      kemitraan: 'Rekan guru IPA/Ekonomi dan kelompok belajar olimpiade/riset matematika',
      lingkungan: 'Kelas pemecahan masalah berbasis kelompok dan laboratorium komputer',
      digital: 'GeoGebra/Desmos interaktif, spreadsheet analisis data, dan simulator grafik',
      mediaAwal: 'Masalah kontekstual berbasis grafik, tabel data nyata, atau pola geometris'
    },
    sains: {
      lintasDisiplin: 'Matematika (pengolahan data), Teknologi Lingkungan, Kesehatan, dan Geografi',
      kemitraan: 'Laboran sekolah, puskesmas/dinas lingkungan setempat, dan tim karya ilmiah remaja',
      lingkungan: 'Laboratorium IPA, kebun/lingkungan sekolah, dan kelas presentasi hasil praktikum',
      digital: 'Simulasi PhET interaktif, sensor/aplikasi pengukuran digital, dan spreadsheet grafik',
      mediaAwal: 'Demonstrasi fenomena alam atau eksperimen singkat pemantik inkuiri ilmiah'
    },
    ips: {
      lintasDisiplin: 'Pendidikan Pancasila, Matematika/Statistika Sosial, Bahasa Indonesia, dan TIK',
      kemitraan: 'BPS/pemerintah daerah, pelaku UMKM/koperasi sekolah, museum, dan tokoh masyarakat',
      lingkungan: 'Kelas seminar riset sosial, perpustakaan, dan lingkungan masyarakat sekitar',
      digital: 'Peta digital/SIG (Ina-Geoportal), arsip sejarah digital, dan olah data survei',
      mediaAwal: 'Infografis data sosial-ekonomi, peta tematik, atau arsip peristiwa historis'
    },
    informatika: {
      lintasDisiplin: 'Matematika Diskrit/Logika, Bahasa Inggris (dokumentasi teknis), dan Etika Digital',
      kemitraan: 'Ekstrakurikuler IT/robotik, pengelola lab komputer, dan praktisi teknologi lokal',
      lingkungan: 'Laboratorium komputer jaringan internet dan ruang kerja kolaboratif (makerspace)',
      digital: 'IDE/editor kode (Python/Web), platform AI edukasi etis, dan repositori proyek',
      mediaAwal: 'Demo program mini, studi kasus algoritma sehari-hari, atau uji kasus model AI'
    },
    pjok: {
      lintasDisiplin: 'Biologi (anatomi & fisiologi gerak), Kesehatan/Gizi, dan Psikologi Olahraga',
      kemitraan: 'Pembina ekstrakurikuler olahraga, UKS, puskesmas, dan tim kesehatan sekolah',
      lingkungan: 'Lapangan olahraga sekolah, lintasan lari, gedung serbaguna/matras senam',
      digital: 'Stopwatch/aplikasi pencatat kebugaran, video analisis teknik gerak, dan kalkulator BMI',
      mediaAwal: 'Cuplikan teknik olahraga dan pemeriksaan denyut nadi awal (warm-up)'
    },
    seni_pkwu: {
      lintasDisiplin: 'Sejarah Budaya, Ekonomi Kreatif/Matematika (HPP-BEP), dan Desain Digital',
      kemitraan: 'Pengrajin/seniman lokal, koperasi sekolah/umkm sekitar, dan tim pentas seni',
      lingkungan: 'Studio seni/bengkel prakarya, panggung aula sekolah, dan area bazar sekolah',
      digital: 'Aplikasi desain grafis/DAW musik, kamera dokumentasi, dan katalog pemasaran digital',
      mediaAwal: 'Karya seni/produk lokal unggulan atau cuplikan pergelaran budaya Nusantara'
    },
    umum: {
      lintasDisiplin: 'Literasi Bahasa Indonesia, Teknologi Informasi, dan Ilmu Sosial',
      kemitraan: 'Rekan sejawat antar-mapel, orang tua, dan narasumber komunitas terkait',
      lingkungan: 'Ruang kelas kolaboratif dan lingkungan belajar kontekstual sekolah',
      digital: 'Presentasi interaktif, lembar kerja digital, dan sumber belajar terbuka',
      mediaAwal: 'Pemantik masalah kontekstual yang dekat dengan keseharian peserta didik'
    }
  };
  return { ...(defaults[domain] || defaults.umum), materi };
}

export function buildSumberAjarDraft({ mapel, tpList = [] } = {}) {
  const targets = tpList.filter(Boolean);
  if (!targets.length) {
    return 'Pilih minimal satu TP dari ATP agar rancangan sumber ajar dapat disesuaikan.';
  }

  const subject = String(mapel?.namaMapel || 'mata pelajaran');
  const grade = String(mapel?.kelas || '-');
  const subjectLower = subject.toLowerCase();
  const context = subjectLower.includes('matematika')
    ? 'data, pengukuran, atau situasi hitung yang dijumpai di sekolah dan lingkungan sekitar'
    : /fisika|kimia|biologi|ipa|sains/.test(subjectLower)
      ? 'fenomena alam atau percobaan sederhana yang aman diamati'
      : /sejarah|geografi|ekonomi|sosiologi|antropologi|ips/.test(subjectLower)
        ? 'peristiwa, data, peta, atau kondisi sosial di lingkungan sekitar'
        : subjectLower.includes('bahasa')
          ? 'teks autentik yang sesuai konteks peserta didik'
          : /informatika|koding|kecerdasan/.test(subjectLower)
            ? 'masalah digital sederhana, alur kerja, atau dataset yang aman digunakan'
            : 'situasi nyata yang dekat dengan kehidupan peserta didik';

  return [
    `RANCANGAN SUMBER AJAR — ${subject} Kelas ${grade}`,
    '',
    ...targets.flatMap((tp, index) => {
      const reference = String(tp.sumberReferensi || '').trim();
      const topic = String(tp.lingkupMateri || tp.bab || 'materi pada TP ini').trim();
      return [
        `${index + 1}. ${tp.kodeTp ? `[${tp.kodeTp}] ` : ''}${topic}`,
        `Tujuan: ${String(tp.rumusanTp || 'Tujuan pembelajaran belum dirumuskan').trim()}`,
        `Rujukan ATP: ${reference || 'Belum dicantumkan. Guru perlu memilih dan memeriksa sumber yang sesuai sebelum digunakan.'}`,
        `Bahan eksplorasi: Gunakan ${context}. Minta peserta didik mencatat gagasan penting, bukti/contoh, dan istilah baru yang membantu mencapai tujuan di atas.`,
        `Tantangan: Susun satu pertanyaan atau kasus tentang "${topic}" yang meminta peserta didik menerapkan tujuan tersebut pada konteks nyata. Peserta didik menyajikan jawaban dengan alasan atau bukti dari sumber yang dipelajari.`,
        'Produk belajar: Peta konsep, penjelasan singkat, poster data, demonstrasi, atau bentuk lain yang paling sesuai dengan TP.',
        'Cek pemahaman: Minta peserta didik menunjukkan bagian sumber yang mendukung jawabannya dan menuliskan satu hal yang masih ingin diketahui.',
        ''
      ];
    }),
    'Catatan guru: Periksa kesesuaian isi dan tingkat kesulitan sumber, serta lengkapi identitas bibliografi/tautan sebelum dibagikan.'
  ].join('\n');
}

export function buildModulAjarDraft({
  mapel,
  tpList = [],
  kktpList = [],
  modelPembelajaran = MODEL_PEMBELAJARAN[0],
  praktikPedagogis = PRAKTIK_PEDAGOGIS[0],
  semester = '1',
  startMeetingNum = 1
} = {}) {
  const primaryTp = tpList[0] || {};
  const domain = detectDomain(mapel, primaryTp);
  const dInfo = getDomainDesignDefaults(domain, primaryTp);

  const totalJp = tpList.reduce((acc, t) => acc + Math.max(1, Number(t.alokasiJp) || 2), 0) || 4;
  const jpPerMinggu = Math.max(1, Number(mapel?.jpPerMinggu) || 2);
  const jmlPertemuan = Math.max(1, Math.round(totalJp / jpPerMinggu));
  const pertemuanKe =
    jmlPertemuan === 1
      ? String(startMeetingNum)
      : `${startMeetingNum}–${startMeetingNum + jmlPertemuan - 1}`;

  const dimSet = new Set();
  tpList.forEach((t) => {
    const arr = parseJson(t.dimensiProfilJson, []);
    if (Array.isArray(arr)) arr.forEach((d) => dimSet.add(d));
  });
  const dimensiProfil = dimSet.size ? Array.from(dimSet) : [DIMENSI_PROFIL[2], DIMENSI_PROFIL[4]];

  const topik = tpList.map((t) => t.lingkupMateri).filter(Boolean).join('; ') || 'Topik Inti Pembelajaran';
  const judulRingkas = primaryTp.bab || primaryTp.lingkupMateri || 'Pembelajaran Mendalam';

  const syntaxByDomain = {
    pai_quran: {
      memahami: `1) Peserta didik membaca secara tartil ayat Al-Qur’an/hadis terkait "${topik}" dengan pendampingan tutor sebaya.\n2) Peserta didik mengidentifikasi hukum tajwid, arti mufradat kunci, dan asbabun nuzul/konteks dalil secara berkelompok.\n3) Guru memfasilitasi klarifikasi konsep esensial melalui tanya jawab mendalam.`,
      mengaplikasi: `1) Dalam kelompok (${modelPembelajaran}), peserta didik menganalisis studi kasus kehidupan pelajar yang relevan dengan pesan dalil.\n2) Peserta didik menyusun rancangan aksi nyata / media dakwah kreatif (poster digital, catatan tadabbur, atau simulasi perilaku).\n3) Setiap kelompok mempresentasikan hasil telaah dan saling memberi umpan balik konstruktif.`,
      merefleksi: `1) Peserta didik melakukan muhasabah dan menuliskan jurnal refleksi: perubahan sikap apa yang paling relevan diterapkan pekan ini.\n2) Guru bersama peserta didik merangkum makna mendalam dari pembelajaran dan mengaitkannya dengan ketakwaan sehari-hari.`
    },
    pai_akidah: {
      memahami: `1) Peserta didik mengamati paparan konsep dan dalil naqli/aqli mengenai "${topik}".\n2) Peserta didik mengelompokkan prinsip utama, hikmah, serta contoh perilaku yang sesuai dan yang menyimpang melalui peta konsep.\n3) Diskusi terpimpin untuk memastikan pemahaman konsep yang utuh.`,
      mengaplikasi: `1) Menggunakan sintaks ${modelPembelajaran}, peserta didik mengkaji dilema moral atau kasus media sosial masa kini.\n2) Peserta didik merumuskan solusi islami yang santun, berargumentasi dengan dalil, dan mempresentasikan hasilnya.\n3) Simulasi sikap atau penyusunan komitmen karakter kelas.`,
      merefleksi: `1) Peserta didik mengevaluasi kebiasaan diri terkait materi dan menetapkan target perbaikan akhlak secara sadar.\n2) Peserta didik menyampaikan kesan pembelajaran paling bermakna.`
    },
    pai_fikih: {
      memahami: `1) Peserta didik menelaah dasar hukum, rukun, syarat, dan hikmah terkait "${topik}".\n2) Peserta didik memetakan alur ketentuan hukum Islam ke dalam bagan terstruktur dan menguji pemahaman lewat kuis diagnostik singkat.`,
      mengaplikasi: `1) Peserta didik melaksanakan simulasi praktik/perhitungan atau bedah kasus fikih kontemporer secara kolaboratif (${modelPembelajaran}).\n2) Kelompok menyajikan langkah penyelesaian kasus sesuai prinsip keadilan dan kemaslahatan syariat (maqasid al-syari'ah).`,
      merefleksi: `1) Peserta didik merefleksikan manfaat hukum Islam dalam mewujudkan ketertiban dan keadilan sosial.\n2) Umpan balik guru atas ketepatan prosedur simulasi atau perhitungan.`
    },
    pai_spi: {
      memahami: `1) Peserta didik menelusuri fakta historis, kronologi, dan peran tokoh dalam "${topik}" dari sumber bacaan dan peta sejarah.\n2) Peserta didik mencatat faktor pendorong kemajuan serta strategi dakwah yang santun.`,
      mengaplikasi: `1) Peserta didik mengolah temuan sejarah menjadi lini masa visual, infografis, atau kajian ibrah bagi generasi muda (${modelPembelajaran}).\n2) Kegiatan gallery walk/presentasi silang antarkelompok untuk memperkaya wawasan.`,
      merefleksi: `1) Peserta didik merumuskan keteladanan (ibrah) tokoh sejarah Islam yang dapat dipraktikkan di lingkungan sekolah dan masyarakat.`
    },
    pp: {
      memahami: `1) Peserta didik mengkaji naskah sumber (Pancasila, UUD NRI Tahun 1945, atau peraturan terkait) mengenai "${topik}".\n2) Peserta didik mengidentifikasi konsep kunci, prinsip konstitusional, dan hubungan sebab-akibat dalam diskusi terbimbing.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik menganalisis studi kasus aktual kewarganegaraan/kebinekaan di tingkat sekolah maupun nasional.\n2) Peserta didik merumuskan gagasan solutif berkeadilan atau menyelenggarakan simulasi musyawarah/proyek gotong royong.\n3) Presentasi dan tanya jawab argumentatif antarkelompok.`,
      merefleksi: `1) Peserta didik merefleksikan peran dan tanggung jawabnya sebagai warga negara muda dalam menjaga nilai Pancasila dan keutuhan NKRI.\n2) Evaluasi proses kolaborasi dan ketercapaian tujuan belajar.`
    },
    agama_umum: {
      memahami: `1) Peserta didik mendalami ajaran kitab suci dan prinsip etis mengenai "${topik}".\n2) Diskusi kelompok memetakan makna iman, tanggung jawab moral, dan relasi sosial.`,
      mengaplikasi: `1) Menggunakan ${modelPembelajaran}, peserta didik menelaah persoalan etis remaja dan kemasyarakatan masa kini.\n2) Kelompok merumuskan aksi nyata pelayanan kasih, kerukunan lintas iman, atau kepedulian ekologis.`,
      merefleksi: `1) Peserta didik menuliskan refleksi pertumbuhan iman dan komitmen perilaku toleran dalam hidup sehari-hari.`
    },
    bahasa: {
      memahami: `1) Peserta didik menyimak/membaca teks multimodal terkait "${topik}" untuk menelaah struktur, gagasan utama, dan kaidah kebahasaan.\n2) Kelompok memverifikasi akurasi fakta dan makna tersirat teks.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik menyusun/mengalihwahanakan teks atau merancang argumen lisan dan presentasi multimodal.\n2) Saling menyunting sejawat dan menampilkan hasil karya di depan kelas.`,
      merefleksi: `1) Peserta didik merefleksikan efektivitas pilihan diksi, kesantunan berbahasa, dan strategi pemahaman teks.`
    },
    matematika: {
      memahami: `1) Peserta didik mengeksplorasi konsep, definisi, dan sifat utama terkait "${topik}" melalui contoh visual atau grafik.\n2) Guru memfasilitasi pemaknaan keterkaitan antarvariabel agar tidak sekadar menghafal rumus.`,
      mengaplikasi: `1) Dalam kelompok (${modelPembelajaran}), peserta didik memodelkan permasalahan kontekstual secara matematis dan menyelesaikannya secara bertahap.\n2) Presentasi pembuktian strategi penyelesaian di papan/layar untuk dibandingkan efisiensinya.`,
      merefleksi: `1) Peserta didik meninjau kembali ketepatan asumsi model, kesalahan umum hitungan, dan manfaat konsep pada bidang lain.`
    },
    sains: {
      memahami: `1) Peserta didik mengamati fenomena dan mempelajari konsep, prinsip, serta teori dasar mengenai "${topik}".\n2) Peserta didik merumuskan pertanyaan inkuiri dan hipotesis awal sebelum penyelidikan.`,
      mengaplikasi: `1) Menggunakan ${modelPembelajaran}, peserta didik merencanakan eksperimen/pengamatan ilmiah, mengumpulkan data kuantitatif maupun kualitatif, dan menganalisis hasilnya.\n2) Setiap kelompok menyusun laporan ilmiah dan mempresentasikan kesimpulannya.`,
      merefleksi: `1) Peserta didik mengevaluasi potensi galat percobaan dan mengaitkan temuan sains dengan keberlanjutan lingkungan serta teknologi.`
    },
    ips: {
      memahami: `1) Peserta didik mengkaji konsep teori, data statistik/spasial, atau sumber sejarah terkait "${topik}".\n2) Kelompok mengidentifikasi faktor pendorong, hubungan kausalitas, dan dampak bagi masyarakat.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik menganalisis studi kasus fenomena sosial, ekonomi, wilayah, atau historis aktual.\n2) Kelompok menyajikan proyek mini riset, peta/analisis data, atau rekomendasi solusi yang adil dan berkelanjutan.`,
      merefleksi: `1) Peserta didik merefleksikan posisi dan peran kritisnya sebagai warga masyarakat yang empatik dan melek data.`
    },
    informatika: {
      memahami: `1) Peserta didik memahami prinsip berpikir komputasional, konsep sistem/data, atau etika digital terkait "${topik}".\n2) Guru mendemonstrasikan alur logika atau cara kerja model secara terstruktur.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik mengimplementasikan algoritma, mengolah dataset, atau membangun purwarupa program/AI sederhana.\n2) Uji coba solusi, debugging berpasangan, serta pemeriksaan bias dan keamanan data.`,
      merefleksi: `1) Peserta didik mengevaluasi efisiensi solusi algoritmik serta dampak sosial-etis teknologi bagi pengguna.`
    },
    pjok: {
      memahami: `1) Peserta didik melakukan pemanasan terarah serta mengamati prinsip gerak, aturan, dan keselamatan terkait "${topik}".\n2) Siswa menganalisis tahapan teknik gerak yang benar sebelum mempraktikkan.`,
      mengaplikasi: `1) Dalam aktivitas ${modelPembelajaran}, peserta didik mempraktikkan variasi keterampilan gerak, taktik tim, atau program kebugaran terukur secara aman dan sportif.\n2) Umpan balik antar-teman terkait koordinasi gerak dan strategi permainan.`,
      merefleksi: `1) Pendinginan bersama diikuti refleksi peningkatan kebugaran, kendala teknik, dan nilai sportivitas (fair play).`
    },
    seni_pkwu: {
      memahami: `1) Peserta didik mengamati dan mengapresiasi unsur estetika, teknik, serta potensi bahan/kearifan lokal terkait "${topik}".\n2) Diskusi kelompok merumuskan inspirasi konsep karya atau peluang usaha.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik merancang sketsa/desain produk atau konsep pertunjukan lalu memproduksi karya dengan memperhatikan K3 dan mutu.\n2) Kurasi bersama dan pameran/presentasi hasil karya di kelas.`,
      merefleksi: `1) Peserta didik mengulas proses berkarya, masukan audiens/pasar, dan gagasan pengembangan inovasi berikutnya.`
    },
    umum: {
      memahami: `1) Peserta didik mengeksplorasi konsep inti mengenai "${topik}" dari sumber belajar yang disiapkan guru.\n2) Peserta didik merumuskan pertanyaan pemantik dan mengonstruksi pemahaman awal melalui diskusi terstruktur.`,
      mengaplikasi: `1) Melalui ${modelPembelajaran}, peserta didik menerapkan pemahaman untuk memecahkan masalah kontekstual atau menghasilkan karya bermakna.\n2) Presentasi hasil dan diskusi umpan balik sejawat.`,
      merefleksi: `1) Peserta didik merefleksikan strategi belajar, tantangan yang dihadapi, dan penerapan konsep pada situasi nyata.`
    }
  };

  const syn = syntaxByDomain[domain] || syntaxByDomain.umum;
  const kktpIds = kktpList.map((k) => k.id);

  return {
    mapelId: mapel?.id || '',
    semester: String(semester),
    tpIdsJson: toJson(tpList.map((t) => t.id)),
    kktpIdsJson: toJson(kktpIds),
    judulModul: `RPM Pembelajaran Mendalam: ${judulRingkas}`,
    pertemuanKe,
    alokasiJp: totalJp,
    identifikasiJson: toJson({
      kesiapanPesertaDidik: `Peserta didik kelas ${mapel?.kelas || 'X'} telah memiliki pengalaman awal dalam kehidupan sehari-hari terkait ${primaryTp.elemen || 'topik'}, dengan ragam gaya belajar visual, auditori, dan kinestetik.`,
      karakteristikMateri: `Materi "${topik}" bersifat konseptual sekaligus aplikatif, menuntut penalaran kritis serta internalisasi sikap dalam konteks nyata.`,
      dimensiProfil
    }),
    desainJson: toJson({
      lintasDisiplin: dInfo.lintasDisiplin,
      topikPembelajaran: topik,
      praktikPedagogis,
      modelPembelajaran,
      kemitraan: dInfo.kemitraan,
      lingkunganBelajar: dInfo.lingkungan,
      pemanfaatanDigital: dInfo.digital,
      sumberAjar: buildSumberAjarDraft({ mapel, tpList })
    }),
    pengalamanBelajarJson: toJson({
      prinsipPembelajaran: [...PRINSIP_PM],
      kegiatanAwal: `1) Guru membuka pembelajaran dengan salam, doa, cek kehadiran, dan menciptakan suasana positif (menggembirakan).\n2) Apersepsi bermakna menggunakan ${dInfo.mediaAwal} untuk menggugah kesadaran belajar.\n3) Penyampaian tujuan pembelajaran, manfaat nyata materi, dan asesmen awal singkat.`,
      memahami: syn.memahami,
      mengaplikasi: syn.mengaplikasi,
      merefleksi: syn.merefleksi,
      kegiatanPenutup: `1) Guru bersama peserta didik menyimpulkan poin-poin inti pembelajaran.\n2) Guru memberikan apresiasi, tindak lanjut pengayaan/remedial, serta informasi materi pertemuan berikutnya.\n3) Pembelajaran ditutup dengan doa dan salam.`
    }),
    asesmenJson: toJson({
      awal: `Tanya jawab pemantik / kuis diagnostik singkat (3–5 pertanyaan) untuk memetakan kesiapan awal peserta didik terkait ${topik}.`,
      proses: `Observasi keaktifan diskusi, penilaian lembar kerja (LKPD), dan rubrik unjuk kerja/presentasi selama tahap Memahami dan Mengaplikasi.`,
      akhir: `Asesmen sumatif berupa soal pilihan ganda/uraian berbasis HOTS dan penilaian produk/refleksi sesuai KKTP.`
    }),
    diferensiasiJson: toJson({
      remedial: `Pendampingan terbimbing dalam kelompok kecil menggunakan ringkasan materi bertahap, contoh konkret tambahan, serta latihan terstruktur pada indikator yang belum tuntas.`,
      pengayaan: `Penugasan analisis studi kasus lanjutan yang lebih kompleks atau proyek kolaboratif kontekstual dan kesempatan menjadi tutor sebaya.`
    }),
    refleksiGuru: `1. Bagian pembelajaran mana yang paling efektif menumbuhkan kesadaran dan antusiasme peserta didik?\n2. Kendala apa yang muncul saat tahap Mengaplikasi dan bagaimana perbaikannya pada pertemuan berikutnya?\n3. Apakah seluruh peserta didik telah mencapai kriteria ketercapaian minimal?`,
    statusDokumen: 'Siap Cetak'
  };
}

export function buildLkpdDraft({ mapel, modul = null, tp = null } = {}) {
  const domain = detectDomain(mapel, tp);
  const topik = tp?.lingkupMateri || 'topik inti pembelajaran';
  const elemen = tp?.elemen || 'Elemen Pembelajaran';
  const kode = tp?.kodeTp || '';
  const menit = Math.max(30, (Number(mapel?.menitPerJp) || 45) * 2);

  const stimuli = {
    pai_quran: `Perhatikan fenomena di kalangan pelajar masa kini: di tengah derasnya arus informasi media sosial dan persaingan prestasi, sebagian pelajar terjebak sikap apatis, menunda pekerjaan, atau pergaulan yang melampaui batas. Padahal dalam ajaran Islam (${topik}), Al-Qur'an dan Hadis memberikan pedoman tegas agar generasi muda muslim berlomba dalam kebaikan, bekerja secara profesional, dan menjaga kehormatan diri.`,
    pai_akidah: `Di lingkungan sekolah maupun ruang digital, sering dijumpai perilaku pamer (flexing), komentar menyakiti di media sosial, atau sikap kurang amanah saat bekerja dalam tim. Melalui kajian ${topik}, peserta didik diajak menelaah akar persoalan tersebut dan membangun solusi berbasis penguatan iman serta akhlak mulia.`,
    pai_fikih: `Pak Ahmad adalah seorang pelaku usaha mikro sekaligus kepala keluarga yang ingin memastikan seluruh transaksi usahanya, pengelolaan harta keluarga, dan tanggung jawab sosialnya berjalan sesuai syariat Islam. Telaahlah ketentuan fikih mengenai ${topik} untuk membantu memberikan pertimbangan hukum Islam yang adil dan maslahat.`,
    pai_spi: `Masuk dan berkembangnya Islam di Indonesia berlangsung secara damai melalui jalur perdagangan, perkawinan, pendidikan, dan akulturasi budaya yang arif. Cermati jejak sejarah pada topik ${topik} untuk menemukan strategi dakwah dan nilai keteladanan yang relevan bagi generasi masa kini.`,
    pp: `Sebuah komunitas sekolah menghadapi persoalan menurunnya kedisiplinan tata tertib, munculnya perselisihan akibat perbedaan latar belakang, serta maraknya berita bohong di grup media sosial siswa. Berdasarkan nilai ${elemen} pada topik ${topik}, analisislah persoalan tersebut dan rancang solusi berlandaskan Pancasila dan UUD NRI Tahun 1945.`,
    agama_umum: `Dalam kehidupan pelajar modern, muncul beragam tantangan etika pergaulan dan toleransi di tengah kemajuan teknologi. Berdasarkan ajaran pada elemen ${elemen} tentang ${topik}, telaahlah bagaimana nilai keimanan menjadi pedoman membangun kerukunan dan kepedulian sosial.`,
    bahasa: `Cermati wacana multimodal (artikel, berita, atau kutipan karya sastra) mengenai ${topik}. Evaluasilah ketepatan informasi, struktur, dan sudut pandang teks tersebut sebagai dasar menyusun tanggapan atau karya tulis Anda sendiri.`,
    matematika: `Sebuah permasalahan nyata di lingkungan sekolah/usaha berkaitan dengan pola data, optimasi, atau pengukuran yang membutuhkan pemodelan ${topik}. Identifikasilah informasi yang diketahui, rumuskan model matematisnya, dan hitung solusinya dengan cermat.`,
    sains: `Di lingkungan sekitar ditemukan fenomena alam dan isu keberlanjutan yang berkaitan erat dengan ${topik}. Gunakan pendekatan metode ilmiah untuk menganalisis penyebabnya berdasarkan konsep ${elemen}, lalu rancang penyelidikan atau solusi berbasis bukti.`,
    ips: `Perhatikan dinamika perubahan sosial, ekonomi, ruang wilayah, atau peristiwa sejarah terkait ${topik} yang terekam pada data masyarakat. Analisislah hubungan sebab-akibatnya menggunakan perspektif ${elemen} dan rumuskan rekomendasi yang berkeadilan.`,
    informatika: `Sebuah unit kegiatan sekolah menghadapi kendala pengolahan data dan layanan informasi yang masih manual serta rentan kesalahan. Terapkan prinsip berpikir komputasional dan literasi/etika digital terkait ${topik} untuk merancang solusi algoritmik yang efisien dan aman.`,
    pjok: `Selama menjalani aktivitas akademik padat, banyak pelajar kurang bergerak sehingga kebugaran dan ketahanan fisiknya menurun. Analisislah penerapan keterampilan dan gaya hidup sehat pada materi ${topik} untuk merancang program latihan yang aman dan menyenangkan.`,
    seni_pkwu: `Potensi budaya dan sumber daya lokal di sekitar sekolah sangat kaya, namun belum banyak diolah menjadi karya bernilai estetis atau ekonomi. Melalui kajian ${topik} (${elemen}), eksplorasilah ide dan rancanglah karya/produk kreatif yang berkelanjutan.`,
    umum: `Cermati situasi kontekstual terkait ${topik} di lingkungan sekitar Anda. Gunakan pengetahuan dan keterampilan berpikir kritis untuk memahami konsep, menerapkan pemecahan masalah, dan merefleksikan maknanya.`
  };

  const isNormativeDomain =
    domain.startsWith('pai_') || domain === 'agama_umum' || domain === 'pp';
  const rujukanTerm = isNormativeDomain
    ? 'dalil/dasar hukum'
    : domain === 'matematika' || domain === 'sains' || domain === 'informatika'
      ? 'rumus/prinsip ilmiah/konsep algoritma'
      : 'teori/konsep rujukan';
  const rubrikRujukanTerm = isNormativeDomain
    ? 'rujukan/dalil/pasal'
    : 'landasan teori, data, atau rumus/konsep pendukung';

  const aktivitas = [
    {
      nomor: 1,
      tahap: 'Memahami',
      instruksi: `Baca kembali stimulus di atas bersama sumber belajar utama. Identifikasi 3 (tiga) konsep kunci, ${rujukanTerm}, atau prinsip penting terkait ${topik}!`,
      formatJawaban: 'Uraian Tertulis',
      skorMaks: 25
    },
    {
      nomor: 2,
      tahap: 'Mengaplikasi',
      instruksi: `Analisislah akar masalah pada stimulus di atas dengan mengaitkannya pada materi ${topik}. Tuliskan faktor penyebab, dampak, dan landasan konsep yang relevan dalam tabel analisis!`,
      formatJawaban: 'Tabel Analisis',
      skorMaks: 30
    },
    {
      nomor: 3,
      tahap: 'Mengaplikasi',
      instruksi: `Rancanglah 1 (satu) gagasan solusi nyata atau langkah aksi yang dapat dipraktikkan oleh pelajar di sekolah/masyarakat sesuai tujuan pembelajaran ${kode || ''}!`,
      formatJawaban: 'Produk / Karya',
      skorMaks: 30
    },
    {
      nomor: 4,
      tahap: 'Merefleksi',
      instruksi: `Tuliskan refleksi pribadi kelompok Anda: pembelajaran bermakna apa yang diperoleh dari aktivitas ini dan komitmen tindak lanjut apa yang akan dilakukan?`,
      formatJawaban: 'Uraian Tertulis',
      skorMaks: 15
    }
  ];

  const rubrik = [
    { aspek: 'Ketepatan konsep & dasar rujukan (Memahami)', skorMaks: 25, kriteria: `Konsep inti dan ${rubrikRujukanTerm} dituliskan lengkap serta akurat.` },
    { aspek: 'Kedalaman analisis kasus (Mengaplikasi)', skorMaks: 30, kriteria: 'Mampu menghubungkan sebab, dampak, dan konsep secara logis serta kritis.' },
    { aspek: 'Kreativitas & kelayakan solusi (Mengaplikasi)', skorMaks: 30, kriteria: 'Rancangan solusi aplikatif, orisinal, dan sesuai tujuan pembelajaran.' },
    { aspek: 'Kejujuran & kedalaman refleksi (Merefleksi)', skorMaks: 15, kriteria: 'Refleksi konkret menunjukkan kesadaran diri dan rencana tindak lanjut.' }
  ];

  return {
    mapelId: mapel?.id || '',
    modulId: modul?.id || '',
    tpId: tp?.id || '',
    judulLkpd: `LKPD ${kode ? `${kode}: ` : ''}${tp?.lingkupMateri || modul?.judulModul || 'Lembar Kerja Siswa'}`,
    tipeKerja: 'Kelompok',
    alokasiMenit: menit,
    petunjukJson: toJson([
      'Berdoalah sebelum memulai aktivitas belajar dengan penuh kesadaran.',
      'Bentuk kelompok beranggotakan 3–4 orang dan bagilah peran secara adil (ketua, pencatat, penyaji).',
      'Bacalah stimulus permasalahan dengan cermat sebelum menjawab setiap tahapan Memahami, Mengaplikasi, dan Merefleksi.',
      'Gunakan buku paket, sumber digital terpercaya, dan hasil diskusi kelompok secara jujur.'
    ]),
    stimulus: stimuli[domain] || stimuli.umum,
    aktivitasJson: toJson(aktivitas),
    rubrikPenilaianJson: toJson(rubrik)
  };
}

export function normalizeSkorSoal(soalList = [], target = 100) {
  if (!soalList.length) return [];
  const t = Math.max(soalList.length, Math.round(Number(target) || 100));

  // Bobot bawaan: Uraian 2x, Menjodohkan/PG Kompleks 1.5x, PG/Benar-Salah 1x
  const weights = soalList.map((s) => {
    const cur = Number(s.skorMaks);
    if (Number.isFinite(cur) && cur > 0) return cur;
    if (s.bentukSoal === 'Uraian') return 15;
    if (s.bentukSoal === 'Menjodohkan' || s.bentukSoal === 'PG Kompleks') return 10;
    return 5;
  });

  const sumW = weights.reduce((a, b) => a + b, 0) || soalList.length;
  const allocated = weights.map((w) => Math.max(1, Math.round((w / sumW) * t)));

  let diff = t - allocated.reduce((a, b) => a + b, 0);
  let cursor = allocated.length - 1;
  let guard = 0;
  while (diff !== 0 && guard < 1000) {
    if (diff > 0) {
      allocated[cursor] += 1;
      diff -= 1;
    } else if (allocated[cursor] > 1) {
      allocated[cursor] -= 1;
      diff += 1;
    }
    cursor = (cursor - 1 + allocated.length) % allocated.length;
    guard += 1;
  }

  return soalList.map((s, idx) => ({ ...s, skorMaks: allocated[idx] }));
}

function getDistractorsByDomain(domain, materi) {
  const specific = {
    matematika: [
      `Menerapkan rumus secara langsung tanpa memeriksa syarat domain dan hubungan variabel pada ${materi}`,
      'Mengabaikan satuan ukuran dan pembuktian langkah aljabar saat menarik kesimpulan akhir',
      'Menggunakan aproksimasi acak tanpa memodelkan persamaan atau representasi grafiknya terlebih dahulu',
      'Menyamaratakan sifat khusus pada satu kasus contoh menjadi teorema umum tanpa verifikasi'
    ],
    sains: [
      `Menarik simpulan eksperimen tentang ${materi} tanpa mengendalikan variabel bebas dan variabel kontrol`,
      'Mengabaikan anomali data pengukuran empiris agar hasil tampak sesuai dugaan awal',
      'Menggunakan asumsi kualitatif semata tanpa mengaitkan hukum atau konsep ilmiah yang mendasarinya',
      'Melewatkan tahap verifikasi ulang dan analisis galat pada hasil pengamatan laboratorium'
    ],
    informatika: [
      `Menulis kode solusi ${materi} secara langsung tanpa dekomposisi masalah dan pengujian kasus batas (edge cases)`,
      'Mengabaikan kompleksitas algoritma, validasi input, serta keamanan dan privasi data pengguna',
      'Mengandalkan keluaran otomatis sistem tanpa memeriksa potensi bias data maupun logika percabangan',
      'Menyimpan dan memproses data secara tidak terstruktur sehingga sulit diaudit dan dipelihara'
    ],
    ips: [
      `Menilai fenomena ${materi} hanya dari satu sudut pandang tanpa memverifikasi sumber primer maupun data statistik`,
      'Mengabaikan konteks ruang, waktu, serta interaksi sosial-ekonomi yang melatarbelakangi peristiwa',
      'Menarik generalisasi sepihak tanpa membandingkan bukti empiris dan dampaknya bagi masyarakat',
      'Mengusulkan kebijakan jangka pendek tanpa mempertimbangkan keberlanjutan sosial dan keadilan'
    ],
    bahasa: [
      `Menafsirkan isi teks tentang ${materi} secara harfiah tanpa menelaah konteks, kohesi, dan tujuan komunikatif penulis`,
      'Menyusun tanggapan tanpa didukung bukti kutipan, struktur argumen, maupun kaidah kebahasaan baku',
      'Mengabaikan keabsahan sumber informasi serta mencampuradukkan fakta dengan opini subjektif',
      'Menyampaikan simpulan secara tidak runtut tanpa memperhatikan sasaran pembaca atau pendengar'
    ],
    pjok: [
      `Melakukan gerakan inti ${materi} dengan intensitas maksimal tanpa pemanasan bertahap dan kontrol postur tubuh`,
      'Mengabaikan prinsip biomekanika gerak, keselamatan latihan, serta kerja sama taktis dalam tim',
      'Memaksakan beban latihan seragam tanpa menyesuaikan kondisi kebugaran dan evaluasi denyut nadi',
      'Berfokus pada hasil skor semata dengan mengesampingkan sportivitas (fair play) dan pemulihan fisik'
    ],
    seni_pkwu: [
      `Meniru produk/karya ${materi} yang sudah ada tanpa eksplorasi konsep estetika, ergonomi, maupun potensi lokal`,
      'Melewatkan tahap perencanaan desain, perhitungan kelayakan/HPP, serta standar keselamatan kerja (K3)',
      'Mengutamakan tampilan luar semata tanpa menguji kualitas fungsi, ketahanan medium, dan nilai keberlanjutan',
      'Menyajikan karya tanpa melakukan evaluasi kritis maupun mempertimbangkan umpan balik apresiasi audiens'
    ]
  };
  return (
    specific[domain] || [
      `Menyikapi persoalan ${materi} secara reaktif tanpa memeriksa rujukan utama dan akar penyebabnya`,
      'Mengambil kesimpulan terburu-buru berdasarkan opini sepihak tanpa verifikasi bukti yang objektif',
      'Mengabaikan prinsip etika, ketertiban prosedur, dan kemaslahatan bersama demi kepentingan sesaat',
      'Menghindari kolaborasi konstruktif serta menolak mengevaluasi dampak keputusan bagi lingkungan sekitar'
    ]
  );
}

function createTemplateSoalByBentuk({ bentuk, idx, tp, domain, targetLevel }) {
  const materi = tp?.lingkupMateri || 'materi pembelajaran';
  const elemen = tp?.elemen || 'Elemen Kurikulum';
  const tpBloom = klasifikasiBloomTp(tp);
  const levelKognitif = ['L1', 'L2', 'L3'].includes(targetLevel)
    ? targetLevel
    : tpBloom.expectedSoalLevel;
  const isHots = levelKognitif === 'L3';
  const kko = tp?.kataKerjaOperasional || (isHots ? 'menganalisis' : levelKognitif === 'L2' ? 'menerapkan' : 'menjelaskan');

  const domainTagMap = {
    pp: 'berdasarkan nilai Pancasila dan UUD NRI Tahun 1945',
    pai_quran: 'berdasarkan dalil Al-Qur’an, hadis, dan prinsip Islam rahmatan lil ‘alamin',
    pai_akidah: 'berdasarkan dalil Al-Qur’an, hadis, dan prinsip Islam rahmatan lil ‘alamin',
    pai_fikih: 'berdasarkan dalil Al-Qur’an, hadis, dan prinsip Islam rahmatan lil ‘alamin',
    pai_spi: 'berdasarkan dalil Al-Qur’an, hadis, dan prinsip Islam rahmatan lil ‘alamin',
    agama_umum: 'berdasarkan nilai keimanan, kasih, dan etika kemanusiaan',
    bahasa: 'berdasarkan kaidah kebahasaan, struktur teks, dan literasi kritis',
    matematika: 'melalui pemodelan matematis dan pembuktian yang logis',
    sains: 'melalui metode ilmiah, analisis data empiris, dan konsep sains',
    ips: 'melalui analisis fakta historis, data sosial-ekonomi, dan kajian wilayah',
    informatika: 'menggunakan berpikir komputasional, algoritma, dan etika digital',
    pjok: 'sesuai prinsip gerak aman, kebugaran, dan sportivitas',
    seni_pkwu: 'sesuai prinsip estetika, desain, dan kelayakan berkarya'
  };
  const domainTag = domainTagMap[domain] || 'secara sistematis dan tepat';

  const indikatorSoal = `Disajikan ${isHots ? 'wacana kasus kontekstual' : levelKognitif === 'L2' ? 'situasi penerapan' : 'pernyataan konsep'} tentang ${materi}, peserta didik dapat ${kko} pemecahan masalah atau konsep utama ${domainTag}.`;

  const stimulus = isHots
    ? `Perhatikan kasus berikut: Dalam konteks pembelajaran dan kehidupan nyata pada topik ${materi}, ditemukan permasalahan yang menuntut peserta didik menelaah konsep ${elemen}, memeriksa keabsahan data/informasi secara objektif, serta mengevaluasi alternatif solusi terbaik.`
    : '';

  const opsiBenarByDomain = {
    pai_quran: 'Mengidentifikasi akar persoalan secara objektif, mengedepankan tabayun/musyawarah, dan merumuskan solusi berkeadilan',
    pai_akidah: 'Mengidentifikasi akar persoalan secara objektif, mengedepankan tabayun/musyawarah, dan merumuskan solusi berkeadilan',
    pai_fikih: 'Mengidentifikasi akar persoalan secara objektif, mengedepankan tabayun/musyawarah, dan merumuskan solusi berkeadilan',
    pai_spi: 'Mengidentifikasi akar persoalan secara objektif, mengedepankan tabayun/musyawarah, dan merumuskan solusi berkeadilan',
    pp: 'Mengidentifikasi akar persoalan secara objektif, mengedepankan musyawarah mufakat berlandaskan Pancasila dan konstitusi',
    matematika: 'Mengidentifikasi variabel yang diketahui, menyusun model matematis yang tepat, dan menguji kewajaran hasilnya',
    sains: 'Merumuskan hipotesis, menguji data empiris secara terkontrol, dan menyimpulkan berdasarkan bukti ilmiah',
    informatika: 'Melakukan dekomposisi masalah, menyusun algoritma terstruktur, serta memvalidasi keamanan dan keandalan data',
    ips: 'Mengumpulkan data historis/sosial-ekonomi dari sumber tepercaya, menganalisis sebab-akibat, dan menawarkan solusi berkeadilan',
    bahasa: 'Menelaah kelengkapan bukti dalam teks secara kritis serta menyampaikan tanggapan secara runtut dan santun',
    pjok: 'Menganalisis teknik gerak yang tepat, menjaga keselamatan dan sportivitas tim, serta mempraktikkannya konsisten',
    seni_pkwu: 'Mengeksplorasi potensi bahan/medium secara cermat, menyusun rancangan terukur, dan mengevaluasi kualitas hasilnya'
  };
  const correctText =
    opsiBenarByDomain[domain] ||
    'Mengidentifikasi akar persoalan secara objektif, menganalisis bukti yang relevan, dan merumuskan solusi paling tepat';
  const distractors = getDistractorsByDomain(domain, materi);

  if (bentuk === 'PG') {
    const pertanyaan = isHots
      ? `Berdasarkan analisis kasus di atas terkait ${materi}, evaluasi langkah penyelesaian yang paling tepat ${domainTag} adalah ....`
      : levelKognitif === 'L2'
        ? `Penerapan konsep ${materi} pada elemen ${elemen} yang paling tepat dalam situasi pembelajaran adalah ....`
        : `Pernyataan yang paling tepat menggambarkan konsep utama ${materi} pada elemen ${elemen} adalah ....`;

    // Variasikan posisi kunci jawaban (A..E) secara deterministik agar tidak selalu 'A'
    const codeSeed = String(tp?.kodeTp || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const keyPos = (idx * 2 + codeSeed) % 5;
    const letters = ['A', 'B', 'C', 'D', 'E'];
    const keyLetter = letters[keyPos];
    const choices = [...distractors];
    choices.splice(keyPos, 0, correctText);

    return {
      levelKognitif,
      isHots,
      indikatorSoal,
      stimulus,
      pertanyaan,
      opsiJson: toJson(choices),
      kunciJawaban: keyLetter,
      pembahasan: `Opsi ${keyLetter} menerapkan prinsip ${materi} pada elemen ${elemen} secara akurat melalui analisis objektif dan langkah terukur.`,
      pedomanPenskoran: `Skor penuh bila menjawab ${keyLetter}; skor 0 bila menjawab selain ${keyLetter}.`,
      skorMaks: 5
    };
  }

  if (bentuk === 'PG Kompleks') {
    const true1 = `Menerapkan prinsip ${materi} secara konsisten, terukur, dan bertanggung jawab pada konteks nyata`;
    const true2 = `Melakukan verifikasi bukti/data dan ketepatan konsep ${elemen} secara teliti sebelum menarik simpulan`;
    const false1 = distractors[0];
    const false2 = distractors[1];
    const pattern = idx % 3;
    const options =
      pattern === 0
        ? [true1, false1, true2, false2]
        : pattern === 1
          ? [false1, true1, false2, true2]
          : [true1, false1, false2, true2];
    const kunci = pattern === 0 ? 'A, C' : pattern === 1 ? 'B, D' : 'A, D';

    return {
      levelKognitif,
      isHots,
      indikatorSoal,
      stimulus,
      pertanyaan: `Pilihlah DUA pernyataan yang tepat mengenai analisis dan penerapan ${materi}!`,
      opsiJson: toJson(options),
      kunciJawaban: kunci,
      pembahasan: `Pernyataan ${kunci} selaras dengan tujuan pembelajaran ${tp?.kodeTp || ''} pada elemen ${elemen}.`,
      pedomanPenskoran: `Skor penuh jika semua kunci (${kunci}) dipilih tepat tanpa memilih pengecoh.`,
      skorMaks: 10
    };
  }

  if (bentuk === 'Benar-Salah') {
    return {
      levelKognitif,
      isHots,
      indikatorSoal,
      stimulus,
      pertanyaan: `Evaluasilah kebenaran (Benar/Salah) dari pernyataan-pernyataan terkait ${materi} berikut:`,
      opsiJson: toJson([
        { pernyataan: `Penguasaan konsep ${materi} menjadi landasan pengambilan keputusan yang objektif dan terukur.`, kunci: 'Benar' },
        { pernyataan: `${distractors[0]}.`, kunci: 'Salah' },
        { pernyataan: `Verifikasi bukti serta penalaran sistematis memperkuat ketepatan penerapan ${materi}.`, kunci: 'Benar' }
      ]),
      kunciJawaban: '1:Benar, 2:Salah, 3:Benar',
      pembahasan: `Pernyataan 1 dan 3 benar; pernyataan 2 salah karena bertentangan dengan prinsip ${elemen}.`,
      pedomanPenskoran: 'Skor dibagi proporsional untuk 3 pernyataan yang dijawab benar.',
      skorMaks: 5
    };
  }

  if (bentuk === 'Menjodohkan') {
    return {
      levelKognitif,
      isHots,
      indikatorSoal,
      stimulus,
      pertanyaan: `Pasangkan aspek pada kolom kiri (Premis) dengan analisis penerapan yang tepat pada kolom kanan terkait ${materi}!`,
      opsiJson: toJson([
        { kiri: `Landasan Konsep ${elemen}`, kanan: `Prinsip utama yang dikaji secara sistematis pada ${materi}` },
        { kiri: 'Strategi Penerapan', kanan: correctText },
        { kiri: 'Evaluasi Hasil', kanan: 'Verifikasi ketepatan solusi berdasarkan bukti, kriteria, dan dampak nyata' }
      ]),
      kunciJawaban: '1-C, 2-A, 3-B',
      pembahasan: `Ketiga pasangan menghubungkan konsep inti ${materi}, strategi penerapan, dan evaluasi hasilnya.`,
      pedomanPenskoran: 'Skor proporsional per pasangan yang dijodohkan dengan benar.',
      skorMaks: 10
    };
  }

  return {
    levelKognitif: 'L3',
    isHots: true,
    indikatorSoal,
    stimulus: stimulus || `Cermati tantangan nyata terkait ${materi} yang membutuhkan analisis konsep ${elemen} secara mendalam.`,
    pertanyaan: `Analisislah permasalahan utama terkait ${materi} ${domainTag}, lalu rumuskan 2 (dua) langkah solusi konkret beserta alasannya!`,
    opsiJson: toJson([]),
    kunciJawaban: `1) Analisis konsep: ${materi} pada elemen ${elemen} digunakan untuk memetakan akar persoalan secara objektif dan sistematis.\n2) Dua langkah solusi konkret: (a) memverifikasi data/aturan konsep sebelum mengambil keputusan, (b) menerapkan rancangan solusi terukur serta mengevaluasi dampaknya.`,
    pembahasan: `Penilaian menekankan ketepatan konsep ${elemen}, ketajaman argumentasi kausalitas, dan kelayakan dua solusi nyata.`,
    pedomanPenskoran: 'Ketepatan konsep (40%), ketajaman analisis/alasan (30%), 2 contoh langkah konkret aplikatif (30%).',
    skorMaks: 15
  };
}

export function buildSoalBatch({
  mapel,
  asesmenId,
  tpList = [],
  bentukCounts = { PG: 5, 'PG Kompleks': 2, 'Benar-Salah': 1, Menjodohkan: 1, Uraian: 2 },
  targetSkor = 100,
  startNomor = 1,
  proporsiHots = null
} = {}) {
  const queue = [];
  for (const [bentuk, count] of Object.entries(bentukCounts)) {
    const n = Math.max(0, Math.round(Number(count) || 0));
    for (let i = 0; i < n; i++) queue.push(bentuk);
  }
  if (!queue.length) return [];

  const tps = tpList.length
    ? tpList
    : [{ id: '', kodeTp: '', elemen: 'Umum', lingkupMateri: mapel?.namaMapel || 'Materi Inti', kataKerjaOperasional: 'menganalisis' }];

  const hasExplicitHotsRatio = proporsiHots !== null && proporsiHots !== undefined && Number.isFinite(Number(proporsiHots));
  const targetHotsCount = hasExplicitHotsRatio
    ? Math.round(Math.min(1, Math.max(0, Number(proporsiHots))) * queue.length)
    : null;

  // Tentukan level kognitif tiap butir agar selaras dengan tuntutan Bloom TP sekaligus menghormati proporsiHots bila diisi manual
  const plannedLevels = queue.map((bentuk, idx) => {
    if (bentuk === 'Uraian') return 'L3';
    const tp = tps[idx % tps.length];
    const tpExpected = klasifikasiBloomTp(tp).expectedSoalLevel;
    if (targetHotsCount === null) {
      return tpExpected;
    }
    return tpExpected;
  });

  if (targetHotsCount !== null) {
    // Hitung dari belakang agar Uraian & soal akhir diprioritaskan menjadi L3 bila perlu dinaikkan, atau diturunkan ke L2 jika targetHotsCount kecil (misal 0%)
    if (targetHotsCount === 0) {
      for (let i = 0; i < plannedLevels.length; i++) {
        plannedLevels[i] = plannedLevels[i] === 'L3' ? 'L2' : plannedLevels[i];
      }
    } else {
      let curHots = plannedLevels.filter((lv) => lv === 'L3').length;
      for (let i = plannedLevels.length - 1; i >= 0 && curHots < targetHotsCount; i--) {
        if (plannedLevels[i] !== 'L3') {
          plannedLevels[i] = 'L3';
          curHots += 1;
        }
      }
      for (let i = 0; i < plannedLevels.length && curHots > targetHotsCount; i++) {
        if (queue[i] !== 'Uraian' && plannedLevels[i] === 'L3') {
          const tpExpected = klasifikasiBloomTp(tps[i % tps.length]).expectedSoalLevel;
          if (tpExpected !== 'L3') {
            plannedLevels[i] = tpExpected;
            curHots -= 1;
          }
        }
      }
      for (let i = 0; i < plannedLevels.length && curHots > targetHotsCount; i++) {
        if (plannedLevels[i] === 'L3') {
          plannedLevels[i] = 'L2';
          curHots -= 1;
        }
      }
    }
  }

  const rawItems = queue.map((bentuk, idx) => {
    const tp = tps[idx % tps.length];
    const domain = detectDomain(mapel, tp);
    let targetLevel = plannedLevels[idx];
    // Untuk Uraian saat targetHotsCount === 0, izinkan turun ke L2 agar 0% HOTS benar-benar 0%
    const tpl = createTemplateSoalByBentuk({ bentuk, idx, tp, domain, targetLevel });
    if (bentuk === 'Uraian' && targetLevel !== 'L3') {
      tpl.levelKognitif = targetLevel;
      tpl.isHots = false;
    }
    return {
      asesmenId,
      mapelId: mapel?.id || '',
      tpId: tp.id || '',
      nomorUrut: startNomor + idx,
      bentukSoal: bentuk,
      ...tpl
    };
  });

  return normalizeSkorSoal(rawItems, targetSkor);
}

export function buildAsesmenPaketDraft({
  mapel,
  modul = null,
  semester = '1',
  jenisAsesmen = 'Sumatif Bab',
  judulPaket = '',
  durasiMenit = 60,
  totalSkorTarget = 100
} = {}) {
  const judul =
    judulPaket ||
    `${jenisAsesmen} — ${modul ? modul.judulModul.replace(/^RPM Pembelajaran Mendalam:\s*/i, '') : `${mapel?.namaMapel || 'Mapel'} Kelas ${mapel?.kelas || ''}`}`;

  return {
    mapelId: mapel?.id || '',
    modulId: modul?.id || '',
    semester: String(semester),
    jenisAsesmen,
    judulPaket: judul,
    durasiMenit: Math.max(15, Number(durasiMenit) || 60),
    totalSkorTarget: Math.max(10, Number(totalSkorTarget) || 100),
    petunjukUmum: '1. Berdoalah sebelum mengerjakan soal.\n2. Tuliskan nama, kelas, dan nomor peserta dengan jelas.\n3. Kerjakan soal yang paling mudah terlebih dahulu dengan jujur dan teliti.',
    status: 'Siap Cetak'
  };
}
