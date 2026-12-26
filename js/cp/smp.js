import { REGULASI_CP, tp } from './shared.js';

const REG_SMP = REGULASI_CP.umum;
const REG_PAI_SMP = REGULASI_CP.pai;
const REG_KKA_SMP = REGULASI_CP.kka;

const mkTpSet = (prefix, kelas, sumber, rows) =>
  rows.map((r, i) =>
    tp(
      r[0],
      i + 1,
      r[1],
      r[2],
      r[3],
      `${prefix}.${kelas}.${i + 1}`,
      r[4],
      r[5],
      r[6],
      r[7],
      sumber
    )
  );

export const CP_SMP = [
  {
    id: 'smp_pai_d', label: 'PAI & Budi Pekerti — Fase D (Kelas VII–IX SMP)', mapelKey: 'pai', jenjang: 'SMP', rumpun: 'Pendidikan Agama', fase: 'D', regulasi: REG_PAI_SMP,
    elemenList: [
      { elemen: "Al-Qur'an dan Hadis", rumusanCp: "Peserta didik mampu membaca, menghafal, memahami, dan merefleksikan ayat-ayat Al-Qur'an serta hadis pilihan tentang ilmu pengetahuan, toleransi, dan kelestarian alam dengan kaidah tajwid yang benar.", materiSaran: ['Hukum tajwid, semangat menuntut ilmu, dan toleransi'] },
      { elemen: 'Akidah', rumusanCp: 'Peserta didik mendalami enam rukun iman (Allah, malaikat, kitab, rasul, hari akhir, qada dan qadar) serta menumbuhkan karakter tangguh dan bertanggung jawab.', materiSaran: ['Rukun iman dan keteladanan sifat Allah'] },
      { elemen: 'Akhlak', rumusanCp: 'Peserta didik membiasakan sikap ikhlas, jujur, amanah, hormat kepada orang tua/guru, rendah hati, serta bijak bermedia sosial sesuai akhlak Islam.', materiSaran: ['Jujur, amanah, dan etika digital'] },
      { elemen: 'Fikih', rumusanCp: 'Peserta didik memahami ketentuan bersuci, salat berjamaah/jamak-qasar, sujud, puasa, zakat, penyembelihan hewan, serta jual beli sesuai syariat.', materiSaran: ['Salat, sujud, puasa, zakat, dan muamalah dasar'] },
      { elemen: 'Sejarah Peradaban Islam', rumusanCp: 'Peserta didik memahami sejarah peradaban Islam masa Bani Umayyah, Abbasiyah, dan masuknya Islam di Nusantara sebagai inspirasi kemajuan peradaban.', materiSaran: ['Daulah Umayyah, Abbasiyah, dan peradaban Islam Nusantara'] }
    ]
  },
  {
    id: 'smp_pp_d', label: 'Pendidikan Pancasila — Fase D (Kelas VII–IX SMP)', mapelKey: 'pp', jenjang: 'SMP', rumpun: 'Wajib Umum', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Pancasila', rumusanCp: 'Peserta didik memahami sejarah kelahiran Pancasila, kedudukan Pancasila sebagai dasar negara, pandangan hidup, dan ideologi bangsa serta menerapkannya dalam kehidupan bermasyarakat.', materiSaran: ['Sejarah, kedudukan, dan pengamalan Pancasila'] },
      { elemen: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', rumusanCp: 'Peserta didik memahami norma dan aturan, sejarah perumusan serta pengesahan UUD NRI Tahun 1945, tata urutan peraturan perundang-undangan, serta hak dan kewajiban warga negara.', materiSaran: ['Norma, UUD NRI 1945, tata urutan peraturan, dan hak-kewajiban'] },
      { elemen: 'Bhinneka Tunggal Ika', rumusanCp: 'Peserta didik mengidentifikasi keberagaman suku, agama, ras, dan antargolongan dalam bingkai Bhinneka Tunggal Ika serta menjaga persatuan dan harmoni sosial.', materiSaran: ['Keberagaman sosial budaya dan kearifan lokal Nusantara'] },
      { elemen: 'Negara Kesatuan Republik Indonesia', rumusanCp: 'Peserta didik memahami wilayah Negara Kesatuan Republik Indonesia, wawasan nusantara, gotong royong, dan komitmen bela negara.', materiSaran: ['Wilayah NKRI, wawasan nusantara, dan bela negara'] }
    ]
  },
  {
    id: 'smp_bind_d', label: 'Bahasa Indonesia — Fase D (Kelas VII–IX SMP)', mapelKey: 'bind', jenjang: 'SMP', rumpun: 'Wajib Umum', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Menyimak', rumusanCp: 'Peserta didik mampu menganalisis dan memaknai informasi berupa gagasan, pikiran, perasaan, dan pesan dari berbagai tipe teks nonfiksi dan fiksi audiovisual/aural.', materiSaran: ['Teks deskripsi, berita, puisi rakyat, dan diskusi'] },
      { elemen: 'Membaca dan Memirsa', rumusanCp: 'Peserta didik memahami informasi tersurat dan tersirat dari teks deskripsi, narasi, prosedur, laporan hasil observasi, eksplanasi, argumentasi, dan karya sastra.', materiSaran: ['Evaluasi data dan struktur teks fiksi/nonfiksi'] },
      { elemen: 'Berbicara dan Mempresentasikan', rumusanCp: 'Peserta didik menyampaikan gagasan, pikiran, dan tanggapan secara logis, santun, dan kritis dalam diskusi, pidato, dan presentasi.', materiSaran: ['Pidato persuasif, diskusi panel, dan resensi buku'] },
      { elemen: 'Menulis', rumusanCp: 'Peserta didik menulis berbagai teks secara logis, kritis, dan kreatif (deskripsi, prosedur, berita, LHO, artikel ilmiah populer, teks tanggapan) sesuai kaidah kebahasaan.', materiSaran: ['Menulis LHO, teks tanggapan, dan artikel ilmiah populer'] }
    ]
  },
  {
    id: 'smp_mat_d', label: 'Matematika — Fase D (Kelas VII–IX SMP)', mapelKey: 'mat', jenjang: 'SMP', rumpun: 'Wajib Umum', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Bilangan', rumusanCp: 'Peserta didik membaca, menulis, membandingkan, dan mengoperasikan bilangan bulat, rasional, desimal, berpangkat, akar, notasi ilmiah, serta aritmetika sosial dan rasio.', materiSaran: ['Bilangan bulat, rasional, pangkat, rasio, dan aritmetika sosial'] },
      { elemen: 'Aljabar', rumusanCp: 'Peserta didik memahami bentuk aljabar, PLSV/PtLSV, relasi dan fungsi, persamaan garis lurus, sistem persamaan linear dua variabel (SPLDV), serta barisan dan deret.', materiSaran: ['Aljabar, PLSV, fungsi linear, dan SPLDV'] },
      { elemen: 'Pengukuran', rumusanCp: 'Peserta didik menentukan keliling dan luas lingkaran serta luas permukaan dan volume bangun ruang sisi datar dan sisi lengkung.', materiSaran: ['Lingkaran, prisma, limas, tabung, kerucut, dan bola'] },
      { elemen: 'Geometri', rumusanCp: 'Peserta didik menggunakan hubungan antarsudut, teorema Pythagoras, kekongruenan, kesebangunan, dan transformasi geometri (translasi, refleksi, rotasi, dilatasi).', materiSaran: ['Sudut, Pythagoras, kesebangunan, dan transformasi geometri'] },
      { elemen: 'Analisis Data dan Peluang', rumusanCp: 'Peserta didik merumuskan pertanyaan, menyajikan dan menganalisis data (histogram, diagram lingkaran, pemusatan/penyebaran), serta menentukan peluang empirik dan teoretik.', materiSaran: ['Statistika deskriptif dan peluang kejadian'] }
    ]
  },
  {
    id: 'smp_ipa_d', label: 'IPA — Fase D (Kelas VII–IX SMP)', mapelKey: 'ipa', jenjang: 'SMP', rumpun: 'MIPA', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Pemahaman IPA', rumusanCp: 'Peserta didik memahami hakikat sains dan pengukuran, zat dan perubahannya, suhu-kalor, gerak-gaya, sel dan sistem organ, ekologi, usaha-pesawat sederhana, getaran-gelombang-cahaya, pewarisan sifat, bioteknologi, serta listrik-magnet dan bumi-tata surya.', materiSaran: ['Pengukuran, zat, gaya, sistem organ, gelombang, listrik, pewarisan sifat'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik mengamati, mempertanyakan/memprediksi, merencanakan dan melakukan penyelidikan, memproses/menganalisis data, mengevaluasi/refleksi, serta mengomunikasikan hasil secara ilmiah.', materiSaran: ['Praktikum laboratorium dan pelaporan ilmiah'] }
    ]
  },
  {
    id: 'smp_ips_d', label: 'IPS — Fase D (Kelas VII–IX SMP)', mapelKey: 'ips', jenjang: 'SMP', rumpun: 'IPS & Humaniora', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik memahami kondisi geografis Indonesia dan dunia, konektivitas antarruang, interaksi sosial, sejarah peradaban Nusantara hingga kemerdekaan, kegiatan ekonomi, pasar, perdagangan internasional, serta pembangunan berkelanjutan.', materiSaran: ['Geografi Indonesia, interaksi sosial, sejarah nasional, dan ekonomi'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik melakukan penelusuran sumber dan pengamatan fenomena sosial-ekonomi, mengolah data sederhana, dan mempresentasikan solusi atas permasalahan lingkungan dan masyarakat.', materiSaran: ['Studi kasus sosial-ekonomi dan presentasi proyek'] }
    ]
  },
  {
    id: 'smp_bing_d', label: 'Bahasa Inggris — Fase D (Kelas VII–IX SMP)', mapelKey: 'bing', jenjang: 'SMP', rumpun: 'Bahasa & Sastra', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Menyimak - Berbicara (Listening - Speaking)', rumusanCp: 'Peserta didik menggunakan bahasa Inggris untuk berinteraksi dan saling bertukar ide, pengalaman, minat, pendapat, dan pandangan dalam berbagai konteks kehidupan remaja.', materiSaran: ['Expressing opinions, recounting events, and transactional dialogs'] },
      { elemen: 'Membaca - Memirsa (Reading - Viewing)', rumusanCp: 'Peserta didik membaca dan merespons teks familiar maupun tidak familiar berbentuk deskriptif, rekon, naratif, prosedur, dan laporan dalam format cetak maupun digital.', materiSaran: ['Reading descriptive, recount, narrative, procedure, and report texts'] },
      { elemen: 'Menulis - Mempresentasikan (Writing - Presenting)', rumusanCp: 'Peserta didik mengomunikasikan ide dan pengalaman melalui paragraf sederhana dan terstruktur menggunakan kosakata dan struktur tata bahasa yang akurat.', materiSaran: ['Writing structured paragraphs and multimodal presentations'] }
    ]
  },
  {
    id: 'smp_inf_d', label: 'Informatika — Fase D (Kelas VII–IX SMP)', mapelKey: 'inf', jenjang: 'SMP', rumpun: 'Informatika & KKA', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Berpikir Komputasional', rumusanCp: 'Peserta didik menerapkan berpikir komputasional untuk menyelesaikan persoalan komputasi yang mengandung struktur data, algoritma, dan optimasi sederhana.', materiSaran: ['Struktur data dasar, algoritma, dan logika'] },
      { elemen: 'Teknologi Informasi dan Komunikasi', rumusanCp: 'Peserta didik memanfaatkan aplikasi perkantoran (pengolah kata, angka, presentasi) secara terintegrasi untuk menghasilkan laporan dan media informasi.', materiSaran: ['Integrasi dokumen, spreadsheet, dan presentasi'] },
      { elemen: 'Sistem Komputer', rumusanCp: 'Peserta didik memahami komponen perangkat keras, lunak, sistem operasi, serta konversi bilangan biner dan pengalamatan memori sederhana.', materiSaran: ['Perangkat keras/lunak dan bilangan biner'] },
      { elemen: 'Jaringan Komputer dan Internet', rumusanCp: 'Peserta didik memahami konektivitas jaringan lokal dan internet, komunikasi data, enkripsi sederhana, serta keamanan siber dasar.', materiSaran: ['Jaringan lokal, internet aman, dan enkripsi dasar'] },
      { elemen: 'Analisis Data', rumusanCp: 'Peserta didik mengolah, memfilter, merangkum, dan memvisualisasikan data dalam lembar kerja secara akurat.', materiSaran: ['Pengolahan data spreadsheet dan grafik'] },
      { elemen: 'Algoritma dan Pemrograman', rumusanCp: 'Peserta didik merancang dan mengimplementasikan program visual (Scratch/Blockly) atau teks dasar menggunakan percabangan, perulangan, dan fungsi.', materiSaran: ['Pemrograman visual dan logika percabangan/perulangan'] },
      { elemen: 'Dampak Sosial Informatika', rumusanCp: 'Peserta didik memahami etika digital, jejak digital, perlindungan data pribadi, dan pencegahan perundungan siber.', materiSaran: ['Literasi digital dan keamanan privasi'] },
      { elemen: 'Praktika Lintas Bidang', rumusanCp: 'Peserta didik berkolaborasi mengembangkan artefak komputasional sederhana untuk menjawab permasalahan lingkungan sekolah.', materiSaran: ['Proyek kolaboratif artefak komputasional'] }
    ]
  },
  {
    id: 'smp_pjok_d', label: 'PJOK — Fase D (Kelas VII–IX SMP)', mapelKey: 'pjok', jenjang: 'SMP', rumpun: 'Wajib Umum', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Terampil Bergerak', rumusanCp: 'Peserta didik mempraktikkan keterampilan gerak spesifik dalam berbagai cabang olahraga permainan, atletik, bela diri, senam, dan aktivitas berirama secara efektif.', materiSaran: ['Permainan invasi, net, lapangan, atletik, dan senam'] },
      { elemen: 'Belajar Melalui Gerak', rumusanCp: 'Peserta didik menerapkan strategi tim, kerja sama, pengendalian emosi, serta menjunjung tinggi sportivitas dan aturan keselamatan.', materiSaran: ['Taktik permainan dan fair play'] },
      { elemen: 'Bergaya Hidup Aktif', rumusanCp: 'Peserta didik merancang dan memantau program kebugaran jasmani pribadi untuk memelihara kesehatan jasmani.', materiSaran: ['Latihan kebugaran jasmani remaja'] },
      { elemen: 'Memilih Hidup yang Menyehatkan', rumusanCp: 'Peserta didik menganalisis pola makan sehat, kesehatan mental, pertolongan pertama, dan pencegahan pergaulan berisiko.', materiSaran: ['Gizi remaja, kesehatan reproduksi, dan P3K'] }
    ]
  },
  {
    id: 'smp_srup_d', label: 'Seni Rupa — Fase D (Kelas VII–IX SMP)', mapelKey: 'srup', jenjang: 'SMP', rumpun: 'Seni & PKWU', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Mengalami (Experiencing)', rumusanCp: 'Peserta didik menganalisis unsur rupa, prinsip desain, dan konteks budaya pada karya seni rupa tradisi maupun modern.', materiSaran: ['Menggambar model, perspektif, dan tipografi'] },
      { elemen: 'Menciptakan (Creating)', rumusanCp: 'Peserta didik merancang dan membuat karya seni rupa 2D/3D (ilustrasi, desain grafis, poster, kriya) dengan teknik yang tepat.', materiSaran: ['Poster, ragam hias, seni grafis, dan kriya 3D'] },
      { elemen: 'Merefleksikan (Reflecting)', rumusanCp: 'Peserta didik mengevaluasi kualitas teknis dan pesan karya seni rupa serta menyusun pameran sederhana di sekolah.', materiSaran: ['Apresiasi kritis dan pameran seni sekolah'] }
    ]
  },
  {
    id: 'smp_pkwu_d', label: 'Prakarya — Fase D (Kelas VII–IX SMP)', mapelKey: 'pkwu', jenjang: 'SMP', rumpun: 'Seni & PKWU', fase: 'D', regulasi: REG_SMP,
    elemenList: [
      { elemen: 'Observasi dan Eksplorasi', rumusanCp: 'Peserta didik mengeksplorasi karakteristik bahan, alat, teknik, dan potensi kearifan lokal untuk menghasilkan ide produk prakarya.', materiSaran: ['Eksplorasi bahan alam/buatan dan limbah lokal'] },
      { elemen: 'Desain / Perencanaan', rumusanCp: 'Peserta didik merancang sketsa/desain produk, memilih bahan dan biaya, serta menyusun tahapan kerja yang sistematis.', materiSaran: ['Perencanaan desain produk dan kalkulasi biaya'] },
      { elemen: 'Produksi', rumusanCp: 'Peserta didik membuat produk prakarya (kerajinan, rekayasa, budidaya, atau pengolahan) dengan memperhatikan K3 dan kerapian.', materiSaran: ['Pembuatan dan pengemasan produk prakarya'] },
      { elemen: 'Refleksi dan Evaluasi', rumusanCp: 'Peserta didik mengevaluasi kekuatan/kelemahan produk, menerima umpan balik, dan merumuskan peluang perbaikan.', materiSaran: ['Uji kelayakan dan evaluasi pemasaran produk'] }
    ]
  },
  {
    id: 'smp_kka_d', label: 'Koding & Kecerdasan Artifisial (KKA) — Fase D (Kelas VII–IX SMP)', mapelKey: 'kka', jenjang: 'SMP', rumpun: 'Informatika & KKA', fase: 'D', regulasi: REG_KKA_SMP,
    elemenList: [
      { elemen: 'Berpikir Komputasional', rumusanCp: 'Peserta didik memecahkan persoalan kompleks dengan dekomposisi, abstraksi, algoritma, dan pengujian solusi secara terstruktur.', materiSaran: ['Flowchart, pseudocode, dan penyelesaian masalah algoritmik'] },
      { elemen: 'Literasi Digital', rumusanCp: 'Peserta didik memproduksi konten digital etis, menerapkan keamanan akun/data pribadi, serta memverifikasi kredibilitas informasi.', materiSaran: ['Produksi konten digital etis dan keamanan siber'] },
      { elemen: 'Literasi dan Etika Kecerdasan Artifisial', rumusanCp: 'Peserta didik memahami cara kerja dasar model AI (data latih, bias, privasi) serta menerapkan etika akademik saat menggunakan AI generatif.', materiSaran: ['Konsep machine learning dasar, bias data, dan etika AI'] },
      { elemen: 'Pemanfaatan dan Pengembangan Kecerdasan Artifisial', rumusanCp: 'Peserta didik merancang prompt efektif, menguji aplikasi AI sederhana, dan membangun proyek pemrograman dasar yang memanfaatkan AI secara bertanggung jawab.', materiSaran: ['Prompt engineering, pemrograman Python dasar, dan proyek AI'] }
    ]
  }
];

const SMP_SUBJECTS = [
  { prefix: 'PAI', key: 'pai', nama: 'Pendidikan Agama Islam dan Budi Pekerti', rumpun: 'Pendidikan Agama', cpRefId: 'smp_pai_d', jp: 2, reg: REG_PAI_SMP, src: 'Buku PAI & Budi Pekerti SMP Kemendikdasmen', byKelas: { VII: [["Al-Qur'an dan Hadis", 'Q.S. An-Nisa/59 dan semangat menuntut ilmu'], ['Akidah', 'Asmaulhusna dan iman kepada malaikat'], ['Akhlak', 'Jujur, amanah, dan hormat orang tua'], ['Fikih', 'Salat, zikir, dan sujud sahwi/tilawah'], ['Sejarah Peradaban Islam', 'Peradaban Islam masa Bani Umayyah'], ["Al-Qur'an dan Hadis", 'Q.S. Al-Anbiya/30 dan pelestarian alam'], ['Fikih', 'Salat jamak dan qasar'], ['Sejarah Peradaban Islam', 'Ilmuwan Muslim masa kejayaan']], VIII: [["Al-Qur'an dan Hadis", 'Q.S. Ar-Rum/41 dan cinta lingkungan'], ['Akidah', 'Iman kepada kitab-kitab Allah'], ['Akhlak', 'Amanah, jujur, dan etika bermedia sosial'], ['Fikih', 'Salat gerhana, istiska, dan jenazah'], ['Sejarah Peradaban Islam', 'Masa keemasan Bani Abbasiyah'], ["Al-Qur'an dan Hadis", 'Q.S. Al-Baqarah/143 dan moderasi beragama'], ['Akidah', 'Iman kepada rasul-rasul Allah'], ['Fikih', 'Puasa wajib/sunah dan makanan halal']], IX: [["Al-Qur'an dan Hadis", 'Semangat mencari ilmu dan Q.S. Al-Mujadilah/11'], ['Akidah', 'Iman kepada hari akhir dan tanggung jawab'], ['Akhlak', 'Etika pergaulan dan komunikasi Islami'], ['Fikih', 'Penyembelihan hewan, kurban, dan akikah'], ['Sejarah Peradaban Islam', 'Peradaban Islam masa Daulah Usmani'], ['Akidah', 'Iman kepada qada dan qadar'], ['Fikih', 'Zakat fitrah, zakat mal, dan muamalah'], ['Sejarah Peradaban Islam', 'Islam di Nusantara dan kearifan lokal']] } },
  { prefix: 'PP', key: 'pp', nama: 'Pendidikan Pancasila', rumpun: 'Wajib Umum', cpRefId: 'smp_pp_d', jp: 2, reg: REG_SMP, src: 'Buku Pendidikan Pancasila SMP Kemendikdasmen', byKelas: { VII: [['Pancasila', 'Sejarah kelahiran Pancasila'], ['Pancasila', 'Penerapan nilai Pancasila dalam keseharian'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Norma dan aturan dalam masyarakat'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Hak dan kewajiban warga negara'], ['Bhinneka Tunggal Ika', 'Keberagaman suku, agama, dan budaya'], ['Bhinneka Tunggal Ika', 'Menjaga toleransi dan harmoni sosial'], ['Negara Kesatuan Republik Indonesia', 'Wilayah NKRI dan wawasan nusantara'], ['Negara Kesatuan Republik Indonesia', 'Gotong royong dalam pembangunan']], VIII: [['Pancasila', 'Kedudukan dan fungsi Pancasila'], ['Pancasila', 'Pancasila sebagai pandangan hidup dan ideologi'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Sejarah perumusan dan pengesahan UUD 1945'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Tata urutan peraturan perundang-undangan'], ['Bhinneka Tunggal Ika', 'Pelestarian tradisi dan kearifan lokal'], ['Bhinneka Tunggal Ika', 'Mencegah perundungan dan diskriminasi'], ['Negara Kesatuan Republik Indonesia', 'Lembaga-lembaga negara Indonesia'], ['Negara Kesatuan Republik Indonesia', 'Wawasan nusantara di era digital']], IX: [['Pancasila', 'Hubungan Pancasila dengan UUD 1945'], ['Pancasila', 'Tantangan penerapan Pancasila era global'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Hak dan kewajiban warga dalam konstitusi'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Kemerdekaan berpendapat secara bertanggung jawab'], ['Bhinneka Tunggal Ika', 'Menjaga tradisi, budaya, dan harmoni bangsa'], ['Bhinneka Tunggal Ika', 'Solusi konflik keberagaman di masyarakat'], ['Negara Kesatuan Republik Indonesia', 'Menjaga keutuhan wilayah NKRI'], ['Negara Kesatuan Republik Indonesia', 'Komitmen bela negara dan cinta tanah air']] } },
  { prefix: 'BIND', key: 'bind', nama: 'Bahasa Indonesia', rumpun: 'Wajib Umum', cpRefId: 'smp_bind_d', jp: 5, reg: REG_SMP, src: 'Buku Bahasa Indonesia SMP Kemendikdasmen', byKelas: { VII: [['Menyimak', 'Teks deskripsi lingkungan sekitar'], ['Membaca dan Memirsa', 'Puisi rakyat dan cerita fantasi'], ['Menulis', 'Menulis teks prosedur sederhana'], ['Berbicara dan Mempresentasikan', 'Presentasi teks prosedur'], ['Membaca dan Memirsa', 'Teks berita faktual dan hoaks'], ['Menulis', 'Menulis teks berita singkat'], ['Membaca dan Memirsa', 'Tanggapan buku fiksi dan nonfiksi'], ['Menulis', 'Surat pribadi dan surat resmi']], VIII: [['Membaca dan Memirsa', 'Teks laporan hasil observasi (LHO)'], ['Menulis', 'Menulis teks LHO objektif'], ['Membaca dan Memirsa', 'Iklan, slogan, dan poster'], ['Menulis', 'Artikel ilmiah populer'], ['Membaca dan Memirsa', 'Ulasan karya fiksi'], ['Berbicara dan Mempresentasikan', 'Diskusi dan resensi buku'], ['Membaca dan Memirsa', 'Puisi modern dan maknanya'], ['Berbicara dan Mempresentasikan', 'Pidato persuasif']], IX: [['Membaca dan Memirsa', 'Teks deskripsi sudut pandang keluarga'], ['Menulis', 'Teks prosedur dari cerpen/infografik'], ['Membaca dan Memirsa', 'Teks rekon perjalanan sejarah'], ['Berbicara dan Mempresentasikan', 'Diskusi teks eksplanasi'], ['Membaca dan Memirsa', 'Teks laporan percobaan/proyek'], ['Menulis', 'Teks argumentasi isu remaja'], ['Membaca dan Memirsa', 'Apresiasi novel dan drama pendek'], ['Menulis', 'Esai refleksi akhir jenjang']] } },
  { prefix: 'MAT', key: 'mat', nama: 'Matematika', rumpun: 'Wajib Umum', cpRefId: 'smp_mat_d', jp: 4, reg: REG_SMP, src: 'Buku Matematika SMP Kemendikdasmen', byKelas: { VII: [['Bilangan', 'Bilangan bulat dan operasinya'], ['Bilangan', 'Bilangan rasional dan desimal'], ['Bilangan', 'Rasio, proporsi, dan skala'], ['Aljabar', 'Bentuk aljabar dan sifat operasi'], ['Geometri', 'Garis, sudut, dan hubungan antarsudut'], ['Geometri', 'Kesebangunan segitiga sederhana'], ['Analisis Data dan Peluang', 'Pengumpulan dan penyajian data'], ['Analisis Data dan Peluang', 'Diagram batang dan lingkaran']], VIII: [['Bilangan', 'Bilangan berpangkat dan bentuk akar'], ['Geometri', 'Teorema Pythagoras'], ['Aljabar', 'Persamaan dan pertidaksamaan linear satu variabel'], ['Aljabar', 'Relasi dan fungsi'], ['Aljabar', 'Persamaan garis lurus'], ['Analisis Data dan Peluang', 'Ukuran pemusatan dan penyebaran data'], ['Geometri', 'Bangun ruang sisi datar'], ['Analisis Data dan Peluang', 'Peluang empirik dan teoretik']], IX: [['Aljabar', 'Sistem persamaan linear dua variabel (SPLDV)'], ['Pengukuran', 'Keliling dan luas lingkaran'], ['Pengukuran', 'Luas permukaan dan volume bangun ruang sisi lengkung'], ['Geometri', 'Transformasi geometri: translasi dan refleksi'], ['Geometri', 'Transformasi geometri: rotasi dan dilatasi'], ['Geometri', 'Kekongruenan dan kesebangunan'], ['Analisis Data dan Peluang', 'Statistika dan interpretasi grafik'], ['Analisis Data dan Peluang', 'Peluang majemuk sederhana']] } },
  { prefix: 'IPA', key: 'ipa', nama: 'Ilmu Pengetahuan Alam (IPA)', rumpun: 'MIPA', cpRefId: 'smp_ipa_d', jp: 4, reg: REG_SMP, src: 'Buku IPA SMP Kemendikdasmen', byKelas: { VII: [['Pemahaman IPA', 'Hakikat ilmu sains dan pengukuran'], ['Keterampilan Proses', 'Praktikum pengukuran besaran'], ['Pemahaman IPA', 'Zat dan perubahannya'], ['Pemahaman IPA', 'Suhu, kalor, dan pemuaian'], ['Pemahaman IPA', 'Gerak dan gaya'], ['Pemahaman IPA', 'Klasifikasi makhluk hidup'], ['Pemahaman IPA', 'Ekologi dan keanekaragaman hayati'], ['Pemahaman IPA', 'Bumi dan tata surya']], VIII: [['Pemahaman IPA', 'Pengenalan sel dan mikroskop'], ['Pemahaman IPA', 'Struktur dan fungsi sistem organ'], ['Pemahaman IPA', 'Usaha, energi, dan pesawat sederhana'], ['Pemahaman IPA', 'Getaran, gelombang, dan cahaya'], ['Pemahaman IPA', 'Unsur, senyawa, dan campuran'], ['Keterampilan Proses', 'Penyelidikan sifat larutan/campuran'], ['Pemahaman IPA', 'Struktur bumi dan mitigasi bencana'], ['Keterampilan Proses', 'Presentasi proyek IPA terpadu']], IX: [['Pemahaman IPA', 'Pertumbuhan dan perkembangan'], ['Pemahaman IPA', 'Sistem koordinasi, reproduksi, dan homeostasis'], ['Pemahaman IPA', 'Tekanan zat cair dan gas'], ['Pemahaman IPA', 'Listrik statis, dinamis, dan magnet'], ['Pemahaman IPA', 'Reaksi kimia dan asam-basa'], ['Pemahaman IPA', 'Pewarisan sifat dan bioteknologi'], ['Pemahaman IPA', 'Isu lingkungan dan energi terbarukan'], ['Keterampilan Proses', 'Proyek eksperimen akhir jenjang']] } },
  { prefix: 'IPS', key: 'ips', nama: 'Ilmu Pengetahuan Sosial (IPS)', rumpun: 'IPS & Humaniora', cpRefId: 'smp_ips_d', jp: 3, reg: REG_SMP, src: 'Buku IPS SMP Kemendikdasmen', byKelas: { VII: [['Pemahaman Konsep', 'Keberadaan diri, keluarga, dan lokasi geografis'], ['Pemahaman Konsep', 'Keragaman lingkungan sekitar dan interaksi sosial'], ['Pemahaman Konsep', 'Potensi ekonomi lingkungan'], ['Keterampilan Proses', 'Studi kasus potensi ekonomi daerah'], ['Pemahaman Konsep', 'Pemberdayaan masyarakat dan lembaga sosial'], ['Pemahaman Konsep', 'Keberagaman sosial budaya Nusantara'], ['Keterampilan Proses', 'Observasi aktivitas ekonomi lokal'], ['Pemahaman Konsep', 'Pembangunan berkelanjutan dasar']], VIII: [['Pemahaman Konsep', 'Kondisi geografis dan pelestarian sumber daya'], ['Pemahaman Konsep', 'Kemajemukan masyarakat Indonesia'], ['Pemahaman Konsep', 'Nasionalisme dan jati diri bangsa'], ['Pemahaman Konsep', 'Pembangunan perekonomian Indonesia'], ['Pemahaman Konsep', 'Kolonialisme dan pergerakan nasional'], ['Keterampilan Proses', 'Analisis sumber sejarah pergerakan'], ['Pemahaman Konsep', 'Perdagangan antardaerah dan lembaga keuangan'], ['Keterampilan Proses', 'Proyek literasi keuangan remaja']], IX: [['Pemahaman Konsep', 'Manusia dan perubahan sosial'], ['Pemahaman Konsep', 'Perkembangan ekonomi digital'], ['Pemahaman Konsep', 'Tantangan pembangunan Indonesia'], ['Pemahaman Konsep', 'Kerja sama dunia dan perdagangan internasional'], ['Pemahaman Konsep', 'Sejarah Indonesia era kemerdekaan hingga Reformasi'], ['Keterampilan Proses', 'Analisis dampak globalisasi'], ['Pemahaman Konsep', 'Kesiapan ekonomi kreatif'], ['Keterampilan Proses', 'Proyek kontribusi SDG lokal']] } },
  { prefix: 'BING', key: 'bing', nama: 'Bahasa Inggris', rumpun: 'Bahasa & Sastra', cpRefId: 'smp_bing_d', jp: 3, reg: REG_SMP, src: 'Buku English for Nusantara SMP Kemendikdasmen', byKelas: { VII: [['Menyimak - Berbicara (Listening - Speaking)', 'About Me & Introducing Oneself'], ['Membaca - Memirsa (Reading - Viewing)', 'Culinary and Descriptive Texts'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Home Sweet Home Description'], ['Menyimak - Berbicara (Listening - Speaking)', 'My School Activities & Schedules'], ['Membaca - Memirsa (Reading - Viewing)', 'My School Festival Texts'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Describing People & Friends'], ['Menyimak - Berbicara (Listening - Speaking)', 'Asking and Giving Directions'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Short Multimodal Poster']], VIII: [['Menyimak - Berbicara (Listening - Speaking)', 'Celebrating Independence Day'], ['Membaca - Memirsa (Reading - Viewing)', 'Kindness Begins with Me (Narrative)'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Personal Recount Paragraph'], ['Menyimak - Berbicara (Listening - Speaking)', 'Love Our World Campaigns'], ['Membaca - Memirsa (Reading - Viewing)', 'Procedure Texts for Daily Life'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'No Littering Poster & Text'], ['Menyimak - Berbicara (Listening - Speaking)', 'Embrace Yourself Dialogs'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Short Story Writing']], IX: [['Menyimak - Berbicara (Listening - Speaking)', 'Exploring Fauna of Indonesia'], ['Membaca - Memirsa (Reading - Viewing)', 'Report Texts on Native Species'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Writing a Factual Report'], ['Menyimak - Berbicara (Listening - Speaking)', 'Taking Trips (Recount)'], ['Membaca - Memirsa (Reading - Viewing)', 'Journeys to Fantasy Worlds'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Digital Life & Upcycling Projects'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Creating an Informative Vlog Script'], ['Menyimak - Berbicara (Listening - Speaking)', 'Final Oral Presentation']] } },
  { prefix: 'INF', key: 'inf', nama: 'Informatika', rumpun: 'Informatika & KKA', cpRefId: 'smp_inf_d', jp: 2, reg: REG_SMP, src: 'Buku Informatika SMP Kemendikdasmen', byKelas: { VII: [['Berpikir Komputasional', 'Pencarian, pengurutan, dan pola data'], ['Teknologi Informasi dan Komunikasi', 'Antarmuka pengguna dan manajemen berkas'], ['Sistem Komputer', 'Perangkat keras dan perangkat lunak'], ['Jaringan Komputer dan Internet', 'Konektivitas internet dan keamanan dasar'], ['Analisis Data', 'Pengolahan tabel dengan spreadsheet'], ['Algoritma dan Pemrograman', 'Pemrograman visual Scratch dasar'], ['Dampak Sosial Informatika', 'Etika digital dan privasi data'], ['Praktika Lintas Bidang', 'Proyek poster/animasi edukatif']], VIII: [['Berpikir Komputasional', 'Fungsi, logika, dan struktur data'], ['Teknologi Informasi dan Komunikasi', 'Integrasi dokumen dan grafik'], ['Sistem Komputer', 'Bilangan biner dan memori'], ['Jaringan Komputer dan Internet', 'Routing sederhana dan enkripsi pesan'], ['Analisis Data', 'Filter, sort, dan ringkasan data'], ['Algoritma dan Pemrograman', 'Percabangan dan perulangan Blockly/Scratch'], ['Dampak Sosial Informatika', 'Media sosial cerdas dan anti-hoaks'], ['Praktika Lintas Bidang', 'Proyek aplikasi edukatif sederhana']], IX: [['Berpikir Komputasional', 'Struktur data graf dan pohon sederhana'], ['Teknologi Informasi dan Komunikasi', 'Integrasi laporan, tabel, dan slide otomatis'], ['Sistem Komputer', 'Sistem operasi dan pemeliharaan dasar'], ['Jaringan Komputer dan Internet', 'Keamanan siber dan jejak digital'], ['Analisis Data', 'Visualisasi data dan dashboard sederhana'], ['Algoritma dan Pemrograman', 'Pengenalan pemrograman modular'], ['Dampak Sosial Informatika', 'Dampak AI dan etika hak cipta'], ['Praktika Lintas Bidang', 'Proyek akhir artefak komputasional']] } },
  { prefix: 'PJOK', key: 'pjok', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', rumpun: 'Wajib Umum', cpRefId: 'smp_pjok_d', jp: 2, reg: REG_SMP, src: 'Buku PJOK SMP Kemendikdasmen', byKelas: { VII: [['Terampil Bergerak', 'Permainan invasi (sepak bola/basket)'], ['Terampil Bergerak', 'Permainan net (voli/bulu tangkis)'], ['Bergaya Hidup Aktif', 'Latihan kebugaran jasmani'], ['Memilih Hidup yang Menyehatkan', 'Gizi seimbang remaja'], ['Terampil Bergerak', 'Atletik lari jarak pendek dan lompat'], ['Terampil Bergerak', 'Aktivitas gerak berirama'], ['Belajar Melalui Gerak', 'Sportivitas dan fair play'], ['Memilih Hidup yang Menyehatkan', 'Pertolongan pertama cedera olahraga']], VIII: [['Terampil Bergerak', 'Variasi teknik permainan bola besar'], ['Terampil Bergerak', 'Variasi permainan bola kecil/net'], ['Terampil Bergerak', 'Aktivitas bela diri dasar'], ['Bergaya Hidup Aktif', 'Komponen kebugaran jasmani'], ['Terampil Bergerak', 'Senam lantai dan kelentukan'], ['Belajar Melalui Gerak', 'Taktik permainan tim'], ['Memilih Hidup yang Menyehatkan', 'Pencegahan pergaulan berisiko'], ['Memilih Hidup yang Menyehatkan', 'Kesehatan mental dan manajemen stres']], IX: [['Terampil Bergerak', 'Kombinasi taktik permainan invasi'], ['Terampil Bergerak', 'Kombinasi permainan net dan lapangan'], ['Terampil Bergerak', 'Atletik tolak peluru dan estafet'], ['Bergaya Hidup Aktif', 'Program kebugaran pribadi'], ['Terampil Bergerak', 'Rangkaian gerak berirama kreatif'], ['Belajar Melalui Gerak', 'Kepemimpinan dan manajemen pertandingan'], ['Memilih Hidup yang Menyehatkan', 'P3K gawat darurat sederhana'], ['Memilih Hidup yang Menyehatkan', 'Gaya hidup aktif sepanjang hayat']] } },
  { prefix: 'SRUP', key: 'srup', nama: 'Seni Rupa', rumpun: 'Seni & PKWU', cpRefId: 'smp_srup_d', jp: 2, reg: REG_SMP, src: 'Buku Seni Rupa SMP Kemendikdasmen', byKelas: { VII: [['Mengalami (Experiencing)', 'Unsur rupa dan menggambar alam benda'], ['Menciptakan (Creating)', 'Desain pola geometris dan organis'], ['Menciptakan (Creating)', 'Membuat tipografi dan logo sederhana'], ['Merefleksikan (Reflecting)', 'Apresiasi karya rupa lingkungan'], ['Mengalami (Experiencing)', 'Eksplorasi bahan dan tekstur'], ['Menciptakan (Creating)', 'Proyek desain fungsional sekolah'], ['Menciptakan (Creating)', 'Poster tema lingkungan hidup'], ['Merefleksikan (Reflecting)', 'Pameran seni rupa kelas']], VIII: [['Mengalami (Experiencing)', 'Menggambar perspektif satu titik hilang'], ['Menciptakan (Creating)', 'Sketsa dan ilustrasi cerita'], ['Menciptakan (Creating)', 'Ragam hias Nusantara dan stilasi'], ['Merefleksikan (Reflecting)', 'Diskusi nilai estetis karya'], ['Mengalami (Experiencing)', 'Teknik warna harmonis'], ['Menciptakan (Creating)', 'Desain poster dan infografik manual/digital'], ['Menciptakan (Creating)', 'Karya kriya daur ulang'], ['Merefleksikan (Reflecting)', 'Kurasi portofolio karya']], IX: [['Mengalami (Experiencing)', 'Analisis karya seni rupa modern'], ['Menciptakan (Creating)', 'Menggambar ilustrasi tematik'], ['Menciptakan (Creating)', 'Seni grafis cetak tinggi/saring sederhana'], ['Merefleksikan (Reflecting)', 'Kritik seni konstruktif'], ['Mengalami (Experiencing)', 'Desain kemasan produk'], ['Menciptakan (Creating)', 'Karya 3D instalasi/patung mini'], ['Menciptakan (Creating)', 'Proyek seni kolaboratif'], ['Merefleksikan (Reflecting)', 'Pameran akhir jenjang SMP']] } },
  { prefix: 'PKWU', key: 'pkwu', nama: 'Prakarya', rumpun: 'Seni & PKWU', cpRefId: 'smp_pkwu_d', jp: 2, reg: REG_SMP, src: 'Buku Prakarya SMP Kemendikdasmen', byKelas: { VII: [['Observasi dan Eksplorasi', 'Bahan alam dan limbah lunak lokal'], ['Desain / Perencanaan', 'Perancangan kerajinan fungsional'], ['Produksi', 'Pembuatan produk kerajinan tangan'], ['Refleksi dan Evaluasi', 'Evaluasi kualitas dan kemasan'], ['Observasi dan Eksplorasi', 'Produk olahan buah dan sayur'], ['Desain / Perencanaan', 'Perencanaan menu dan biaya'], ['Produksi', 'Pengolahan pangan higienis'], ['Refleksi dan Evaluasi', 'Uji rasa dan pelaporan produk']], VIII: [['Observasi dan Eksplorasi', 'Potensi limbah organik/anorganik keras'], ['Desain / Perencanaan', 'Sketsa dan rencana produksi'], ['Produksi', 'Pembuatan karya kerajinan limbah keras'], ['Refleksi dan Evaluasi', 'Umpan balik dan perbaikan produk'], ['Observasi dan Eksplorasi', 'Teknologi tepat guna sederhana'], ['Desain / Perencanaan', 'Rancangan alat rekayasa rumah tangga'], ['Produksi', 'Perakitan alat sederhana dengan K3'], ['Refleksi dan Evaluasi', 'Presentasi dan uji fungsi']], IX: [['Observasi dan Eksplorasi', 'Kearifan lokal untuk produk bernilai jual'], ['Desain / Perencanaan', 'Proposal mini dan kalkulasi HPP'], ['Produksi', 'Produksi prototipe kerajinan/olahan'], ['Refleksi dan Evaluasi', 'Evaluasi daya saing produk'], ['Observasi dan Eksplorasi', 'Media promosi kreatif'], ['Desain / Perencanaan', 'Strategi kemasan dan pemasaran'], ['Produksi', 'Gelar karya wirausaha sekolah'], ['Refleksi dan Evaluasi', 'Refleksi hasil usaha dan inovasi']] } },
  { prefix: 'KKA', key: 'kka', nama: 'Koding dan Kecerdasan Artifisial', rumpun: 'Informatika & KKA', cpRefId: 'smp_kka_d', jp: 2, reg: REG_KKA_SMP, src: 'Panduan KKA SMP Kemendikdasmen (Permendikdasmen 13/2025)', byKelas: { VII: [['Berpikir Komputasional', 'Dekomposisi dan flowchart masalah harian'], ['Literasi Digital', 'Keamanan akun dan privasi digital'], ['Literasi dan Etika Kecerdasan Artifisial', 'Mengenal AI dan aplikasinya'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Dasar pemrograman blok logis'], ['Berpikir Komputasional', 'Pola dan abstraksi data sederhana'], ['Literasi Digital', 'Verifikasi fakta dan konten digital'], ['Literasi dan Etika Kecerdasan Artifisial', 'Etika penggunaan AI untuk belajar'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Proyek simulasi AI sederhana']], VIII: [['Berpikir Komputasional', 'Algoritma percabangan dan perulangan'], ['Literasi Digital', 'Produksi konten digital bertanggung jawab'], ['Literasi dan Etika Kecerdasan Artifisial', 'Data latih dan potensi bias AI'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Prompt engineering yang efektif'], ['Berpikir Komputasional', 'Pseudocode dan debugging dasar'], ['Literasi Digital', 'Hak cipta dan lisensi digital'], ['Literasi dan Etika Kecerdasan Artifisial', 'Privasi data pada layanan AI'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Proyek mini aplikasi berbasis blok/AI']], IX: [['Berpikir Komputasional', 'Modularisasi dan optimasi algoritma'], ['Literasi Digital', 'Keamanan siber dan etika publikasi'], ['Literasi dan Etika Kecerdasan Artifisial', 'Dampak AI terhadap pekerjaan masa depan'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Dasar sintaks Python untuk pemula'], ['Berpikir Komputasional', 'Pemecahan masalah berbasis data'], ['Literasi Digital', 'Kampanye literasi digital sekolah'], ['Literasi dan Etika Kecerdasan Artifisial', 'Evaluasi kritis keluaran AI generatif'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Proyek akhir inovasi AI sekolah']] } }
];

const KKO_SEQ = ['mengidentifikasi', 'menjelaskan', 'menerapkan', 'menganalisis', 'mengevaluasi', 'menerapkan', 'menganalisis', 'merancang'];
const DIM_SEQ = [
  ['Penalaran Kritis', 'Kemandirian'],
  ['Komunikasi', 'Kolaborasi'],
  ['Kreativitas', 'Kemandirian'],
  ['Penalaran Kritis', 'Kewargaan'],
  ['Kolaborasi', 'Penalaran Kritis'],
  ['Kreativitas', 'Komunikasi'],
  ['Kemandirian', 'Penalaran Kritis'],
  ['Kreativitas', 'Kolaborasi']
];

export const PRESET_SMP = [];
export const TP_SMP = {};

for (const kelas of ['VII', 'VIII', 'IX']) {
  for (const subj of SMP_SUBJECTS) {
    const key = `${subj.key}-smp-${kelas.toLowerCase()}`;
    const kodeMapel = `${subj.prefix}-SMP${kelas}`;
    PRESET_SMP.push({
      key,
      jenjang: 'SMP',
      label: `${subj.nama} — SMP Kelas ${kelas} (Fase D)`,
      rumpun: subj.rumpun,
      kodeMapel,
      namaMapel: subj.nama,
      fase: 'D',
      kelas,
      rombel: [`${kelas}-A`, `${kelas}-B`, `${kelas}-C`],
      jpPerMinggu: subj.jp,
      menitPerJp: 40,
      kurikulum: `Kurikulum Merdeka (${subj.reg === REG_PAI_SMP ? 'Kepka BKPDM 020/2026' : subj.reg === REG_KKA_SMP ? 'Permendikdasmen 13/2025' : 'BSKAP 046/H/KR/2025'})`,
      cpRefId: subj.cpRefId,
      cadanganSem1: 4,
      cadanganSem2: 2
    });

    const items = subj.byKelas[kelas] || [];
    TP_SMP[key] = mkTpSet(
      subj.prefix,
      kelas,
      `${subj.src} Kelas ${kelas}`,
      items.map(([elemen, materi], idx) => {
        const sem = idx < 4 ? 1 : 2;
        const babNum = idx + 1;
        const kko = KKO_SEQ[idx];
        return [
          sem,
          `Bab ${babNum}: ${materi}`,
          elemen,
          materi,
          kko,
          `Peserta didik mampu ${kko} ${materi.toLowerCase()} secara sistematis dan kontekstual sesuai capaian Fase D Kelas ${kelas}.`,
          Math.max(4, subj.jp * 3),
          DIM_SEQ[idx]
        ];
      })
    );
  }
}
