export const APP = {
  name: 'PerangkatAjar Pro',
  version: '2.1.3',
  activeTahap: 4,
  storageKey: 'perangkatajar_pro_v1',
  // Opsional: isi dengan URL Web App Google Apps Script (/exec) hasil deploy Kode.gs
  // agar semua guru di perangkat mana pun otomatis terhubung ke database sekolah tanpa menempel URL.
  defaultGasUrl: ''
};

export const SCHEMA = {
  guru: [
    'id', 'username', 'nama', 'nip', 'email', 'telepon',
    'passwordSalt', 'passwordHash', 'isDefaultPwd', 'status',
    'catatan', 'mapelJson', 'updatedAt', 'isDeleted'
  ],
  mapelTambahan: [
    'id', 'kodeMapel', 'namaMapel', 'jenjang', 'fase', 'kelas',
    'jpPerMinggu', 'menitPerJp', 'kurikulum', 'status',
    'catatan', 'updatedAt', 'isDeleted'
  ],
  mapel: [
    'id', 'kodeMapel', 'namaMapel', 'fase', 'kelas', 'daftarRombelJson',
    'jpPerMinggu', 'menitPerJp', 'kurikulum', 'status', 'updatedAt', 'isDeleted', 'guruId'
  ],
  ape: [
    'id', 'mapelId', 'tahunAjaran', 'semester', 'hariMengajarJson', 'jpPerMinggu',
    'rincianBulanJson', 'totalPekan', 'totalPekanTidakEfektif', 'totalPekanEfektif',
    'totalJamEfektif', 'cadanganJp', 'jamEfektifIntrakurikuler', 'updatedAt', 'isDeleted'
  ],
  cpTpAtp: [
    'id', 'mapelId', 'semester', 'urutan', 'bab', 'lingkupMateri', 'elemen',
    'rumusanCp', 'kodeTp', 'rumusanTp', 'kataKerjaOperasional', 'alokasiJp',
    'dimensiProfilJson', 'sumberReferensi', 'updatedAt', 'isDeleted'
  ],
  prota: [
    'id', 'mapelId', 'tahunAjaran', 'semester', 'urutan', 'jenisBaris',
    'tpId', 'labelKegiatan', 'alokasiJp', 'keterangan', 'updatedAt', 'isDeleted'
  ],
  promes: [
    'id', 'mapelId', 'semester', 'protaId', 'tpId', 'urutan',
    'totalJpTarget', 'distribusiPekanJson', 'catatan', 'updatedAt', 'isDeleted'
  ],
  kktp: [
    'id', 'mapelId', 'tpId', 'pendekatan', 'batasTuntas', 'skalaIntervalJson',
    'rubrikKriteriaJson', 'deskripsiKriteriaJson', 'updatedAt', 'isDeleted'
  ],
  modulAjar: [
    'id', 'mapelId', 'semester', 'tpIdsJson', 'kktpIdsJson', 'judulModul',
    'pertemuanKe', 'alokasiJp', 'identifikasiJson', 'desainJson',
    'pengalamanBelajarJson', 'asesmenJson', 'diferensiasiJson', 'refleksiGuru',
    'statusDokumen', 'updatedAt', 'isDeleted'
  ],
  lkpd: [
    'id', 'mapelId', 'modulId', 'tpId', 'judulLkpd', 'tipeKerja', 'alokasiMenit',
    'petunjukJson', 'stimulus', 'aktivitasJson', 'rubrikPenilaianJson',
    'updatedAt', 'isDeleted'
  ],
  asesmen: [
    'id', 'mapelId', 'modulId', 'semester', 'jenisAsesmen', 'judulPaket',
    'durasiMenit', 'totalSkorTarget', 'petunjukUmum', 'status', 'updatedAt', 'isDeleted'
  ],
  asesmenSoal: [
    'id', 'asesmenId', 'mapelId', 'tpId', 'nomorUrut', 'bentukSoal',
    'levelKognitif', 'isHots', 'indikatorSoal', 'stimulus', 'pertanyaan',
    'opsiJson', 'kunciJawaban', 'pembahasan', 'pedomanPenskoran', 'skorMaks',
    'updatedAt', 'isDeleted'
  ]
};

export const TABLES = Object.keys(SCHEMA);
// Hanya tabel berikut yang disinkronkan ke database backend Google Sheets (_meta + guru + mapelTambahan).
// Mapel bawaan (205 preset SD-SMK) dan seluruh data perangkat ajar (ape, cpTpAtp, prota, promes, kktp,
// modulAjar, lkpd, asesmen, asesmenSoal) berjalan lokal di frontend (IndexedDB/localStorage) agar cepat.
export const SYNC_TABLES = ['guru', 'mapelTambahan'];

export const META_KEYS = [
  'instansi', 'namaSekolah', 'npsn', 'alamat', 'website', 'email', 'telepon',
  'tahunAjaran', 'kotaTtd', 'namaKepsek', 'nipKepsek', 'namaGuru', 'nipGuru',
  'logoInstansi', 'logoSekolah', 'ukuranKertas', 'orientasi',
  'aiApiKey', 'aiProvider', 'gasUrl',
  'adminUsername', 'adminNama', 'adminEmail', 'adminWa', 'adminPasswordSalt', 'adminPasswordHash', 'adminIsDefaultPwd'
];

export const DEFAULT_META = {
  instansi: '',
  namaSekolah: '',
  npsn: '',
  alamat: '',
  website: '',
  email: '',
  telepon: '',
  tahunAjaran: '2025/2026',
  kotaTtd: '',
  namaKepsek: '',
  nipKepsek: '',
  namaGuru: '',
  nipGuru: '',
  logoInstansi: '',
  logoSekolah: '',
  ukuranKertas: 'A4',
  orientasi: 'portrait',
  aiApiKey: '',
  aiProvider: 'gemini',
  gasUrl: '',
  adminUsername: 'admin',
  adminNama: 'Administrator Sekolah',
  adminEmail: '',
  adminWa: '',
  adminPasswordSalt: '',
  adminPasswordHash: '',
  adminIsDefaultPwd: 'true'
};

export const TEXT_COLUMNS = [
  'id', 'guruId', 'mapelId', 'tpId', 'protaId', 'modulId', 'asesmenId', 'kodeTp', 'kodeMapel',
  'username', 'isDefaultPwd', 'kelas', 'semester', 'pertemuanKe', 'tahunAjaran', 'nip', 'nipKepsek',
  'nipGuru', 'npsn', 'telepon', 'kunciJawaban', 'updatedAt', 'isDeleted'
];

export const DIMENSI_PROFIL = [
  'Keimanan dan Ketakwaan terhadap Tuhan YME',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi'
];

export const KKO_BLOOM = {
  C1: {
    label: 'C1 Mengingat',
    kategori: 'LOTS',
    kata: [
      'mengidentifikasi', 'menyebutkan', 'menunjukkan', 'mendaftar',
      'mengingat', 'menamai', 'mengenali', 'menyatakan',
      'menuliskan', 'mengurutkan', 'memasangkan', 'mendefinisikan'
    ]
  },
  C2: {
    label: 'C2 Memahami',
    kategori: 'LOTS',
    kata: [
      'menjelaskan', 'menguraikan', 'merangkum', 'mengklasifikasikan',
      'membandingkan', 'memberi contoh', 'menafsirkan', 'menyimpulkan',
      'mendeskripsikan', 'membedakan', 'mengelompokkan', 'memperkirakan'
    ]
  },
  C3: {
    label: 'C3 Menerapkan',
    kategori: 'MOTS',
    kata: [
      'menerapkan', 'menggunakan', 'melaksanakan', 'mendemonstrasikan',
      'mengoperasikan', 'menghitung', 'memecahkan', 'memodifikasi',
      'menyajikan', 'mengilustrasikan', 'menjalankan', 'mempraktikkan'
    ]
  },
  C4: {
    label: 'C4 Menganalisis',
    kategori: 'HOTS',
    kata: [
      'menganalisis', 'menelaah', 'memeriksa', 'membedah struktur',
      'memilah', 'mengaitkan', 'mendeteksi', 'mendiagnosis',
      'menguji', 'membandingkan kritis', 'menemukan pola', 'menyelidiki'
    ]
  },
  C5: {
    label: 'C5 Mengevaluasi',
    kategori: 'HOTS',
    kata: [
      'mengevaluasi', 'menilai', 'mengkritisi', 'memutuskan',
      'memvalidasi', 'membuktikan', 'mempertimbangkan', 'merekomendasikan',
      'mempertahankan argumen', 'menimbang', 'mengukur kelayakan', 'menyeleksi'
    ]
  },
  C6: {
    label: 'C6 Mencipta',
    kategori: 'HOTS',
    kata: [
      'merancang', 'menciptakan', 'menyusun', 'mengembangkan',
      'membangun', 'merumuskan', 'membuat prototipe', 'memproduksi',
      'mengintegrasikan', 'merekayasa', 'memformulasikan', 'mengonstruksi'
    ]
  }
};

export const KKO_SOLO = [
  { tingkat: 'Prastruktural', deskripsi: 'Belum memahami hubungan antar informasi' },
  { tingkat: 'Unistruktural', deskripsi: 'Mengidentifikasi satu aspek tunggal sederhana' },
  { tingkat: 'Multistruktural', deskripsi: 'Menguasai beberapa aspek secara terpisah' },
  { tingkat: 'Relasional', deskripsi: 'Menghubungkan konsep menjadi pemahaman utuh' },
  { tingkat: 'Extended Abstract', deskripsi: 'Menggeneralisasi dan mentransfer ke konteks baru' }
];

export const MODEL_PEMBELAJARAN = [
  'Problem-Based Learning (PBL)',
  'Project-Based Learning (PjBL)',
  'Discovery Learning',
  'Inquiry Learning',
  'Cooperative Learning',
  'Contextual Teaching and Learning (CTL)'
];

export const PRAKTIK_PEDAGOGIS = [
  'Pembelajaran Berbasis Masalah Kontekstual',
  'Pembelajaran Berbasis Proyek Nyata',
  'Eksplorasi dan Penemuan Terbimbing',
  'Kolaborasi dan Diskusi Reflektif',
  'Simulasi dan Eksperimen Digital'
];

export const FASE_KELAS = {
  A: { label: 'Fase A (SD Kelas 1–2)', kelas: ['1', '2'] },
  B: { label: 'Fase B (SD Kelas 3–4)', kelas: ['3', '4'] },
  C: { label: 'Fase C (SD Kelas 5–6)', kelas: ['5', '6'] },
  D: { label: 'Fase D (SMP Kelas VII–IX)', kelas: ['VII', 'VIII', 'IX'] },
  E: { label: 'Fase E (SMA/SMK Kelas X)', kelas: ['X'] },
  F: { label: 'Fase F (SMA/SMK Kelas XI–XII)', kelas: ['XI', 'XII'] }
};

export const BULAN_SEMESTER = {
  1: ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  2: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni']
};

export const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const PAPER_SIZES = {
  A4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  F4: { label: 'F4 / Folio (215 × 330 mm)', w: 215, h: 330 }
};

export const ELEMEN_UMUM = [
  "Al-Qur'an dan Hadis",
  'Akidah',
  'Akhlak',
  'Fikih',
  'Sejarah Peradaban Islam',
  'Allah Berkarya',
  'Manusia dan Nilai-Nilai Kristiani',
  'Gereja dan Masyarakat Majemuk',
  'Alam dan Lingkungan Hidup',
  'Pribadi Peserta Didik',
  'Yesus Kristus',
  'Gereja',
  'Masyarakat',
  'Kitab Suci Weda',
  'Sraddha dan Bhakti',
  'Susila',
  'Acara',
  'Sejarah Agama Hindu',
  'Sejarah',
  'Ritual',
  'Etika',
  'Sejarah Suci',
  'Keimanan',
  'Tata Laksana Ibadah',
  'Perilaku Junzi',
  'Pancasila',
  'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945',
  'Bhinneka Tunggal Ika',
  'Negara Kesatuan Republik Indonesia',
  'Menyimak',
  'Membaca dan Memirsa',
  'Berbicara dan Mempresentasikan',
  'Menulis',
  'Menyimak - Berbicara (Listening - Speaking)',
  'Membaca - Memirsa (Reading - Viewing)',
  'Menulis - Mempresentasikan (Writing - Presenting)',
  'Bilangan',
  'Aljabar dan Fungsi',
  'Geometri',
  'Analisis Data dan Peluang',
  'Kalkulus',
  'Pemahaman Fisika',
  'Pemahaman Kimia',
  'Pemahaman Biologi',
  'Pemahaman IPA',
  'Pemahaman Konsep',
  'Pemahaman Konsep Sejarah',
  'Keterampilan Proses',
  'Keterampilan Proses Sejarah',
  'Berpikir Komputasional',
  'Teknologi Informasi dan Komunikasi',
  'Sistem Komputer',
  'Jaringan Komputer dan Internet',
  'Analisis Data',
  'Algoritma dan Pemrograman',
  'Dampak Sosial Informatika',
  'Praktika Lintas Bidang',
  'Literasi Digital',
  'Literasi dan Etika Kecerdasan Artifisial',
  'Pemanfaatan dan Pengembangan Kecerdasan Artifisial',
  'Terampil Bergerak',
  'Belajar Melalui Gerak',
  'Bergaya Hidup Aktif',
  'Memilih Hidup yang Menyehatkan',
  'Mengalami (Experiencing)',
  'Merefleksikan (Reflecting)',
  'Berpikir dan Bekerja Artistik (Thinking and Working Artistically)',
  'Menciptakan (Creating)',
  'Berdampak (Impacting)',
  'Observasi dan Eksplorasi',
  'Desain / Perencanaan',
  'Produksi',
  'Refleksi dan Evaluasi'
];

const ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>',
  identitas: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>',
  ape: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>',
  cptpatp: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/></svg>',
  prota: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18v14H3z"/><path d="M3 10h18M9 5v14"/></svg>',
  promes: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11M13 9v11M18 9v11"/></svg>',
  kktp: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  modul: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  lkpd: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  asesmen: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 3.5"/><circle cx="12" cy="17.5" r=".7" fill="currentColor"/></svg>',
  supervisi: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="m9 13 2 2 4-4"/><path d="M9 18h6"/></svg>',
  pengaturan: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  guru: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  mapel: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8M8 11h6"/></svg>'
};

export const NAV_ADMIN = [
  { id: 'admin-dashboard', label: 'Beranda', icon: ICONS.dashboard, tahap: 1 },
  { id: 'admin-mapel', label: 'Mata Pelajaran', icon: ICONS.mapel, tahap: 1 },
  { id: 'admin-guru', label: 'Guru', icon: ICONS.guru, tahap: 1 },
  { id: 'admin-perangkat', label: 'Perangkat Ajar', icon: ICONS.supervisi, tahap: 1 },
  { id: 'admin-pengaturan', label: 'Pengaturan', icon: ICONS.pengaturan, tahap: 1 }
];

export const NAV_PERANGKAT = [
  { id: 'ape', label: 'Pekan Efektif', icon: ICONS.ape, tahap: 1 },
  { id: 'cptpatp', label: 'CP, TP & ATP', icon: ICONS.cptpatp, tahap: 1 },
  { id: 'prota', label: 'Program Tahunan', icon: ICONS.prota, tahap: 2 },
  { id: 'promes', label: 'Program Semester', icon: ICONS.promes, tahap: 2 },
  { id: 'kktp', label: 'KKTP', icon: ICONS.kktp, tahap: 2 },
  { id: 'modul', label: 'Modul Ajar', icon: ICONS.modul, tahap: 3 },
  { id: 'lkpd', label: 'LKPD', icon: ICONS.lkpd, tahap: 3 },
  { id: 'asesmen', label: 'Asesmen & Soal', icon: ICONS.asesmen, tahap: 3 },
  { id: 'supervisi', label: 'Bundel Supervisi', icon: ICONS.supervisi, tahap: 4 }
];

export const NAV_GURU = [
  { id: 'dashboard', label: 'Beranda', icon: ICONS.dashboard, tahap: 1 },
  { id: 'guru-mapel', label: 'Mata Pelajaran', icon: ICONS.mapel, tahap: 1 },
  { id: 'guru-perangkat', label: 'Perangkat Ajar', icon: ICONS.supervisi, tahap: 1 },
  { id: 'pengaturan', label: 'Profil', icon: ICONS.guru, tahap: 1 }
];

export const NAV = NAV_PERANGKAT;

export const JENIS_BARIS_PROTA = [
  { value: 'TP', label: 'Tujuan Pembelajaran (TP)' },
  { value: 'STS', label: 'Sumatif Tengah Semester (STS)' },
  { value: 'SAS', label: 'Sumatif Akhir Semester (SAS)' },
  { value: 'Kokurikuler', label: 'Kokurikuler / Proyek' },
  { value: 'Cadangan', label: 'Cadangan / Pengayaan / Remedial' }
];

export const PENDEKATAN_KKTP = [
  { value: 'rubrik', label: 'Rubrik (4 Tingkat)' },
  { value: 'interval', label: 'Interval Nilai' },
  { value: 'deskripsi', label: 'Deskripsi Kriteria' }
];

export const PRINSIP_PM = [
  'Berkesadaran (Mindful)',
  'Bermakna (Meaningful)',
  'Menggembirakan (Joyful)'
];

export const STATUS_DOKUMEN = ['Draf', 'Siap Cetak', 'Final'];

export const TIPE_KERJA_LKPD = ['Individu', 'Kelompok'];

export const JENIS_ASESMEN = ['Diagnostik', 'Formatif', 'Sumatif Bab', 'STS', 'SAS'];

export const BENTUK_SOAL = [
  { value: 'PG', label: 'Pilihan Ganda' },
  { value: 'PG Kompleks', label: 'PG Kompleks' },
  { value: 'Benar-Salah', label: 'Benar-Salah' },
  { value: 'Menjodohkan', label: 'Menjodohkan' },
  { value: 'Uraian', label: 'Uraian' }
];

export const LEVEL_KOGNITIF = [
  { value: 'L1', label: 'L1 (Pengetahuan & Pemahaman — LOTS)' },
  { value: 'L2', label: 'L2 (Aplikasi — MOTS)' },
  { value: 'L3', label: 'L3 (Penalaran — HOTS)' }
];

export const TAHAP_PM = ['Memahami', 'Mengaplikasi', 'Merefleksi'];

export const FORMAT_JAWABAN_LKPD = [
  'Uraian Tertulis',
  'Tabel Analisis',
  'Peta Konsep / Bagan',
  'Diskusi & Presentasi',
  'Produk / Karya'
];

export const KELAS_TO_ANGKA = {
  '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6,
  'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10, 'XI': 11, 'XII': 12
};
