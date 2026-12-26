import { REGULASI_CP, tp } from './shared.js';

const REG_SD = REGULASI_CP.umum;
const REG_PAI_SD = REGULASI_CP.pai;
const REG_KKA_SD = REGULASI_CP.kka;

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

export const CP_SD = [
  {
    id: 'sd_pai_a', label: 'PAI & Budi Pekerti — Fase A (Kelas 1–2 SD)', mapelKey: 'pai', jenjang: 'SD', rumpun: 'Pendidikan Agama', fase: 'A', regulasi: REG_PAI_SD,
    elemenList: [
      { elemen: "Al-Qur'an dan Hadis", rumusanCp: "Peserta didik mengenal huruf hijaiah dan harakatnya, huruf hijaiah bersambung, serta mampu membaca surah-surah pendek Al-Qur'an dengan baik dan benar sesuai kemampuannya.", materiSaran: ['Huruf hijaiah, harakat, dan Surah Al-Fatihah / Al-Ikhlas'] },
      { elemen: 'Akidah', rumusanCp: "Peserta didik mengenal rukun iman kepada Allah melalui nama-nama-Nya yang agung (Asmaulhusna), mengenal malaikat serta tugasnya yang sederhana.", materiSaran: ['Rukun iman dan Asmaulhusna Ar-Rahman, Ar-Rahim'] },
      { elemen: 'Akhlak', rumusanCp: 'Peserta didik memahami akhlak terhadap Allah, diri sendiri, orang tua, guru, dan sesama melalui pembiasaan salam, doa harian, dan perilaku kasih sayang.', materiSaran: ['Kasih sayang, adab makan/belajar, dan hormat kepada orang tua'] },
      { elemen: 'Fikih', rumusanCp: 'Peserta didik mengenal rukun Islam, syahadatain, tata cara bersuci sederhana, serta gerakan dan bacaan salat fardu secara bertahap.', materiSaran: ['Rukun Islam, wudu, dan praktik salat fardu'] },
      { elemen: 'Sejarah Peradaban Islam', rumusanCp: 'Peserta didik mampu menceritakan secara sederhana kisah beberapa nabi dan rasul yang wajib diimani sebagai teladan kehidupan sehari-hari.', materiSaran: ['Kisah teladan Nabi Adam, Nuh, Ibrahim, dan Muhammad saw.'] }
    ]
  },
  {
    id: 'sd_pai_b', label: 'PAI & Budi Pekerti — Fase B (Kelas 3–4 SD)', mapelKey: 'pai', jenjang: 'SD', rumpun: 'Pendidikan Agama', fase: 'B', regulasi: REG_PAI_SD,
    elemenList: [
      { elemen: "Al-Qur'an dan Hadis", rumusanCp: "Peserta didik mampu membaca, menulis, dan menghafal surah-surah pendek pilihan serta memahami pesan pokok Al-Qur'an dan hadis tentang keragaman dan persaudaraan.", materiSaran: ['Q.S. Al-Hujurat ayat 13 dan hadis persaudaraan'] },
      { elemen: 'Akidah', rumusanCp: 'Peserta didik memahami sifat-sifat bagi Allah, beberapa Asmaulhusna, iman kepada kitab-kitab Allah, serta iman kepada rasul-rasul Allah.', materiSaran: ['Asmaulhusna Al-Malik, Al-Aziz, dan iman kepada kitab/rasul Allah'] },
      { elemen: 'Akhlak', rumusanCp: 'Peserta didik memahami dan membiasakan perilaku hormat, menghargai perbedaan, amanah, serta menepati janji dalam lingkungan keluarga dan sekolah.', materiSaran: ['Saling menghargai dalam keberagaman dan sifat amanah'] },
      { elemen: 'Fikih', rumusanCp: 'Peserta didik memahami puasa, salat Jumat, salat sunah, serta ketentuan tanda-tanda balig menurut ilmu fikih dan biologi.', materiSaran: ['Tanda-tanda balig, ibadah puasa, dan salat sunah'] },
      { elemen: 'Sejarah Peradaban Islam', rumusanCp: 'Peserta didik menceritakan kisah hijrah Nabi Muhammad saw. ke Madinah dan keteladanan dalam membangun masyarakat yang damai.', materiSaran: ['Hijrah ke Madinah dan Piagam Madinah sederhana'] }
    ]
  },
  {
    id: 'sd_pai_c', label: 'PAI & Budi Pekerti — Fase C (Kelas 5–6 SD)', mapelKey: 'pai', jenjang: 'SD', rumpun: 'Pendidikan Agama', fase: 'C', regulasi: REG_PAI_SD,
    elemenList: [
      { elemen: "Al-Qur'an dan Hadis", rumusanCp: "Peserta didik membaca, menulis, dan menghafal surah-surah pendek pilihan beserta hukum tajwid dasar serta memahami pesan pokok tentang kepedulian sosial.", materiSaran: ['Q.S. Al-Maun, Ad-Duha, dan hukum bacaan nun sukun/tanwin'] },
      { elemen: 'Akidah', rumusanCp: 'Peserta didik memahami iman kepada hari akhir, qada dan qadar, serta Asmaulhusna yang menumbuhkan sikap mandiri, peduli, dan bertanggung jawab.', materiSaran: ['Hari akhir, qada dan qadar, serta Asmaulhusna'] },
      { elemen: 'Akhlak', rumusanCp: 'Peserta didik membiasakan perilaku terpuji seperti ikhlas, pemaaf, jujur, serta peduli menjaga lingkungan dan merawat ciptaan Allah.', materiSaran: ['Sikap ikhlas, pemaaf, dan peduli lingkungan hidup'] },
      { elemen: 'Fikih', rumusanCp: 'Peserta didik memahami ketentuan zakat, infak, sedekah, hadiah, halal-haram makanan/minuman, serta hikmah ibadah kurban dan haji secara sederhana.', materiSaran: ['Zakat, infak, sedekah, dan ketentuan halal-haram'] },
      { elemen: 'Sejarah Peradaban Islam', rumusanCp: 'Peserta didik menceritakan kisah Fathu Makkah, haji wada, dan keteladanan Khulafaurasyidin dalam membangun peradaban Islam.', materiSaran: ['Fathu Makkah dan keteladanan Khulafaurasyidin'] }
    ]
  },
  {
    id: 'sd_pp_a', label: 'Pendidikan Pancasila — Fase A (Kelas 1–2 SD)', mapelKey: 'pp', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'A', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Pancasila', rumusanCp: 'Peserta didik mengenal bendera negara, lagu kebangsaan, simbol dan sila-sila Pancasila dalam lambang negara Garuda Pancasila serta menerapkan nilai Pancasila di rumah dan sekolah.', materiSaran: ['Simbol dan makna sila-sila Pancasila di lingkungan rumah dan sekolah'] },
      { elemen: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', rumusanCp: 'Peserta didik mengenal aturan di lingkungan keluarga dan sekolah serta menceritakan contoh sikap mematuhi dan tidak mematuhi aturan tersebut.', materiSaran: ['Aturan di rumah dan di sekolah serta sikap disiplin'] },
      { elemen: 'Bhinneka Tunggal Ika', rumusanCp: 'Peserta didik mengenal dan menceritakan identitas dirinya sesuai jenis kelamin, hobi, bahasa, agama, dan kepercayaan serta menghargai perbedaan teman.', materiSaran: ['Identitas diri dan menghargai teman yang berbeda'] },
      { elemen: 'Negara Kesatuan Republik Indonesia', rumusanCp: 'Peserta didik mengenal karakteristik lingkungan tempat tinggal dan sekolah sebagai bagian dari wilayah NKRI serta mempraktikkan sikap kerja sama.', materiSaran: ['Lingkungan sekitar dan kerja sama di rumah serta sekolah'] }
    ]
  },
  {
    id: 'sd_pp_b', label: 'Pendidikan Pancasila — Fase B (Kelas 3–4 SD)', mapelKey: 'pp', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Pancasila', rumusanCp: 'Peserta didik menunjukkan makna sila-sila Pancasila dan penerapannya dalam kehidupan sehari-hari serta mengenal karakter para perumus Pancasila.', materiSaran: ['Makna sila Pancasila dan teladan perumus Pancasila'] },
      { elemen: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', rumusanCp: 'Peserta didik mengidentifikasi dan melaksanakan aturan di sekolah serta lingkungan tempat tinggal, hak dan kewajiban sebagai anggota keluarga dan warga sekolah.', materiSaran: ['Hak, kewajiban, dan pelaksanaan aturan serta musyawarah'] },
      { elemen: 'Bhinneka Tunggal Ika', rumusanCp: 'Peserta didik membedakan dan menghargai identitas diri, keluarga, dan teman sesuai budaya, suku bangsa, bahasa, serta agama di masyarakat.', materiSaran: ['Keberagaman suku, budaya, dan bahasa di Indonesia'] },
      { elemen: 'Negara Kesatuan Republik Indonesia', rumusanCp: 'Peserta didik mengidentifikasi lingkungan tempat tinggal (RT, RW, desa/kelurahan, kecamatan) sebagai bagian dari wilayah NKRI dan menunjukkan sikap gotong royong.', materiSaran: ['Wilayah administratif sekitar dan praktik gotong royong'] }
    ]
  },
  {
    id: 'sd_pp_c', label: 'Pendidikan Pancasila — Fase C (Kelas 5–6 SD)', mapelKey: 'pp', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Pancasila', rumusanCp: 'Peserta didik memahami kronologi sejarah kelahiran Pancasila, meneladani sikap para perumus, dan menghubungkan antarsila Pancasila sebagai satu kesatuan utuh.', materiSaran: ['Sejarah kelahiran Pancasila dan keterkaitan antarsila'] },
      { elemen: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', rumusanCp: 'Peserta didik menyajikan hasil identifikasi bentuk-bentuk norma, hak, dan kewajiban dalam kedudukannya sebagai anggota keluarga, warga sekolah, dan warga negara.', materiSaran: ['Norma, hak, kewajiban, dan praktik musyawarah'] },
      { elemen: 'Bhinneka Tunggal Ika', rumusanCp: 'Peserta didik menyajikan hasil identifikasi sikap menghormati, menjaga, dan melestarikan keberagaman budaya dalam bingkai Bhinneka Tunggal Ika.', materiSaran: ['Pelestarian budaya daerah dan toleransi keberagaman'] },
      { elemen: 'Negara Kesatuan Republik Indonesia', rumusanCp: 'Peserta didik mengenal wilayahnya dalam konteks kabupaten/kota dan provinsi sebagai bagian wilayah NKRI serta mempraktikkan gotong royong menjaga persatuan.', materiSaran: ['Provinsi di Indonesia, bela negara, dan gotong royong'] }
    ]
  },
  {
    id: 'sd_bind_a', label: 'Bahasa Indonesia — Fase A (Kelas 1–2 SD)', mapelKey: 'bind', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'A', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Menyimak', rumusanCp: 'Peserta didik mampu bersikap menjadi pendengar yang penuh perhatian serta memahami informasi dari teks aural (dibacakan/didengar) tentang diri dan lingkungan sekitar.', materiSaran: ['Menyimak cerita bergambar dan instruksi lisan'] },
      { elemen: 'Membaca dan Memirsa', rumusanCp: 'Peserta didik mampu membaca kata-kata sederhana yang dikenal sehari-hari dengan fasih serta memahami informasi dari bacaan dan tayangan bergambar.', materiSaran: ['Membaca permulaan suku kata dan cerita pendek'] },
      { elemen: 'Berbicara dan Mempresentasikan', rumusanCp: 'Peserta didik mampu berbicara dengan santun, volume dan intonasi yang tepat, serta menceritakan kembali isi teks narasi yang dibaca atau didengar.', materiSaran: ['Memperkenalkan diri dan menceritakan gambar'] },
      { elemen: 'Menulis', rumusanCp: 'Peserta didik mampu menulis permulaan huruf, kata, dan kalimat sederhana dengan ejaan yang tepat untuk menggambarkan pengalaman dan perasaan.', materiSaran: ['Menulis kalimat sederhana dengan tanda titik dan huruf kapital'] }
    ]
  },
  {
    id: 'sd_bind_b', label: 'Bahasa Indonesia — Fase B (Kelas 3–4 SD)', mapelKey: 'bind', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Menyimak', rumusanCp: 'Peserta didik mampu memahami ide pokok (gagasan) suatu pesan lisan, informasi dari media audio, serta teks narasi yang dibacakan atau dari media audio.', materiSaran: ['Ide pokok cerita dan informasi lisan sederhana'] },
      { elemen: 'Membaca dan Memirsa', rumusanCp: 'Peserta didik mampu membaca kata-kata baru dengan fasih dan memahami pesan serta informasi dari teks narasi, informatif, dan puisi anak.', materiSaran: ['Makna kosakata baru dan gagasan pokok paragraf'] },
      { elemen: 'Berbicara dan Mempresentasikan', rumusanCp: 'Peserta didik mampu berbicara dengan pilihan kata dan sikap tubuh santun, aktif berdiskusi, serta menceritakan kembali informasi dari berbagai sumber.', materiSaran: ['Diskusi kelompok dan presentasi cerita pengalaman'] },
      { elemen: 'Menulis', rumusanCp: 'Peserta didik mampu menulis berbagai teks sederhana (narasi, deskripsi, prosedur, rekon) dengan rangkaian kalimat yang beragam dan kaidah kebahasaan tepat.', materiSaran: ['Menulis paragraf deskripsi, narasi, dan teks petunjuk'] }
    ]
  },
  {
    id: 'sd_bind_c', label: 'Bahasa Indonesia — Fase C (Kelas 5–6 SD)', mapelKey: 'bind', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Menyimak', rumusanCp: 'Peserta didik mampu menganalisis informasi dengan mengidentifikasikan ciri objek, urutan proses kejadian, dan nilai-nilai dari berbagai tipe teks nonfiksi dan fiksi lisan.', materiSaran: ['Analisis informasi teks eksplanasi dan cerita anak'] },
      { elemen: 'Membaca dan Memirsa', rumusanCp: 'Peserta didik mampu membaca kata-kata dengan berbagai pola kombinasi huruf, mengidentifikasi ide pokok dan nilai dalam teks sastra serta informasional.', materiSaran: ['Teks eksplanasi, biografi tokoh, dan puisi/cerpen'] },
      { elemen: 'Berbicara dan Mempresentasikan', rumusanCp: 'Peserta didik mampu menyampaikan informasi secara lisan dengan runtut, santun, dan percaya diri dalam diskusi, pidato singkat, serta presentasi laporan.', materiSaran: ['Pidato singkat, wawancara, dan presentasi hasil proyek'] },
      { elemen: 'Menulis', rumusanCp: 'Peserta didik mampu menulis teks eksplanasi, laporan pengamatan, surat resmi/pribadi, dan karya sastra sederhana dengan kaidah ejaan dan tanda baca yang tepat.', materiSaran: ['Laporan pengamatan, teks eksplanasi, dan surat'] }
    ]
  },
  {
    id: 'sd_mat_a', label: 'Matematika — Fase A (Kelas 1–2 SD)', mapelKey: 'mat', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'A', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Bilangan', rumusanCp: 'Peserta didik menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 100 serta operasi penjumlahan dan pengurangan sederhana.', materiSaran: ['Bilangan cacah sampai 100, nilai tempat, tambah-kurang'] },
      { elemen: 'Aljabar', rumusanCp: 'Peserta didik mengenali, meniru, dan melanjutkan pola bukan bilangan (gambar, warna, bunyi/gerakan) serta kalimat matematika penjumlahan/pengurangan.', materiSaran: ['Pola gambar/benda dan kalimat matematika sederhana'] },
      { elemen: 'Pengukuran', rumusanCp: 'Peserta didik membandingkan panjang dan berat benda secara langsung maupun tidak baku serta mengenal durasi waktu dalam aktivitas harian.', materiSaran: ['Panjang, berat tidak baku, dan membaca jam sederhana'] },
      { elemen: 'Geometri', rumusanCp: 'Peserta didik mengenal berbagai bangun datar (segitiga, segiempat, lingkaran) dan bangun ruang sederhana serta posisi relatif benda.', materiSaran: ['Bangun datar dan bangun ruang sekitar'] },
      { elemen: 'Analisis Data dan Peluang', rumusanCp: 'Peserta didik mengurutkan, menyortir, mengelompokkan, membandingkan, dan menyajikan data banyak benda dengan turus dan piktogram sederhana.', materiSaran: ['Turus dan piktogram sederhana'] }
    ]
  },
  {
    id: 'sd_mat_b', label: 'Matematika — Fase B (Kelas 3–4 SD)', mapelKey: 'mat', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Bilangan', rumusanCp: 'Peserta didik menunjukkan pemahaman bilangan cacah sampai 10.000, operasi hitung dasar, faktor/kelipatan, serta pecahan senilai dan desimal/persen sederhana.', materiSaran: ['Bilangan cacah hingga 10.000, perkalian-pembagian, pecahan'] },
      { elemen: 'Aljabar', rumusanCp: 'Peserta didik mengisi nilai yang belum diketahui dalam kalimat matematika serta mengidentifikasi dan mengembangkan pola gambar maupun pola bilangan.', materiSaran: ['Kalimat matematika rumpang dan pola bilangan'] },
      { elemen: 'Pengukuran', rumusanCp: 'Peserta didik mengukur panjang dan berat menggunakan satuan baku, serta menentukan hubungan antar satuan baku dan luas/keliling bangun datar sederhana.', materiSaran: ['Satuan baku panjang-berat, luas dan keliling persegi/persegi panjang'] },
      { elemen: 'Geometri', rumusanCp: 'Peserta didik mendeskripsikan ciri berbagai bentuk bangun datar dan bangun ruang sederhana serta melakukan komposisi dan dekomposisi bangun datar.', materiSaran: ['Ciri bangun datar, sudut, dan dekomposisi bangun'] },
      { elemen: 'Analisis Data dan Peluang', rumusanCp: 'Peserta didik mengurutkan, membandingkan, menyajikan, dan menganalisis data dalam bentuk tabel, piktogram, dan diagram batang.', materiSaran: ['Tabel dan diagram batang'] }
    ]
  },
  {
    id: 'sd_mat_c', label: 'Matematika — Fase C (Kelas 5–6 SD)', mapelKey: 'mat', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Bilangan', rumusanCp: 'Peserta didik menunjukkan pemahaman bilangan cacah sampai 1.000.000, KPK dan FPB, operasi hitung pecahan, desimal, persen, serta rasio sederhana.', materiSaran: ['KPK/FPB, operasi pecahan-desimal, dan rasio'] },
      { elemen: 'Aljabar', rumusanCp: 'Peserta didik menyelesaikan permasalahan menggunakan pola bilangan membesar/mengecil, sifat operasi hitung, serta penalaran proporsional.', materiSaran: ['Pola bilangan dan perbandingan senilai'] },
      { elemen: 'Pengukuran', rumusanCp: 'Peserta didik menentukan keliling dan luas berbagai bangun datar, besar sudut, serta volume kubus dan balok menggunakan satuan baku.', materiSaran: ['Luas bangun gabungan, sudut, dan volume kubus/balok'] },
      { elemen: 'Geometri', rumusanCp: 'Peserta didik mengonstruksi dan mengurai bangun ruang sederhana (kubus, balok, prisma, tabung) serta menentukan lokasi pada sistem berpetak.', materiSaran: ['Jaring-jaring bangun ruang dan koordinat petak'] },
      { elemen: 'Analisis Data dan Peluang', rumusanCp: 'Peserta didik menyajikan dan menganalisis data dengan diagram batang/lingkaran/garis serta menentukan peluang sederhana suatu kejadian.', materiSaran: ['Rata-rata, modus, diagram, dan peluang sederhana'] }
    ]
  },
  {
    id: 'sd_ipas_b', label: 'IPAS — Fase B (Kelas 3–4 SD)', mapelKey: 'ipa', jenjang: 'SD', rumpun: 'MIPA', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Pemahaman IPAS', rumusanCp: 'Peserta didik memahami bentuk dan fungsi pancaindra/bagian tumbuhan, siklus hidup makhluk hidup, wujud zat dan perubahannya, energi dan gaya, serta ragam bentang alam, kearifan lokal, dan kegiatan ekonomi daerah.', materiSaran: ['Bagian tumbuhan, wujud zat, gaya-energi, dan kearifan lokal'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik mengamati fenomena, mempertanyakan dan memprediksi, merencanakan serta melakukan penyelidikan sederhana, menganalisis data, mengevaluasi, dan mengomunikasikan hasilnya.', materiSaran: ['Pengamatan ilmiah dan pelaporan sederhana'] }
    ]
  },
  {
    id: 'sd_ipas_c', label: 'IPAS — Fase C (Kelas 5–6 SD)', mapelKey: 'ipa', jenjang: 'SD', rumpun: 'MIPA', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Pemahaman IPAS', rumusanCp: 'Peserta didik memahami sistem organ tubuh manusia, ekosistem, cahaya/bunyi, listrik-magnet, tata surya, sejarah perjuangan bangsa, letak geografis Indonesia, serta kegiatan ekonomi dan lingkungan berkelanjutan.', materiSaran: ['Sistem organ, ekosistem, energi listrik, tata surya, dan Indonesia'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik melakukan penyelidikan ilmiah terstruktur, mengolah data hasil pengamatan ke tabel/grafik, menarik kesimpulan berbasis bukti, dan mengomunikasikan hasil secara kreatif.', materiSaran: ['Proyek eksperimen IPAS dan presentasi data'] }
    ]
  },
  {
    id: 'sd_bing_b', label: 'Bahasa Inggris — Fase B (Kelas 3–4 SD)', mapelKey: 'bing', jenjang: 'SD', rumpun: 'Bahasa & Sastra', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Menyimak - Berbicara (Listening - Speaking)', rumusanCp: 'Peserta didik menggunakan bahasa Inggris sederhana untuk berinteraksi dalam situasi sosial dan kelas yang dapat diprediksi menggunakan pola kalimat rutin.', materiSaran: ['Greetings, numbers, daily activities, and classroom expressions'] },
      { elemen: 'Membaca - Memirsa (Reading - Viewing)', rumusanCp: 'Peserta didik memahami kata-kata yang sering digunakan sehari-hari dengan bantuan gambar/ilustrasi serta membaca teks sangat pendek.', materiSaran: ['Vocabulary flashcards and short illustrated texts'] },
      { elemen: 'Menulis - Mempresentasikan (Writing - Presenting)', rumusanCp: 'Peserta didik mengomunikasikan ide dan pengalamannya melalui gambar, salinan tulisan, serta kalimat sangat sederhana.', materiSaran: ['Labeling objects and writing simple sentences'] }
    ]
  },
  {
    id: 'sd_bing_c', label: 'Bahasa Inggris — Fase C (Kelas 5–6 SD)', mapelKey: 'bing', jenjang: 'SD', rumpun: 'Bahasa & Sastra', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Menyimak - Berbicara (Listening - Speaking)', rumusanCp: 'Peserta didik menggunakan kalimat dengan pola tertentu untuk berinteraksi dalam situasi sosial dan kelas yang makin luas serta menyampaikan informasi sederhana.', materiSaran: ['Asking for help, past experiences, and future plans'] },
      { elemen: 'Membaca - Memirsa (Reading - Viewing)', rumusanCp: 'Peserta didik memahami kata-kata yang sering digunakan sehari-hari dan menemukan informasi utama dari teks pendek tulis maupun multimodal.', materiSaran: ['Reading short stories, schedules, and descriptive texts'] },
      { elemen: 'Menulis - Mempresentasikan (Writing - Presenting)', rumusanCp: 'Peserta didik mengomunikasikan ide dan pengalamannya dalam paragraf pendek sederhana sesuai kaidah ejaan dan tanda baca.', materiSaran: ['Writing short descriptive and recount paragraphs'] }
    ]
  },
  {
    id: 'sd_pjok_a', label: 'PJOK — Fase A (Kelas 1–2 SD)', mapelKey: 'pjok', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'A', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Terampil Bergerak', rumusanCp: 'Peserta didik mempraktikkan keterampilan gerak fundamental (lokomotor, nonlokomotor, manipulatif) dalam berbagai permainan sederhana yang menyenangkan.', materiSaran: ['Gerak dasar jalan, lari, lompat, lempar, dan tangkap'] },
      { elemen: 'Belajar Melalui Gerak', rumusanCp: 'Peserta didik menerapkan aturan sederhana dan bekerja sama dengan teman saat bermain serta mematuhi instruksi keselamatan.', materiSaran: ['Kerja sama dan aturan permainan tradisional'] },
      { elemen: 'Bergaya Hidup Aktif', rumusanCp: 'Peserta didik berpartisipasi aktif dalam berbagai aktivitas jasmani ringan untuk kebugaran dan kegembiraan belajar.', materiSaran: ['Senam ceria dan permainan aktif harian'] },
      { elemen: 'Memilih Hidup yang Menyehatkan', rumusanCp: 'Peserta didik mengenal bagian-bagian tubuh, kebersihan diri, serta memilih makanan sehat untuk menjaga kesehatan tubuh.', materiSaran: ['Kebersihan diri dan gizi seimbang sederhana'] }
    ]
  },
  {
    id: 'sd_pjok_b', label: 'PJOK — Fase B (Kelas 3–4 SD)', mapelKey: 'pjok', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Terampil Bergerak', rumusanCp: 'Peserta didik menghaluskan keterampilan gerak fundamental dan mulai menerapkan variasi gerak dasar dalam permainan bola besar/kecil serta senam.', materiSaran: ['Variasi gerak dasar permainan invasi, net, dan senam lantai'] },
      { elemen: 'Belajar Melalui Gerak', rumusanCp: 'Peserta didik menunjukkan sportivitas, tanggung jawab terhadap keselamatan bersama, dan mampu menyelesaikan tantangan gerak secara tim.', materiSaran: ['Fair play dan komunikasi dalam tim'] },
      { elemen: 'Bergaya Hidup Aktif', rumusanCp: 'Peserta didik berpartisipasi dalam aktivitas kebugaran jasmani terukur serta memahami manfaat pemanasan dan pendinginan.', materiSaran: ['Latihan kelincahan, kekuatan, dan daya tahan dasar'] },
      { elemen: 'Memilih Hidup yang Menyehatkan', rumusanCp: 'Peserta didik menjelaskan pentingnya istirahat, waktu layar seimbang, kebersihan lingkungan, dan pencegahan cedera ringan.', materiSaran: ['Pola istirahat, P3K ringan, dan makanan bergizi'] }
    ]
  },
  {
    id: 'sd_pjok_c', label: 'PJOK — Fase C (Kelas 5–6 SD)', mapelKey: 'pjok', jenjang: 'SD', rumpun: 'Wajib Umum', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Terampil Bergerak', rumusanCp: 'Peserta didik memodifikasi dan menerapkan kombinasi keterampilan gerak dalam berbagai permainan olahraga, atletik, bela diri, dan gerak berirama.', materiSaran: ['Kombinasi teknik olahraga permainan, atletik, dan ritmik'] },
      { elemen: 'Belajar Melalui Gerak', rumusanCp: 'Peserta didik menerapkan strategi sederhana, kepemimpinan kelompok, serta nilai sportivitas dan saling menghormati dalam kompetisi sehat.', materiSaran: ['Strategi bermain dan kepemimpinan olahraga'] },
      { elemen: 'Bergaya Hidup Aktif', rumusanCp: 'Peserta didik mengukur dan memantau tingkat kebugaran jasmani pribadi secara berkala serta merancang latihan ringan mandiri.', materiSaran: ['Pengukuran kebugaran jasmani siswa SD'] },
      { elemen: 'Memilih Hidup yang Menyehatkan', rumusanCp: 'Peserta didik memahami bahaya merokok/zat adiktif, menjaga kesehatan alat reproduksi, dan menerapkan pola hidup bersih dan sehat.', materiSaran: ['Kesehatan reproduksi dasar dan pencegahan bahaya rokok'] }
    ]
  },
  {
    id: 'sd_srup_a', label: 'Seni Rupa — Fase A (Kelas 1–2 SD)', mapelKey: 'srup', jenjang: 'SD', rumpun: 'Seni & PKWU', fase: 'A', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Mengalami (Experiencing)', rumusanCp: 'Peserta didik mengamati dan mengenali unsur seni rupa (garis, bentuk, warna, tekstur) pada benda di lingkungan sekitar.', materiSaran: ['Garis, bentuk geometris, dan warna dasar'] },
      { elemen: 'Menciptakan (Creating)', rumusanCp: 'Peserta didik membuat karya seni rupa 2D/3D sederhana menggunakan alat dan bahan sekitar sesuai imajinasi.', materiSaran: ['Menggambar ekspresif, kolase, dan karya dari tanah liat/kertas'] },
      { elemen: 'Merefleksikan (Reflecting)', rumusanCp: 'Peserta didik menceritakan pengalaman, perasaan, dan hasil karya seni rupa diri sendiri maupun teman dengan sederhana.', materiSaran: ['Apresiasi karya sendiri dan teman'] }
    ]
  },
  {
    id: 'sd_srup_b', label: 'Seni Rupa — Fase B (Kelas 3–4 SD)', mapelKey: 'srup', jenjang: 'SD', rumpun: 'Seni & PKWU', fase: 'B', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Mengalami (Experiencing)', rumusanCp: 'Peserta didik mengidentifikasi unsur rupa dan prinsip desain sederhana (pola, ritme, keseimbangan) dari karya seni rupa daerah sekitar.', materiSaran: ['Pola dekoratif, tekstur, dan motif daerah'] },
      { elemen: 'Menciptakan (Creating)', rumusanCp: 'Peserta didik menciptakan karya 2D/3D dengan teknik menggambar perspektif sederhana, cetak/cap, anyaman, atau daur ulang.', materiSaran: ['Anyaman, ragam hias, dan karya daur ulang'] },
      { elemen: 'Merefleksikan (Reflecting)', rumusanCp: 'Peserta didik menilai dan memberikan tanggapan positif atas proses serta hasil karya seni rupa berdasarkan keunikan gagasan.', materiSaran: ['Refleksi proses berkarya dan pameran kelas'] }
    ]
  },
  {
    id: 'sd_srup_c', label: 'Seni Rupa — Fase C (Kelas 5–6 SD)', mapelKey: 'srup', jenjang: 'SD', rumpun: 'Seni & PKWU', fase: 'C', regulasi: REG_SD,
    elemenList: [
      { elemen: 'Mengalami (Experiencing)', rumusanCp: 'Peserta didik menganalisis prinsip keseimbangan, proporsi, ritme, dan kontras warna dalam karya seni rupa Nusantara.', materiSaran: ['Ragam hias Nusantara dan prinsip seni rupa'] },
      { elemen: 'Menciptakan (Creating)', rumusanCp: 'Peserta didik merancang dan membuat karya seni rupa 2D/3D fungsional atau ekspresif (makrame, batik sederhana, poster) secara mandiri/kelompok.', materiSaran: ['Poster kampanye, makrame sederhana, dan patung/relief'] },
      { elemen: 'Merefleksikan (Reflecting)', rumusanCp: 'Peserta didik merefleksikan makna karya, memberikan kritik konstruktif, dan menyajikan karya melalui pameran sekolah.', materiSaran: ['Kurasi mini dan pameran akhir tahun'] }
    ]
  },
  {
    id: 'sd_kka_c', label: 'Koding & Kecerdasan Artifisial (KKA) — Fase C (Kelas 5–6 SD)', mapelKey: 'kka', jenjang: 'SD', rumpun: 'Informatika & KKA', fase: 'C', regulasi: REG_KKA_SD,
    elemenList: [
      { elemen: 'Berpikir Komputasional', rumusanCp: 'Peserta didik memecahkan masalah sehari-hari secara sistematis melalui dekomposisi, pengenalan pola, abstraksi, dan algoritma sederhana.', materiSaran: ['Urutan instruksi logis dan pemecahan masalah tanpa komputer (unplugged)'] },
      { elemen: 'Literasi Digital', rumusanCp: 'Peserta didik menggunakan perangkat digital secara aman, beretika, melindungi data pribadi, serta membedakan informasi faktual dari hoaks.', materiSaran: ['Keamanan digital dan etika berinternet anak'] },
      { elemen: 'Literasi dan Etika Kecerdasan Artifisial', rumusanCp: 'Peserta didik mengenal konsep dasar Kecerdasan Artifisial (AI) di sekitar kita serta memahami pentingnya penggunaan AI secara jujur dan bertanggung jawab.', materiSaran: ['Mengenal AI sehari-hari dan etika penggunaan AI'] },
      { elemen: 'Pemanfaatan dan Pengembangan Kecerdasan Artifisial', rumusanCp: 'Peserta didik membuat proyek pemrograman blok (visual coding) sederhana dan mengeksplorasi simulasi AI ramah anak secara kreatif.', materiSaran: ['Pemrograman visual blok (Scratch) dan proyek kreatif AI'] }
    ]
  }
];

const SD_SUBJECTS_BY_FASE = {
  A: [
    { prefix: 'PAI', key: 'pai', nama: 'Pendidikan Agama Islam dan Budi Pekerti', rumpun: 'Pendidikan Agama', cpRefId: 'sd_pai_a', jp: 3, reg: REG_PAI_SD, src: 'Buku PAI & Budi Pekerti SD Kemendikdasmen', elems: [["Al-Qur'an dan Hadis", 'Huruf hijaiah dan surah pendek'], ['Akidah', 'Rukun iman dan Asmaulhusna'], ['Akhlak', 'Kasih sayang dan adab sehari-hari'], ['Fikih', 'Rukun Islam, wudu, dan salat'], ['Sejarah Peradaban Islam', 'Kisah teladan nabi dan rasul'], ["Al-Qur'an dan Hadis", 'Hafalan surah pendek pilihan'], ['Akhlak', 'Hormat kepada orang tua dan guru'], ['Fikih', 'Praktik ibadah harian']] },
    { prefix: 'PP', key: 'pp', nama: 'Pendidikan Pancasila', rumpun: 'Wajib Umum', cpRefId: 'sd_pp_a', jp: 4, reg: REG_SD, src: 'Buku Pendidikan Pancasila SD Kemendikdasmen', elems: [['Pancasila', 'Simbol sila-sila Pancasila'], ['Pancasila', 'Penerapan nilai Pancasila di rumah'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Aturan di keluarga'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Aturan dan disiplin di sekolah'], ['Bhinneka Tunggal Ika', 'Mengenal identitas diri'], ['Bhinneka Tunggal Ika', 'Menghargai perbedaan teman'], ['Negara Kesatuan Republik Indonesia', 'Lingkungan tempat tinggal dan sekolah'], ['Negara Kesatuan Republik Indonesia', 'Sikap kerja sama dan gotong royong']] },
    { prefix: 'BIND', key: 'bind', nama: 'Bahasa Indonesia', rumpun: 'Wajib Umum', cpRefId: 'sd_bind_a', jp: 6, reg: REG_SD, src: 'Buku Bahasa Indonesia SD Kemendikdasmen', elems: [['Menyimak', 'Menyimak cerita dan instruksi lisan'], ['Membaca dan Memirsa', 'Membaca permulaan suku kata dan kata'], ['Berbicara dan Mempresentasikan', 'Memperkenalkan diri dengan santun'], ['Menulis', 'Menulis huruf dan kata sederhana'], ['Menyimak', 'Memahami isi dongeng bergambar'], ['Membaca dan Memirsa', 'Membaca kalimat pendek dengan fasih'], ['Berbicara dan Mempresentasikan', 'Menceritakan kembali pengalaman'], ['Menulis', 'Menulis kalimat sederhana dengan tanda baca']] },
    { prefix: 'MAT', key: 'mat', nama: 'Matematika', rumpun: 'Wajib Umum', cpRefId: 'sd_mat_a', jp: 4, reg: REG_SD, src: 'Buku Matematika SD Kemendikdasmen', elems: [['Bilangan', 'Bilangan cacah dan nilai tempat'], ['Bilangan', 'Penjumlahan dan pengurangan sederhana'], ['Aljabar', 'Pola gambar, warna, dan benda'], ['Pengukuran', 'Membandingkan panjang dan berat benda'], ['Geometri', 'Mengenal bangun datar di sekitar'], ['Geometri', 'Mengenal bangun ruang sederhana'], ['Pengukuran', 'Waktu dan aktivitas harian'], ['Analisis Data dan Peluang', 'Mengelompokkan data dengan turus dan piktogram']] },
    { prefix: 'PJOK', key: 'pjok', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', rumpun: 'Wajib Umum', cpRefId: 'sd_pjok_a', jp: 3, reg: REG_SD, src: 'Buku PJOK SD Kemendikdasmen', elems: [['Terampil Bergerak', 'Gerak dasar lokomotor'], ['Terampil Bergerak', 'Gerak dasar nonlokomotor'], ['Belajar Melalui Gerak', 'Aturan dan kerja sama permainan'], ['Memilih Hidup yang Menyehatkan', 'Kebersihan tubuh dan gigi'], ['Terampil Bergerak', 'Gerak dasar manipulatif'], ['Bergaya Hidup Aktif', 'Senam ceria dan permainan aktif'], ['Belajar Melalui Gerak', 'Keselamatan saat berolahraga'], ['Memilih Hidup yang Menyehatkan', 'Makanan sehat dan bergizi']] },
    { prefix: 'SRUP', key: 'srup', nama: 'Seni Rupa', rumpun: 'Seni & PKWU', cpRefId: 'sd_srup_a', jp: 3, reg: REG_SD, src: 'Buku Seni Rupa SD Kemendikdasmen', elems: [['Mengalami (Experiencing)', 'Unsur garis dan bentuk'], ['Mengalami (Experiencing)', 'Mengenal warna dasar dan sekunder'], ['Menciptakan (Creating)', 'Menggambar ekspresif lingkungan sekitar'], ['Merefleksikan (Reflecting)', 'Menceritakan karya gambar sendiri'], ['Mengalami (Experiencing)', 'Tekstur halus dan kasar benda'], ['Menciptakan (Creating)', 'Membuat kolase dan montase sederhana'], ['Menciptakan (Creating)', 'Karya 3D dari kertas atau plastisin'], ['Merefleksikan (Reflecting)', 'Apresiasi karya teman sekelas']] }
  ],
  B: [
    { prefix: 'PAI', key: 'pai', nama: 'Pendidikan Agama Islam dan Budi Pekerti', rumpun: 'Pendidikan Agama', cpRefId: 'sd_pai_b', jp: 3, reg: REG_PAI_SD, src: 'Buku PAI & Budi Pekerti SD Kemendikdasmen', elems: [["Al-Qur'an dan Hadis", 'Membaca dan menulis surah pendek'], ['Akidah', 'Asmaulhusna dan iman kepada kitab Allah'], ['Akhlak', 'Menghargai keragaman dan perbedaan'], ['Fikih', 'Tanda-tanda balig dan tanggung jawab'], ['Sejarah Peradaban Islam', 'Kisah hijrah Nabi Muhammad saw.'], ["Al-Qur'an dan Hadis", 'Hadis tentang persaudaraan'], ['Akhlak', 'Sikap amanah dan menepati janji'], ['Fikih', 'Puasa dan salat sunah']] },
    { prefix: 'PP', key: 'pp', nama: 'Pendidikan Pancasila', rumpun: 'Wajib Umum', cpRefId: 'sd_pp_b', jp: 4, reg: REG_SD, src: 'Buku Pendidikan Pancasila SD Kemendikdasmen', elems: [['Pancasila', 'Makna sila Pancasila dalam keseharian'], ['Pancasila', 'Teladan para perumus Pancasila'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Aturan di sekolah dan lingkungan'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Hak dan kewajiban anak'], ['Bhinneka Tunggal Ika', 'Keberagaman suku dan budaya Indonesia'], ['Bhinneka Tunggal Ika', 'Menghargai bahasa dan adat daerah'], ['Negara Kesatuan Republik Indonesia', 'Mengenal wilayah RT/RW/desa/kecamatan'], ['Negara Kesatuan Republik Indonesia', 'Praktik gotong royong di masyarakat']] },
    { prefix: 'BIND', key: 'bind', nama: 'Bahasa Indonesia', rumpun: 'Wajib Umum', cpRefId: 'sd_bind_b', jp: 6, reg: REG_SD, src: 'Buku Bahasa Indonesia SD Kemendikdasmen', elems: [['Menyimak', 'Ide pokok dari informasi lisan'], ['Membaca dan Memirsa', 'Kosakata baru dan makna tersurat'], ['Berbicara dan Mempresentasikan', 'Diskusi kelompok dengan santun'], ['Menulis', 'Menulis paragraf narasi pengalaman'], ['Menyimak', 'Pesan moral cerita rakyat'], ['Membaca dan Memirsa', 'Teks informatif dan puisi anak'], ['Berbicara dan Mempresentasikan', 'Presentasi hasil bacaan'], ['Menulis', 'Menulis teks deskripsi dan prosedur']] },
    { prefix: 'MAT', key: 'mat', nama: 'Matematika', rumpun: 'Wajib Umum', cpRefId: 'sd_mat_b', jp: 5, reg: REG_SD, src: 'Buku Matematika SD Kemendikdasmen', elems: [['Bilangan', 'Bilangan cacah hingga 10.000'], ['Bilangan', 'Operasi perkalian dan pembagian'], ['Bilangan', 'Pecahan senilai, desimal, dan persen'], ['Aljabar', 'Kalimat matematika dan pola bilangan'], ['Pengukuran', 'Satuan baku panjang dan berat'], ['Pengukuran', 'Luas dan keliling bangun datar'], ['Geometri', 'Ciri bangun datar dan komposisi bangun'], ['Analisis Data dan Peluang', 'Penyajian data dengan tabel dan diagram batang']] },
    { prefix: 'IPAS', key: 'ipa', nama: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', rumpun: 'MIPA', cpRefId: 'sd_ipas_b', jp: 5, reg: REG_SD, src: 'Buku IPAS SD Kemendikdasmen', elems: [['Pemahaman IPAS', 'Bagian tumbuhan dan fungsinya'], ['Keterampilan Proses', 'Pengamatan siklus hidup makhluk hidup'], ['Pemahaman IPAS', 'Wujud zat dan perubahannya'], ['Pemahaman IPAS', 'Gaya dan perubahan bentuk energi'], ['Pemahaman IPAS', 'Bentang alam dan peta daerahku'], ['Pemahaman IPAS', 'Kearifan lokal dan keragaman budaya'], ['Pemahaman IPAS', 'Kegiatan ekonomi dan kebutuhan hidup'], ['Keterampilan Proses', 'Laporan hasil penyelidikan IPAS']] },
    { prefix: 'BING', key: 'bing', nama: 'Bahasa Inggris', rumpun: 'Bahasa & Sastra', cpRefId: 'sd_bing_b', jp: 2, reg: REG_SD, src: 'Buku Bahasa Inggris SD Kemendikdasmen', elems: [['Menyimak - Berbicara (Listening - Speaking)', 'Greetings and classroom expressions'], ['Membaca - Memirsa (Reading - Viewing)', 'Numbers, colors, and school objects'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Labeling family and home items'], ['Menyimak - Berbicara (Listening - Speaking)', 'Talking about hobbies and daily routines'], ['Membaca - Memirsa (Reading - Viewing)', 'Short illustrated stories'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Simple descriptive sentences'], ['Menyimak - Berbicara (Listening - Speaking)', 'Time and schedules'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Mini poster about my favorite thing']] },
    { prefix: 'PJOK', key: 'pjok', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', rumpun: 'Wajib Umum', cpRefId: 'sd_pjok_b', jp: 3, reg: REG_SD, src: 'Buku PJOK SD Kemendikdasmen', elems: [['Terampil Bergerak', 'Variasi gerak dasar permainan bola besar'], ['Terampil Bergerak', 'Variasi gerak dasar permainan bola kecil'], ['Belajar Melalui Gerak', 'Sportivitas dan kerja sama tim'], ['Memilih Hidup yang Menyehatkan', 'Istirahat dan keseimbangan waktu layar'], ['Terampil Bergerak', 'Gerak dominan senam lantai sederhana'], ['Bergaya Hidup Aktif', 'Latihan kebugaran jasmani dasar'], ['Belajar Melalui Gerak', 'Keselamatan dan tanggung jawab bersama'], ['Memilih Hidup yang Menyehatkan', 'P3K cedera ringan dan kebersihan lingkungan']] },
    { prefix: 'SRUP', key: 'srup', nama: 'Seni Rupa', rumpun: 'Seni & PKWU', cpRefId: 'sd_srup_b', jp: 3, reg: REG_SD, src: 'Buku Seni Rupa SD Kemendikdasmen', elems: [['Mengalami (Experiencing)', 'Pola, ritme, dan keseimbangan visual'], ['Menciptakan (Creating)', 'Gambar dekoratif motif daerah'], ['Menciptakan (Creating)', 'Teknik cetak/cap bahan alam'], ['Merefleksikan (Reflecting)', 'Apresiasi dan umpan balik karya'], ['Mengalami (Experiencing)', 'Eksplorasi bahan daur ulang'], ['Menciptakan (Creating)', 'Anyaman sederhana dari kertas/daun'], ['Menciptakan (Creating)', 'Karya fungsional bahan bekas'], ['Merefleksikan (Reflecting)', 'Pameran mini karya kelas']] }
  ],
  C: [
    { prefix: 'PAI', key: 'pai', nama: 'Pendidikan Agama Islam dan Budi Pekerti', rumpun: 'Pendidikan Agama', cpRefId: 'sd_pai_c', jp: 3, reg: REG_PAI_SD, src: 'Buku PAI & Budi Pekerti SD Kemendikdasmen', elems: [["Al-Qur'an dan Hadis", 'Membaca dan menghafal surah pilihan'], ['Akidah', 'Asmaulhusna dan iman kepada hari akhir'], ['Akhlak', 'Sikap ikhlas, jujur, dan pemaaf'], ['Fikih', 'Ketentuan zakat, infak, dan sedekah'], ['Sejarah Peradaban Islam', 'Kisah Fathu Makkah dan haji wada'], ['Akidah', 'Iman kepada qada dan qadar'], ['Akhlak', 'Peduli lingkungan sebagai amanah'], ['Fikih', 'Ketentuan halal-haram dan ibadah kurban']] },
    { prefix: 'PP', key: 'pp', nama: 'Pendidikan Pancasila', rumpun: 'Wajib Umum', cpRefId: 'sd_pp_c', jp: 4, reg: REG_SD, src: 'Buku Pendidikan Pancasila SD Kemendikdasmen', elems: [['Pancasila', 'Sejarah kelahiran dan kronologi Pancasila'], ['Pancasila', 'Keterkaitan antarsila Pancasila'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Norma, hak, dan kewajiban warga'], ['Undang-Undang Dasar Negara Republik Indonesia Tahun 1945', 'Praktik musyawarah untuk mufakat'], ['Bhinneka Tunggal Ika', 'Keberagaman budaya Nusantara'], ['Bhinneka Tunggal Ika', 'Menjaga dan melestarikan budaya daerah'], ['Negara Kesatuan Republik Indonesia', 'Kabupaten/kota dan provinsi dalam NKRI'], ['Negara Kesatuan Republik Indonesia', 'Gotong royong dan semangat bela negara']] },
    { prefix: 'BIND', key: 'bind', nama: 'Bahasa Indonesia', rumpun: 'Wajib Umum', cpRefId: 'sd_bind_c', jp: 6, reg: REG_SD, src: 'Buku Bahasa Indonesia SD Kemendikdasmen', elems: [['Menyimak', 'Analisis informasi teks nonfiksi lisan'], ['Membaca dan Memirsa', 'Ide pokok dan nilai teks eksplanasi'], ['Berbicara dan Mempresentasikan', 'Wawancara dan penyampaian informasi'], ['Menulis', 'Menulis laporan hasil pengamatan'], ['Menyimak', 'Apresiasi cerita fiksi dan nilai moral'], ['Membaca dan Memirsa', 'Biografi tokoh dan teks sastra'], ['Berbicara dan Mempresentasikan', 'Pidato singkat yang santun'], ['Menulis', 'Menulis teks eksplanasi dan surat resmi/pribadi']] },
    { prefix: 'MAT', key: 'mat', nama: 'Matematika', rumpun: 'Wajib Umum', cpRefId: 'sd_mat_c', jp: 5, reg: REG_SD, src: 'Buku Matematika SD Kemendikdasmen', elems: [['Bilangan', 'Bilangan cacah hingga 1.000.000'], ['Bilangan', 'KPK, FPB, dan operasi pecahan'], ['Bilangan', 'Desimal, persen, dan rasio sederhana'], ['Aljabar', 'Pola bilangan dan penalaran proporsional'], ['Pengukuran', 'Keliling, luas bangun datar gabungan, dan sudut'], ['Pengukuran', 'Volume kubus dan balok'], ['Geometri', 'Jaring-jaring bangun ruang dan koordinat petak'], ['Analisis Data dan Peluang', 'Rata-rata, modus, diagram, dan peluang']] },
    { prefix: 'IPAS', key: 'ipa', nama: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', rumpun: 'MIPA', cpRefId: 'sd_ipas_c', jp: 5, reg: REG_SD, src: 'Buku IPAS SD Kemendikdasmen', elems: [['Pemahaman IPAS', 'Sistem organ tubuh manusia'], ['Pemahaman IPAS', 'Ekosistem dan rantai makanan'], ['Pemahaman IPAS', 'Cahaya, bunyi, listrik, dan magnet'], ['Keterampilan Proses', 'Eksperimen energi dan sifat bunyi/cahaya'], ['Pemahaman IPAS', 'Sistem tata surya dan rotasi/revolusi bumi'], ['Pemahaman IPAS', 'Letak geografis dan kekayaan alam Indonesia'], ['Pemahaman IPAS', 'Sejarah perjuangan kemerdekaan bangsa'], ['Keterampilan Proses', 'Proyek menjaga lingkungan berkelanjutan']] },
    { prefix: 'BING', key: 'bing', nama: 'Bahasa Inggris', rumpun: 'Bahasa & Sastra', cpRefId: 'sd_bing_c', jp: 2, reg: REG_SD, src: 'Buku Bahasa Inggris SD Kemendikdasmen', elems: [['Menyimak - Berbicara (Listening - Speaking)', 'Asking for help and giving directions'], ['Membaca - Memirsa (Reading - Viewing)', 'Short descriptive texts about people/places'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Writing a short descriptive paragraph'], ['Menyimak - Berbicara (Listening - Speaking)', 'Sharing past holiday experiences'], ['Membaca - Memirsa (Reading - Viewing)', 'Reading simple recount stories'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Writing a short recount paragraph'], ['Menyimak - Berbicara (Listening - Speaking)', 'Expressing future plans'], ['Menulis - Mempresentasikan (Writing - Presenting)', 'Simple poster and oral presentation']] },
    { prefix: 'PJOK', key: 'pjok', nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan', rumpun: 'Wajib Umum', cpRefId: 'sd_pjok_c', jp: 3, reg: REG_SD, src: 'Buku PJOK SD Kemendikdasmen', elems: [['Terampil Bergerak', 'Kombinasi gerak permainan bola besar'], ['Terampil Bergerak', 'Kombinasi gerak atletik dan ritmik'], ['Belajar Melalui Gerak', 'Strategi sederhana dan sportivitas'], ['Memilih Hidup yang Menyehatkan', 'Pola hidup bersih dan sehat'], ['Terampil Bergerak', 'Gerak dasar bela diri dan senam'], ['Bergaya Hidup Aktif', 'Pengukuran kebugaran jasmani pribadi'], ['Belajar Melalui Gerak', 'Kepemimpinan dalam permainan tim'], ['Memilih Hidup yang Menyehatkan', 'Kesehatan reproduksi dasar dan bahaya rokok']] },
    { prefix: 'SRUP', key: 'srup', nama: 'Seni Rupa', rumpun: 'Seni & PKWU', cpRefId: 'sd_srup_c', jp: 3, reg: REG_SD, src: 'Buku Seni Rupa SD Kemendikdasmen', elems: [['Mengalami (Experiencing)', 'Prinsip keseimbangan, proporsi, dan ritme'], ['Menciptakan (Creating)', 'Ragam hias Nusantara modern'], ['Menciptakan (Creating)', 'Poster bertema kepedulian lingkungan'], ['Merefleksikan (Reflecting)', 'Kritik apresiatif karya seni'], ['Mengalami (Experiencing)', 'Eksplorasi karya 3D relief/patung'], ['Menciptakan (Creating)', 'Karya makrame atau tenun sederhana'], ['Menciptakan (Creating)', 'Proyek seni kriya fungsional'], ['Merefleksikan (Reflecting)', 'Kurasi dan pameran kelas']] },
    { prefix: 'KKA', key: 'kka', nama: 'Koding dan Kecerdasan Artifisial', rumpun: 'Informatika & KKA', cpRefId: 'sd_kka_c', jp: 2, reg: REG_KKA_SD, src: 'Panduan KKA SD Kemendikdasmen (Permendikdasmen 13/2025)', elems: [['Berpikir Komputasional', 'Dekomposisi dan urutan langkah logis'], ['Berpikir Komputasional', 'Pengenalan pola dan algoritma unplugged'], ['Literasi Digital', 'Keamanan data pribadi di internet'], ['Literasi Digital', 'Etika komunikasi dan verifikasi informasi'], ['Literasi dan Etika Kecerdasan Artifisial', 'Mengenal contoh AI di kehidupan sehari-hari'], ['Literasi dan Etika Kecerdasan Artifisial', 'Penggunaan AI secara jujur dan aman'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Pemrograman visual blok (Scratch)'], ['Pemanfaatan dan Pengembangan Kecerdasan Artifisial', 'Proyek cerita interaktif / simulasi AI']] }
  ]
};

const FASE_CLASSES_SD = [
  { fase: 'A', kelas: '1' },
  { fase: 'A', kelas: '2' },
  { fase: 'B', kelas: '3' },
  { fase: 'B', kelas: '4' },
  { fase: 'C', kelas: '5' },
  { fase: 'C', kelas: '6' }
];

const KKO_SEQ = ['mengidentifikasi', 'menjelaskan', 'menerapkan', 'menganalisis', 'menjelaskan', 'menerapkan', 'menganalisis', 'merancang'];
const DIM_SEQ = [
  ['Penalaran Kritis', 'Kemandirian'],
  ['Komunikasi', 'Kolaborasi'],
  ['Kreativitas', 'Kemandirian'],
  ['Penalaran Kritis', 'Kewargaan'],
  ['Kolaborasi', 'Komunikasi'],
  ['Kreativitas', 'Penalaran Kritis'],
  ['Kemandirian', 'Kesehatan'],
  ['Kreativitas', 'Kolaborasi']
];

export const PRESET_SD = [];
export const TP_SD = {};

for (const { fase, kelas } of FASE_CLASSES_SD) {
  for (const subj of SD_SUBJECTS_BY_FASE[fase]) {
    const key = `${subj.key}-sd-${kelas}`;
    const kodeMapel = `${subj.prefix}-SD${kelas}`;
    PRESET_SD.push({
      key,
      jenjang: 'SD',
      label: `${subj.nama} — SD Kelas ${kelas} (Fase ${fase})`,
      rumpun: subj.rumpun,
      kodeMapel,
      namaMapel: subj.nama,
      fase,
      kelas,
      rombel: [`${kelas}A`, `${kelas}B`],
      jpPerMinggu: subj.jp,
      menitPerJp: 35,
      kurikulum: `Kurikulum Merdeka (${subj.reg === REG_PAI_SD ? 'Kepka BKPDM 020/2026' : subj.reg === REG_KKA_SD ? 'Permendikdasmen 13/2025' : 'BSKAP 046/H/KR/2025'})`,
      cpRefId: subj.cpRefId,
      cadanganSem1: 4,
      cadanganSem2: 2
    });

    TP_SD[key] = mkTpSet(
      subj.prefix,
      kelas,
      `${subj.src} Kelas ${kelas}`,
      subj.elems.map(([elemen, materi], idx) => {
        const sem = idx < 4 ? 1 : 2;
        const babNum = idx + 1;
        const kko = KKO_SEQ[idx];
        return [
          sem,
          `Bab ${babNum}: ${materi}`,
          elemen,
          materi,
          kko,
          `Peserta didik mampu ${kko} ${materi.toLowerCase()} secara kontekstual sesuai tahap perkembangan Fase ${fase} Kelas ${kelas}.`,
          Math.max(4, subj.jp * 3),
          DIM_SEQ[idx]
        ];
      })
    );
  }
}
