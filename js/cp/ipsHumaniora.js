import { REGULASI_CP, tp } from './shared.js';

export const CP_IPS = [
  {
    id: 'ips_e',
    label: 'Ilmu Pengetahuan Sosial (IPS Terpadu) — Fase E (Kelas X SMA)',
    mapelKey: 'ips',
    rumpun: 'IPS & Humaniora',
    fase: 'E',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik memahami konsep dasar ilmu sejarah, sosiologi, ilmu ekonomi, dan geografi secara holistik untuk menjelaskan kehidupan manusia dalam dimensi ruang, waktu, struktur sosial, kelangkaan ekonomi, serta fenomena geosfer.', materiSaran: ['Konsep Sejarah & Jalur Rempah, Interaksi Sosial & Lembaga Sosial, Kelangkaan & Pasar, serta Peta-Geosfer'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik mampu mengamati, menanya, mengumpulkan data lapangan atau sumber sejarah/spasial, menganalisis fenomena sosial-ekonomi secara kritis, menarik kesimpulan, dan menyajikan solusi secara etis.', materiSaran: ['Penelitian sejarah lokal, riset sosial sederhana, pengelolaan literasi keuangan, dan proyek mitigasi bencana'] }
    ]
  },
  {
    id: 'eko_e',
    label: 'Ekonomi — Fase E (Kelas X SMA)',
    mapelKey: 'eko',
    rumpun: 'IPS & Humaniora',
    fase: 'E',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik memahami kelangkaan sebagai inti masalah ilmu ekonomi, skala prioritas dan literasi keuangan, sistem ekonomi, kegiatan ekonomi (produksi, distribusi, konsumsi), serta mekanisme pasar, lembaga jasa keuangan, dan alat pembayaran.', materiSaran: ['Kelangkaan & biaya peluang, permintaan-penawaran pasar, OJK & perbankan'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik melakukan pengamatan peristiwa ekonomi sehari-hari, menyusun anggaran keuangan pribadi/pelajar, mengolah grafik keseimbangan pasar, serta mempresentasikan laporan analisis.', materiSaran: ['Perencanaan keuangan pribadi bijak dan kurva keseimbangan pasar'] }
    ]
  },
  {
    id: 'eko_f',
    label: 'Ekonomi — Fase F (Kelas XI & XII SMA · Pilihan)',
    mapelKey: 'eko',
    rumpun: 'IPS & Humaniora',
    fase: 'F',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik menganalisis badan usaha (BUMN/BUMS/koperasi), pendapatan nasional dan kesenjangan ekonomi, ketenagakerjaan, inflasi dan kebijakan moneter-fiskal, APBN/APBD dan perpajakan, ekonomi internasional, serta siklus akuntansi perusahaan jasa/dagang.', materiSaran: ['Pendapatan Nasional, Kebijakan Moneter-Fiskal, APBN (XI); Ekonomi Digital/Internasional & Akuntansi Jasa-Dagang (XII)'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik mengumpulkan dan menghitung data indikator makroekonomi (PDB, indeks harga, inflasi, pajak), menganalisis neraca pembayaran/kurs, serta menyusun laporan siklus akuntansi secara teliti.', materiSaran: ['Perhitungan PDB, laju inflasi, pajak penghasilan, dan laporan keuangan akuntansi'] }
    ]
  },
  {
    id: 'sos_e',
    label: 'Sosiologi — Fase E (Kelas X SMA)',
    mapelKey: 'sos',
    rumpun: 'IPS & Humaniora',
    fase: 'E',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik memahami fungsi sosiologi sebagai ilmu yang mengkaji masyarakat secara kritis-analitis, identitas individu dalam interaksi sosial, tindakan dan hubungan sosial, lembaga sosial, serta ragam gejala sosial dan pengendaliannya.', materiSaran: ['Sosiologi sebagai ilmu, interaksi & tindakan sosial, lembaga sosial, serta gejala sosial'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik melakukan penelitian sosial sederhana di lingkungan sekolah/masyarakat (observasi, wawancara, angket), mengolah temuan dengan objektif, dan merumuskan rekomendasi sosial.', materiSaran: ['Merancang dan mempresentasikan laporan penelitian sosial sederhana'] }
    ]
  },
  {
    id: 'sos_f',
    label: 'Sosiologi — Fase F (Kelas XI & XII SMA · Pilihan)',
    mapelKey: 'sos',
    rumpun: 'IPS & Humaniora',
    fase: 'F',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik menganalisis kelompok sosial dan dinamika hubungannya, permasalahan sosial eksklusi/ketimpangan, konflik sosial dan resolusi kekerasan, integrasi dan kohesi sosial, perubahan sosial akibat globalisasi, serta pemberdayaan komunitas berbasis kearifan lokal.', materiSaran: ['Kelompok sosial, Konflik & Harmoni Sosial (XI); Perubahan Sosial, Globalisasi & Pemberdayaan Komunitas (XII)'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik merancang riset sosial-kultural serta menyusun aksi/rekomendasi pemberdayaan masyarakat atau resolusi konflik sosial yang menjunjung kesetaraan dan keadilan.', materiSaran: ['Proyek pemetaan sosial, mediasi konflik damai, dan evaluasi pemberdayaan komunitas'] }
    ]
  },
  {
    id: 'geo_e',
    label: 'Geografi — Fase E (Kelas X SMA)',
    mapelKey: 'geo',
    rumpun: 'IPS & Humaniora',
    fase: 'E',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik memahami konsep dasar ilmu geografi (10 konsep, prinsip, dan pendekatan geografi), dasar pemetaan/penginderaan jauh/SIG, serta fenomena dinamika litosfer, atmosfer, dan hidrosfer sebagai ruang hidup.', materiSaran: ['Konsep dasar geografi, peta & SIG dasar, serta dinamika litosfer, atmosfer, dan hidrosfer'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik mengimplementasikan keterampilan membaca dan menganalisis peta serta citra penginderaan jauh sederhana untuk menjelaskan fenomena geosfer dan mitigasi bencana lokal.', materiSaran: ['Membaca peta topografi/digital dan identifikasi kerawanan bencana wilayah'] }
    ]
  },
  {
    id: 'geo_f',
    label: 'Geografi — Fase F (Kelas XI & XII SMA · Pilihan)',
    mapelKey: 'geo',
    rumpun: 'IPS & Humaniora',
    fase: 'F',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik menganalisis posisi strategis Indonesia sebagai poros maritim dunia, sebaran flora-fauna, pengelolaan sumber daya alam berkelanjutan, dinamika kependudukan dan bonus demografi, keragaman budaya, mitigasi bencana, pengembangan wilayah desa-kota, dan kerja sama antarnegara.', materiSaran: ['Posisi Strategis & SDA Indonesia, Kependudukan & Mitigasi Bencana (XI); Tata Ruang Wilayah Desa-Kota & Negara Maju-Berkembang (XII)'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik memanfaatkan data geospasial dan SIG untuk menganalisis daya dukung lingkungan, tata ruang wilayah, serta ketangguhan masyarakat terhadap bencana.', materiSaran: ['Pemetaan tematik SIG/citra penginderaan jauh dan analisis tata ruang wilayah'] }
    ]
  },
  {
    id: 'sejl_f',
    label: 'Sejarah Tingkat Lanjut — Fase F (Kelas XI & XII SMA · Pilihan)',
    mapelKey: 'sejl',
    rumpun: 'IPS & Humaniora',
    fase: 'F',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik menganalisis secara mendalam keterkaitan peradaban besar dunia dan pengaruhnya bagi Nusantara, pemikiran pencerahan serta revolusi besar dunia, sejarah perang dunia, Perang Dingin, dekolonisasi Asia-Afrika, hingga dinamika geopolitik global abad ke-21.', materiSaran: ['Peradaban Dunia, Revolusi Besar, PD I-II (XI); Perang Dingin, Dekolonisasi Asia-Afrika & Geopolitik Kontemporer (XII)'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik menerapkan kritik sumber primer/sekunder dan menulis historiografi analitis-kritis dalam mengaitkan dinamika sejarah global dengan kepentingan nasional Indonesia.', materiSaran: ['Historiografi komparatif sejarah dunia dan diplomasi Indonesia'] }
    ]
  },
  {
    id: 'ant_f',
    label: 'Antropologi — Fase F (Kelas XI & XII SMA · Pilihan)',
    mapelKey: 'ant',
    rumpun: 'IPS & Humaniora',
    fase: 'F',
    regulasi: REGULASI_CP.umum,
    elemenList: [
      { elemen: 'Pemahaman Konsep', rumusanCp: 'Peserta didik menjelaskan ruang lingkup antropologi (biologis, arkeologi, linguistik, sosial budaya), prinsip emik/relativisme budaya, thick description, etnografi, kearifan lokal, dinamika perubahan budaya, serta strategi membangun kebinekaan di era digital.', materiSaran: ['Pengantar Antropologi & Etnografi (XI); Antropologi Sosial-Kultural, Perubahan Budaya & Kebinekaan Indonesia (XII)'] },
      { elemen: 'Keterampilan Proses', rumusanCp: 'Peserta didik melaksanakan kajian etnografi mini melalui observasi partisipatif dan wawancara mendalam terhadap fenomena budaya komunitas lokal secara etis tanpa etnosentrisme.', materiSaran: ['Penulisan deskripsi tebal (thick description) dari observasi budaya setempat'] }
    ]
  }
];

export const PRESET_IPS = [
  { key: 'ips-x', label: 'IPS Terpadu — Fase E (Kelas X · 8 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'IPS-X', namaMapel: 'Ilmu Pengetahuan Sosial (IPS)', fase: 'E', kelas: 'X', rombel: ['X-1', 'X-2', 'X-3'], jpPerMinggu: 8, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'ips_e', cadanganSem1: 16, cadanganSem2: 0 },

  { key: 'eko-x', label: 'Ekonomi — Fase E (Kelas X · 2 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'EKO-X', namaMapel: 'Ekonomi', fase: 'E', kelas: 'X', rombel: ['X-1', 'X-2', 'X-3'], jpPerMinggu: 2, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'eko_e', cadanganSem1: 4, cadanganSem2: 0 },
  { key: 'eko-xi', label: 'Ekonomi — Fase F (Kelas XI · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'EKO-XI', namaMapel: 'Ekonomi', fase: 'F', kelas: 'XI', rombel: ['XI-IPS1', 'XI-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'eko_f', cadanganSem1: 10, cadanganSem2: 0 },
  { key: 'eko-xii', label: 'Ekonomi — Fase F (Kelas XII · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'EKO-XII', namaMapel: 'Ekonomi', fase: 'F', kelas: 'XII', rombel: ['XII-IPS1', 'XII-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'eko_f', cadanganSem1: 10, cadanganSem2: 0 },

  { key: 'sos-x', label: 'Sosiologi — Fase E (Kelas X · 2 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'SOS-X', namaMapel: 'Sosiologi', fase: 'E', kelas: 'X', rombel: ['X-1', 'X-2', 'X-3'], jpPerMinggu: 2, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'sos_e', cadanganSem1: 4, cadanganSem2: 0 },
  { key: 'sos-xi', label: 'Sosiologi — Fase F (Kelas XI · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'SOS-XI', namaMapel: 'Sosiologi', fase: 'F', kelas: 'XI', rombel: ['XI-IPS1', 'XI-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'sos_f', cadanganSem1: 10, cadanganSem2: 0 },
  { key: 'sos-xii', label: 'Sosiologi — Fase F (Kelas XII · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'SOS-XII', namaMapel: 'Sosiologi', fase: 'F', kelas: 'XII', rombel: ['XII-IPS1', 'XII-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'sos_f', cadanganSem1: 10, cadanganSem2: 0 },

  { key: 'geo-x', label: 'Geografi — Fase E (Kelas X · 2 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'GEO-X', namaMapel: 'Geografi', fase: 'E', kelas: 'X', rombel: ['X-1', 'X-2', 'X-3'], jpPerMinggu: 2, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'geo_e', cadanganSem1: 4, cadanganSem2: 0 },
  { key: 'geo-xi', label: 'Geografi — Fase F (Kelas XI · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'GEO-XI', namaMapel: 'Geografi', fase: 'F', kelas: 'XI', rombel: ['XI-IPS1', 'XI-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'geo_f', cadanganSem1: 10, cadanganSem2: 0 },
  { key: 'geo-xii', label: 'Geografi — Fase F (Kelas XII · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'GEO-XII', namaMapel: 'Geografi', fase: 'F', kelas: 'XII', rombel: ['XII-IPS1', 'XII-IPS2'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'geo_f', cadanganSem1: 10, cadanganSem2: 0 },

  { key: 'sejl-xi', label: 'Sejarah Tingkat Lanjut — Fase F (Kelas XI · 5 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'SEJL-XI', namaMapel: 'Sejarah Tingkat Lanjut', fase: 'F', kelas: 'XI', rombel: ['XI-IPS1'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'sejl_f', cadanganSem1: 10, cadanganSem2: 0 },
  { key: 'sejl-xii', label: 'Sejarah Tingkat Lanjut — Fase F (Kelas XII · 5 JP)', rumpun: 'IPS & Humaniora', kodeMapel: 'SEJL-XII', namaMapel: 'Sejarah Tingkat Lanjut', fase: 'F', kelas: 'XII', rombel: ['XII-IPS1'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'sejl_f', cadanganSem1: 10, cadanganSem2: 0 },

  { key: 'ant-xi', label: 'Antropologi — Fase F (Kelas XI · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'ANT-XI', namaMapel: 'Antropologi', fase: 'F', kelas: 'XI', rombel: ['XI-SOS1'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'ant_f', cadanganSem1: 10, cadanganSem2: 0 },
  { key: 'ant-xii', label: 'Antropologi — Fase F (Kelas XII · 5 JP Pilihan)', rumpun: 'IPS & Humaniora', kodeMapel: 'ANT-XII', namaMapel: 'Antropologi', fase: 'F', kelas: 'XII', rombel: ['XII-SOS1'], jpPerMinggu: 5, menitPerJp: 45, kurikulum: 'Kurikulum Merdeka (BSKAP 046/H/KR/2025)', cpRefId: 'ant_f', cadanganSem1: 10, cadanganSem2: 0 }
];

export const TP_IPS = {
  'ips-x': [
    tp(1, 1, 'Tema 1: Sejarah Indonesia (Manusia, Ruang, dan Waktu)', 'Pemahaman Konsep',
      'Pengantar ilmu sejarah, berpikir diakronis-sinkronis, dan jalur rempah Nusantara', '10.1', 'menganalisis',
      'Peserta didik mampu menganalisis keterhubungan peristiwa masa lalu, kini, dan masa depan menggunakan cara berpikir sejarah.',
      36, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 1'),
    tp(1, 2, 'Tema 1: Penelitian Sejarah Lokal', 'Keterampilan Proses',
      'Langkah penelitian sejarah (heuristik, kritik sumber, interpretasi, historiografi)', '10.2', 'menyajikan',
      'Peserta didik mampu menyusun laporan penelitian sejarah lokal sederhana secara jujur dan objektif.',
      36, ['Kemandirian', 'Komunikasi'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 1'),
    tp(1, 3, 'Tema 2: Sosiologi — Individu dan Masyarakat', 'Pemahaman Konsep',
      'Fungsi sosiologi, tindakan sosial, interaksi, lembaga sosial, dan gejala sosial', '10.3', 'menganalisis',
      'Peserta didik mampu menganalisis ragam gejala dan peran lembaga sosial dalam menjaga keteraturan masyarakat.',
      36, ['Kewargaan', 'Penalaran Kritis'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 2'),
    tp(1, 4, 'Tema 2: Penelitian Sosial Sederhana', 'Keterampilan Proses',
      'Pengumpulan data sosial melalui observasi dan wawancara masyarakat sekitar', '10.4', 'melaksanakan',
      'Peserta didik mampu melaksanakan penyelidikan sosial sederhana terhadap fenomena remaja dan mempresentasikan temuannya.',
      36, ['Kolaborasi', 'Komunikasi'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 2'),
    tp(2, 1, 'Tema 3: Ilmu Ekonomi — Manusia dan Upaya Pemenuhan Kebutuhan', 'Pemahaman Konsep',
      'Kelangkaan, biaya peluang, sistem ekonomi, serta permintaan dan penawaran pasar', '10.5', 'menganalisis',
      'Peserta didik mampu menganalisis masalah kelangkaan ekonomi serta mekanisme terbentuknya harga keseimbangan pasar.',
      36, ['Penalaran Kritis', 'Kemandirian'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 3'),
    tp(2, 2, 'Tema 3: Literasi Keuangan dan Lembaga Jasa Keuangan', 'Keterampilan Proses',
      'Perbankan, lembaga nonbank, alat pembayaran digital, dan perencanaan anggaran pribadi', '10.6', 'merancang',
      'Peserta didik mampu merancang anggaran keuangan pribadi secara bijak dan waspada terhadap risiko transaksi digital.',
      36, ['Kemandirian', 'Penalaran Kritis'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 3'),
    tp(2, 3, 'Tema 4: Geografi — Fenomena Geosfer dalam Kehidupan', 'Pemahaman Konsep',
      'Konsep geografi, pengenalan peta-SIG, dan dinamika litosfer, atmosfer, serta hidrosfer', '10.7', 'menjelaskan',
      'Peserta didik mampu menjelaskan interaksi dinamika litosfer, atmosfer, dan hidrosfer terhadap kehidupan manusia.',
      36, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 4'),
    tp(2, 4, 'Tema 4: Pemetaan dan Mitigasi Bencana Wilayah', 'Keterampilan Proses',
      'Pemanfaatan citra/peta wilayah untuk identifikasi kerawanan dan mitigasi bencana', '10.8', 'menyajikan',
      'Peserta didik mampu membaca peta tematik dan menyajikan rencana kesiapsiagaan mitigasi bencana di lingkungan sekolah.',
      36, ['Kolaborasi', 'Kreativitas'], 'Buku IPS SMA Kelas X Kemendikbudristek Tema 4')
  ],

  'eko-x': [
    tp(1, 1, 'Bab 1: Konsep Dasar Ilmu Ekonomi & Kelangkaan', 'Pemahaman Konsep',
      'Kelangkaan, kebutuhan tidak terbatas, skala prioritas, dan biaya peluang', '10.1', 'menganalisis',
      'Peserta didik mampu menganalisis permasalahan kelangkaan serta menyusun skala prioritas dan menghitung biaya peluang.',
      18, ['Penalaran Kritis', 'Kemandirian'], 'Buku IPS Ekonomi SMA Kelas X Kemendikbudristek'),
    tp(1, 2, 'Bab 2: Kegiatan Ekonomi & Mekanisme Pasar', 'Pemahaman Konsep',
      'Pelaku ekonomi, hukum permintaan-penawaran, dan kurva keseimbangan pasar', '10.2', 'menghitung',
      'Peserta didik mampu menggambar dan menganalisis pergeseran kurva permintaan, penawaran, serta titik keseimbangan pasar.',
      18, ['Penalaran Kritis', 'Komunikasi'], 'Buku IPS Ekonomi SMA Kelas X Kemendikbudristek'),
    tp(2, 1, 'Bab 3: Lembaga Jasa Keuangan & OJK', 'Pemahaman Konsep',
      'Bank sentral, perbankan, industri keuangan nonbank, dan peran pengawasan OJK', '10.3', 'membedakan',
      'Peserta didik mampu membedakan fungsi bank sentral, bank umum, serta lembaga jasa keuangan konvensional dan syariah.',
      18, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS Ekonomi SMA Kelas X Kemendikbudristek'),
    tp(2, 2, 'Bab 4: Alat Pembayaran dan Literasi Keuangan Digital', 'Keterampilan Proses',
      'Pembayaran tunai-nontunai (QRIS), dompet digital, dan pengelolaan anggaran pelajar', '10.4', 'merancang',
      'Peserta didik mampu merancang perencanaan keuangan pribadi yang sehat dan aman dari risiko pinjaman daring ilegal.',
      18, ['Kemandirian', 'Penalaran Kritis'], 'Buku IPS Ekonomi SMA Kelas X Kemendikbudristek')
  ],

  'eko-xi': [
    tp(1, 1, 'Bab 1: Badan Usaha dalam Perekonomian', 'Pemahaman Konsep',
      'Peran BUMN, BUMD, BUMS, koperasi, dan penyusunan rencana usaha sederhana', '11.1', 'menganalisis',
      'Peserta didik mampu menganalisis karakteristik, kelebihan, dan peran BUMN, BUMS, serta koperasi dalam perekonomian Indonesia.',
      30, ['Penalaran Kritis', 'Kolaborasi'], 'Buku Ekonomi SMA Kelas XI Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Pendapatan Nasional dan Kesenjangan Ekonomi', 'Keterampilan Proses',
      'Konsep PDB/PNB, pendapatan per kapita, koefisien Gini, dan distribusi pendapatan', '11.2', 'menghitung',
      'Peserta didik mampu menghitung pendapatan nasional dengan tiga pendekatan serta mengevaluasi ketimpangan distribusi pendapatan.',
      30, ['Penalaran Kritis', 'Kewargaan'], 'Buku Ekonomi SMA Kelas XI Kemendikbudristek Bab 2'),
    tp(1, 3, 'Bab 3: Ketenagakerjaan dan Sistem Upah', 'Pemahaman Konsep',
      'Angkatan kerja, jenis pengangguran, peningkatan kualitas SDM, dan sistem pengupahan', '11.3', 'merumuskan',
      'Peserta didik mampu menganalisis masalah ketenagakerjaan Indonesia dan merumuskan upaya mengatasi pengangguran.',
      30, ['Penalaran Kritis', 'Kreativitas'], 'Buku Ekonomi SMA Kelas XI Kemendikbudristek Bab 3'),
    tp(2, 1, 'Bab 4: Indeks Harga, Inflasi, dan Teori Uang', 'Keterampilan Proses',
      'Perhitungan indeks harga konsumen, laju inflasi, permintaan-penawaran uang', '11.4', 'menghitung',
      'Peserta didik mampu menghitung laju inflasi menggunakan indeks harga serta menjelaskan dampaknya bagi daya beli masyarakat.',
      45, ['Penalaran Kritis', 'Kemandirian'], 'Buku Ekonomi SMA Kelas XI Kemendikbudristek Bab 4'),
    tp(2, 2, 'Bab 5: Kebijakan Moneter dan Kebijakan Fiskal', 'Pemahaman Konsep',
      'Instrumen kebijakan moneter Bank Indonesia dan kebijakan fiskal pemerintah (APBN)', '11.5', 'mengevaluasi',
      'Peserta didik mampu mengevaluasi efektivitas instrumen kebijakan moneter dan fiskal dalam menjaga stabilitas perekonomian.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Ekonomi SMA Kelas XI Kemendikbudristek Bab 5')
  ],

  'eko-xii': [
    tp(1, 1, 'Bab 1: Pertumbuhan Ekonomi dan Pembangunan Berkelanjutan', 'Pemahaman Konsep',
      'Indikator pertumbuhan ekonomi, pembangunan berkelanjutan (SDGs), dan ekonomi digital', '12.1', 'menganalisis',
      'Peserta didik mampu menganalisis perbedaan pertumbuhan serta pembangunan ekonomi dan menyusun indikator keberhasilan pembangunan.',
      30, ['Penalaran Kritis', 'Kewargaan'], 'Buku Ekonomi SMA Kelas XII Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Perdagangan dan Kerja Sama Ekonomi Internasional', 'Pemahaman Konsep',
      'Teori keunggulan komparatif, neraca pembayaran, kurs valas, dan perjanjian dagang global', '12.2', 'menghitung',
      'Peserta didik mampu menganalisis manfaat perdagangan internasional, kebijakan proteksi, serta menghitung transaksi nilai tukar.',
      30, ['Penalaran Kritis', 'Komunikasi'], 'Buku Ekonomi SMA Kelas XII Kemendikbudristek Bab 2'),
    tp(1, 3, 'Bab 3: APBN, APBD, dan Perpajakan', 'Keterampilan Proses',
      'Fungsi anggaran negara-daerah serta simulasi perhitungan PPh dan PPN', '12.3', 'menghitung',
      'Peserta didik mampu menganalisis struktur APBN/APBD dan menghitung kewajiban perpajakan (PPh, PBB, PPN) warga negara.',
      30, ['Kewargaan', 'Kemandirian'], 'Buku Ekonomi SMA Kelas XII Kemendikbudristek Bab 3'),
    tp(2, 1, 'Bab 4: Akuntansi sebagai Sistem Informasi & Siklus Jasa', 'Keterampilan Proses',
      'Persamaan dasar akuntansi, jurnal umum, buku besar, dan neraca saldo perusahaan jasa', '12.4', 'menyusun',
      'Peserta didik mampu mencatat transaksi ke dalam jurnal umum, memposting buku besar, hingga menyusun laporan keuangan perusahaan jasa.',
      40, ['Kemandirian', 'Penalaran Kritis'], 'Buku Ekonomi SMA Kelas XII Kemendikbudristek Bab 4'),
    tp(2, 2, 'Bab 5: Siklus Akuntansi Perusahaan Dagang & Kewirausahaan', 'Keterampilan Proses',
      'Jurnal khusus perusahaan dagang, harga pokok penjualan (HPP), dan laporan laba rugi', '12.5', 'menyusun',
      'Peserta didik mampu menghitung HPP dan menyusun laporan keuangan lengkap perusahaan dagang sebagai bekal literasi bisnis.',
      40, ['Kemandirian', 'Kreativitas'], 'Buku Ekonomi SMA Kelas XII Kemendikbudristek Bab 5')
  ],

  'sos-x': [
    tp(1, 1, 'Bab 1: Sosiologi sebagai Ilmu Kajian Masyarakat', 'Pemahaman Konsep',
      'Sejarah lahirnya sosiologi, objek kajian, ciri, serta fungsi ilmu sosiologi', '10.1', 'menjelaskan',
      'Peserta didik mampu menjelaskan hakikat dan fungsi sosiologi dalam mengkaji realitas kehidupan bermasyarakat.',
      18, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS Sosiologi SMA Kelas X Kemendikbudristek'),
    tp(1, 2, 'Bab 2: Individu, Kelompok, dan Hubungan Sosial', 'Pemahaman Konsep',
      'Syarat interaksi sosial, tindakan sosial, proses asosiatif-disosiatif, dan lembaga sosial', '10.2', 'menganalisis',
      'Peserta didik mampu menganalisis bentuk hubungan sosial serta fungsi lembaga sosial dalam membentuk keteraturan sosial.',
      18, ['Kolaborasi', 'Kewargaan'], 'Buku IPS Sosiologi SMA Kelas X Kemendikbudristek'),
    tp(2, 1, 'Bab 3: Ragam Gejala Sosial dalam Masyarakat', 'Pemahaman Konsep',
      'Nilai, norma sosial, sosialisasi, kepribadian, serta gejala penyimpangan remaja', '10.3', 'mengevaluasi',
      'Peserta didik mampu menganalisis ragam gejala sosial (perundungan, konsumerisme, intoleransi) beserta upaya pengendaliannya.',
      18, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS Sosiologi SMA Kelas X Kemendikbudristek'),
    tp(2, 2, 'Bab 4: Penelitian Sosial Sederhana', 'Keterampilan Proses',
      'Perumusan masalah, penyusunan angket/pedoman wawancara, pengolahan data, dan laporan', '10.4', 'melaksanakan',
      'Peserta didik mampu melaksanakan proyek penelitian sosial sederhana di lingkungan sekolah dan menyajikan hasilnya.',
      18, ['Kolaborasi', 'Komunikasi'], 'Buku IPS Sosiologi SMA Kelas X Kemendikbudristek')
  ],

  'sos-xi': [
    tp(1, 1, 'Bab 1: Kelompok Sosial', 'Pemahaman Konsep',
      'Dasar pembentukan kelompok sosial, klasifikasi paguyuban-patembayan, dan dinamika kelompok', '11.1', 'menganalisis',
      'Peserta didik mampu menganalisis faktor pembentuk serta dinamika hubungan antar-kelompok sosial dalam masyarakat.',
      45, ['Penalaran Kritis', 'Kolaborasi'], 'Buku Sosiologi SMA Kelas XI Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Permasalahan Sosial Akibat Pengelompokan Sosial', 'Keterampilan Proses',
      'Eksklusi sosial, kemiskinan, ketidakadilan gender, dan partikularisme kelompok', '11.2', 'menyelidiki',
      'Peserta didik mampu menyelidiki akar masalah ketimpangan atau eksklusi sosial di lingkungan sekitar dan merancang solusinya.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Sosiologi SMA Kelas XI Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Konflik Sosial, Kekerasan, dan Resolusinya', 'Pemahaman Konsep',
      'Faktor penyebab konflik sosial, analisis peta konflik, serta mediasi dan rekonsiliasi damai', '11.3', 'menganalisis',
      'Peserta didik mampu memetakan aktor, penyebab, dan eskalasi konflik sosial serta merumuskan strategi penanganan nir-kekerasan.',
      45, ['Kewargaan', 'Komunikasi'], 'Buku Sosiologi SMA Kelas XI Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Membangun Harmoni Sosial', 'Keterampilan Proses',
      'Prinsip integrasi, reintegrasi, kohesi sosial, dan proyek aksi harmoni keberagaman', '11.4', 'merancang',
      'Peserta didik mampu merancang dan mempresentasikan kampanye atau proyek sosial untuk memperkuat harmoni di masyarakat majemuk.',
      45, ['Kolaborasi', 'Kreativitas'], 'Buku Sosiologi SMA Kelas XI Kemendikbudristek Bab 4')
  ],

  'sos-xii': [
    tp(1, 1, 'Bab 1: Perubahan Sosial dalam Masyarakat', 'Pemahaman Konsep',
      'Bentuk, teori, faktor pendorong-penghambat, dan dampak perubahan sosial', '12.1', 'menganalisis',
      'Peserta didik mampu menganalisis bentuk perubahan sosial serta dampaknya terhadap pranata kehidupan masyarakat.',
      45, ['Penalaran Kritis', 'Kemandirian'], 'Buku Sosiologi SMA Kelas XII Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Globalisasi dan Masyarakat Digital', 'Pemahaman Konsep',
      'Gejala globalisasi, westernisasi, neokolonialisme budaya, dan tantangan era digital', '12.2', 'mengevaluasi',
      'Peserta didik mampu mengevaluasi peluang dan tantangan globalisasi serta menjaga jati diri budaya lokal di era digital.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Sosiologi SMA Kelas XII Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Ketimpangan Sosial di Era Globalisasi', 'Pemahaman Konsep',
      'Kesenjangan ekonomi-akses pendidikan serta upaya membangun keadilan sosial', '12.3', 'merumuskan',
      'Peserta didik mampu menganalisis faktor penyebab ketimpangan sosial dan merumuskan sikap kritis yang empatik.',
      40, ['Kewargaan', 'Penalaran Kritis'], 'Buku Sosiologi SMA Kelas XII Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Pemberdayaan Komunitas Berbasis Kearifan Lokal', 'Keterampilan Proses',
      'Tahapan pemberdayaan, penggalian kearifan lokal, serta evaluasi program aksi komunitas', '12.4', 'merancang',
      'Peserta didik mampu merancang proposal proyek pemberdayaan komunitas berbasis potensi kearifan lokal secara berkelanjutan.',
      40, ['Kolaborasi', 'Kreativitas'], 'Buku Sosiologi SMA Kelas XII Kemendikbudristek Bab 4')
  ],

  'geo-x': [
    tp(1, 1, 'Bab 1: Pengetahuan Dasar Geografi', 'Pemahaman Konsep',
      'Objek studi, 10 konsep esensial, 4 prinsip, dan 3 pendekatan geografi', '10.1', 'menjelaskan',
      'Peserta didik mampu menggunakan konsep, prinsip, dan pendekatan geografi untuk mengkaji fenomena wilayah sekitar.',
      18, ['Penalaran Kritis', 'Kemandirian'], 'Buku IPS Geografi SMA Kelas X Kemendikbudristek'),
    tp(1, 2, 'Bab 2: Peta, Penginderaan Jauh, dan Sistem Informasi Geografis (SIG)', 'Keterampilan Proses',
      'Komponen peta, skala, interpretasi citra satelit, dan pemanfaatan peta digital', '10.2', 'menggunakan',
      'Peserta didik mampu menggunakan peta dan citra penginderaan jauh sederhana untuk menyajikan informasi spasial suatu wilayah.',
      18, ['Penalaran Kritis', 'Komunikasi'], 'Buku IPS Geografi SMA Kelas X Kemendikbudristek'),
    tp(2, 1, 'Bab 3: Dinamika Litosfer dan Pengaruhnya terhadap Kehidupan', 'Pemahaman Konsep',
      'Tektonisme, vulkanisme, seisme, pelapukan tanah, dan mitigasi bencana geologi', '10.3', 'menganalisis',
      'Peserta didik mampu menganalisis proses dinamika litosfer serta langkah kesiapsiagaan menghadapi bencana gempa dan gunung api.',
      18, ['Penalaran Kritis', 'Kewargaan'], 'Buku IPS Geografi SMA Kelas X Kemendikbudristek'),
    tp(2, 2, 'Bab 4: Dinamika Atmosfer dan Hidrosfer', 'Pemahaman Konsep',
      'Unsur cuaca-iklim, klasifikasi iklim, siklus hidrologi, DAS, serta konservasi air', '10.4', 'menguraikan',
      'Peserta didik mampu menguraikan pengaruh dinamika atmosfer dan hidrosfer terhadap iklim lokal serta kesediaan sumber daya air.',
      18, ['Penalaran Kritis', 'Kreativitas'], 'Buku IPS Geografi SMA Kelas X Kemendikbudristek')
  ],

  'geo-xi': [
    tp(1, 1, 'Bab 1: Posisi Strategis Indonesia dan Sumber Daya Alam', 'Pemahaman Konsep',
      'Letak geografis-geologis Indonesia sebagai poros maritim serta klasifikasi dan konservasi SDA', '11.1', 'menganalisis',
      'Peserta didik mampu menganalisis potensi posisi strategis Indonesia dan pengelolaan SDA berkelanjutan ramah lingkungan.',
      45, ['Kewargaan', 'Penalaran Kritis'], 'Buku Geografi SMA Kelas XI Kemendikbudristek Bab 1-2'),
    tp(1, 2, 'Bab 2: Keragaman Hayati (Flora dan Fauna) Nusantara & Dunia', 'Pemahaman Konsep',
      'Faktor persebaran bioma dunia, zona Asiatis-Peralihan-Australis, serta konservasi', '11.2', 'mengklasifikasikan',
      'Peserta didik mampu mengklasifikasikan persebaran flora-fauna Indonesia serta menganalisis ancaman dan pelestariannya.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Geografi SMA Kelas XI Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Lingkungan Hidup dan Kependudukan (Bonus Demografi)', 'Pemahaman Konsep',
      'Dinamika pertumbuhan penduduk, piramida penduduk, kualitas SDM, dan daya dukung lingkungan', '11.3', 'menghitung',
      'Peserta didik mampu menghitung indikator kependudukan serta menganalisis peluang tantangan bonus demografi Indonesia.',
      45, ['Penalaran Kritis', 'Komunikasi'], 'Buku Geografi SMA Kelas XI Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Mitigasi dan Adaptasi Bencana Berbasis Geospasial', 'Keterampilan Proses',
      'Pemetaan kawasan rawan bencana, edukasi tanggap bencana, dan kearifan lokal mitigasi', '11.4', 'merancang',
      'Peserta didik mampu merancang peta evakuasi atau rencana aksi mitigasi bencana berbasis informasi geospasial daerahnya.',
      45, ['Kolaborasi', 'Kreativitas'], 'Buku Geografi SMA Kelas XI Kemendikbudristek Bab 4')
  ],

  'geo-xii': [
    tp(1, 1, 'Bab 1: Pengembangan Wilayah, Tata Ruang, dan Kebahagiaan Rakyat', 'Pemahaman Konsep',
      'Teori pusat pertumbuhan, tata ruang nasional-daerah (RTRW), dan indeks pembangunan wilayah', '12.1', 'menganalisis',
      'Peserta didik mampu menganalisis konsep wilayah, pusat pertumbuhan, serta keterkaitannya dengan tata ruang berkelanjutan.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Geografi SMA Kelas XII Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Pembangunan Wilayah, Revolusi Industri 4.0, dan Society 5.0', 'Keterampilan Proses',
      'Interaksi keruangan desa-kota dan pemanfaatan geospasial dalam perencanaan kota cerdas', '12.2', 'mengevaluasi',
      'Peserta didik mampu mengevaluasi dampak interaksi desa-kota serta memanfaatkan data SIG dalam analisis tata ruang modern.',
      45, ['Penalaran Kritis', 'Kreativitas'], 'Buku Geografi SMA Kelas XII Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Dinamika Kerja Sama Antarnegara', 'Pemahaman Konsep',
      'Karakteristik negara maju dan negara berkembang serta posisi strategis Indonesia', '12.3', 'membandingkan',
      'Peserta didik mampu membandingkan indikator negara maju-berkembang dan menganalisis peluang kerja sama ekonomi regional/global.',
      40, ['Kewargaan', 'Penalaran Kritis'], 'Buku Geografi SMA Kelas XII Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Proyek Geospasial Wilayah Berkelanjutan', 'Keterampilan Proses',
      'Penyusunan kajian tematik berbasis peta digital/SIG tentang potensi dan tantangan daerah', '12.4', 'menyajikan',
      'Peserta didik mampu menyusun dan menyajikan analisis spasial pengembangan potensi wilayah secara komprehensif.',
      40, ['Komunikasi', 'Kolaborasi'], 'Buku Geografi SMA Kelas XII Kemendikbudristek Bab 3')
  ],

  'sejl-xi': [
    tp(1, 1, 'Bab 1: Peradaban Besar Dunia dan Pengaruhnya di Nusantara', 'Pemahaman Konsep',
      'Peradaban lembah sungai Asia-Afrika, Yunani-Romawi, dan akulturasinya dengan peradaban awal Asia Tenggara', '11.1', 'menganalisis',
      'Peserta didik mampu menganalisis capaian peradaban kuno dunia dan menelusuri keterkaitannya dengan perkembangan budaya Nusantara.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XI Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Pemikiran Besar Dunia dan Revolusi Global', 'Pemahaman Konsep',
      'Renaissance, Aufklarung, Revolusi Industri, Revolusi Amerika-Prancis, serta pengaruhnya di Asia', '11.2', 'menelaah',
      'Peserta didik mampu menelaah lahirnya ideologi demokrasi, nasionalisme, dan ekonomi modern beserta gaungnya terhadap kesadaran kebangsaan.',
      45, ['Penalaran Kritis', 'Komunikasi'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XI Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Perang Dunia I, Krisis Ekonomi 1929, dan Perang Dunia II', 'Pemahaman Konsep',
      'Sebab-akibat PD I & II, kemunculan fasisme, serta perubahan peta politik Asia-Pasifik', '11.3', 'menganalisis',
      'Peserta didik mampu menganalisis sebab-akibat Perang Dunia I dan II serta dampak langsungnya bagi kemerdekaan bangsa-bangsa Asia.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XI Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Penelitian Historiografi Kritis Sejarah Dunia-Nasional', 'Keterampilan Proses',
      'Komparasi arsip kolonial dan perspektif nasional dalam penulisan sejarah analitis', '11.4', 'menyajikan',
      'Peserta didik mampu melakukan kritik ekstern-intern sumber sejarah dan menyajikan makalah historiografi yang objektif.',
      45, ['Kemandirian', 'Komunikasi'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XI Kemendikbudristek Bab 4')
  ],

  'sejl-xii': [
    tp(1, 1, 'Bab 1: Dekolonisasi Asia-Afrika dan Gerakan Non-Blok', 'Pemahaman Konsep',
      'Peran Indonesia pada Konferensi Asia-Afrika 1955 dan solidaritas kemerdekaan bangsa terjajah', '12.1', 'menganalisis',
      'Peserta didik mampu menganalisis gelombang dekolonisasi pasca-PD II dan peran kepemimpinan Indonesia dalam Gerakan Non-Blok.',
      45, ['Kewargaan', 'Penalaran Kritis'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XII Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Dinamika Perang Dingin (1947–1991)', 'Pemahaman Konsep',
      'Rivalitas blok Barat-Timur, perlombaan antariksa, konflik regional, dan berakhirnya Perang Dingin', '12.2', 'mengevaluasi',
      'Peserta didik mampu mengevaluasi dampak persaingan geopolitik Perang Dingin terhadap tatanan politik dan ekonomi Asia Tenggara.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XII Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Organisasi Regional, Global, dan Konflik Kontemporer', 'Pemahaman Konsep',
      'ASEAN, PBB, runtuhnya Apartheid, krisis Timur Tengah, dan diplomasi perdamaian dunia', '12.3', 'menganalisis',
      'Peserta didik mampu menganalisis peran organisasi internasional dan diplomasi aktif Indonesia dalam penyelesaian konflik global.',
      40, ['Kewargaan', 'Komunikasi'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XII Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Penulisan Sejarah Kontemporer dan Studi Kasus Geopolitik', 'Keterampilan Proses',
      'Rekonstruksi sejarah kontemporer abad ke-21 berbasis verifikasi sumber kredibel', '12.4', 'menyimpulkan',
      'Peserta didik mampu menyusun kajian sejarah kontemporer serta menyimpulkan pelajaran strategis bagi masa depan bangsa.',
      40, ['Penalaran Kritis', 'Komunikasi'], 'Buku Sejarah Tingkat Lanjut SMA Kelas XII Kemendikbudristek Bab 4')
  ],

  'ant-xi': [
    tp(1, 1, 'Bab 1: Pengantar Antropologi', 'Pemahaman Konsep',
      'Ruang lingkup cabang antropologi, konsep emik-etik, relativisme budaya, dan holistik', '11.1', 'menjelaskan',
      'Peserta didik mampu menjelaskan hakikat antropologi beserta prinsip relativisme budaya untuk menghindari sikap etnosentrisme.',
      45, ['Kewargaan', 'Penalaran Kritis'], 'Buku Antropologi SMA Kelas XI Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Metode Etnografi dalam Antropologi', 'Keterampilan Proses',
      'Observasi partisipatif, wawancara mendalam, catatan lapangan, dan thick description', '11.2', 'menerapkan',
      'Peserta didik mampu mempraktikkan pengumpulan data etnografis sederhana terhadap tradisi atau kelompok komunitas lokal.',
      45, ['Kolaborasi', 'Komunikasi'], 'Buku Antropologi SMA Kelas XI Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Kebudayaan dan Sistem Pengetahuan Tradisional', 'Pemahaman Konsep',
      'Unsur kebudayaan universal, bahasa, sistem kekerabatan, dan kearifan lokal Nusantara', '11.3', 'menganalisis',
      'Peserta didik mampu menganalisis keragaman tujuh unsur kebudayaan serta kearifan lokal dalam menjaga keharmonisan hidup.',
      45, ['Kewargaan', 'Penalaran Kritis'], 'Buku Antropologi SMA Kelas XI Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Kajian Etnografi Komunitas Sekitar', 'Keterampilan Proses',
      'Penyusunan laporan deskripsi tebal (thick description) secara etis dan menghargai informan', '11.4', 'menyajikan',
      'Peserta didik mampu menyusun dan menyajikan laporan etnografi mini tentang praktik budaya di lingkungan sekitar.',
      45, ['Komunikasi', 'Kreativitas'], 'Buku Antropologi SMA Kelas XI Kemendikbudristek Bab 4')
  ],

  'ant-xii': [
    tp(1, 1, 'Bab 1: Antropologi Sosial dan Antropologi Budaya Lanjutan', 'Pemahaman Konsep',
      'Perbedaan pendekatan antropologi sosial-budaya dalam membaca struktur dan simbol masyarakat', '12.1', 'membandingkan',
      'Peserta didik mampu membandingkan kajian struktur sosial dan makna simbolik budaya dalam masyarakat Indonesia kontemporer.',
      45, ['Penalaran Kritis', 'Kewargaan'], 'Buku Antropologi SMA Kelas XII Kemendikbudristek Bab 1'),
    tp(1, 2, 'Bab 2: Perubahan Kebudayaan dan Akulturasi di Era Global', 'Pemahaman Konsep',
      'Difusi, akulturasi, asimilasi, dan ketahanan budaya lokal di tengah budaya populer global', '12.2', 'menganalisis',
      'Peserta didik mampu menganalisis dinamika perubahan kebudayaan masyarakat Nusantara serta strategi pelestarian warisan budaya.',
      45, ['Penalaran Kritis', 'Kreativitas'], 'Buku Antropologi SMA Kelas XII Kemendikbudristek Bab 2'),
    tp(2, 1, 'Bab 3: Kebinekaan dan Multikulturalisme Indonesia', 'Pemahaman Konsep',
      'Pengelolaan identitas etnik-religius dan pencegahan stereotip/prasangka budaya', '12.3', 'mengevaluasi',
      'Peserta didik mampu mengevaluasi isu kebinekaan budaya dan merumuskan sikap dialogis antarbudaya yang berkeadilan.',
      40, ['Kewargaan', 'Kolaborasi'], 'Buku Antropologi SMA Kelas XII Kemendikbudristek Bab 3'),
    tp(2, 2, 'Bab 4: Kajian Etnografi Digital & Kebijakan Budaya Lokal', 'Keterampilan Proses',
      'Netnografi subkultur digital remaja serta dokumentasi pelestarian kearifan lokal', '12.4', 'merancang',
      'Peserta didik mampu merancang proyek dokumentasi etnografis budaya lokal atau subkultur digital secara bertanggung jawab.',
      40, ['Kreativitas', 'Komunikasi'], 'Buku Antropologi SMA Kelas XII Kemendikbudristek Bab 4')
  ]
};
