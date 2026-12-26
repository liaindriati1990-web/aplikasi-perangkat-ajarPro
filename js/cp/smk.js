import { REGULASI_CP, tp } from './shared.js';

const REG_SMK = 'Keputusan Kepala BSKAP No. 046/H/KR/2025 Lampiran III (SMK/MAK)';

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

const SMK_PROGS = [
  {
    key: 'projek-ipas', prefix: 'PIPAS', nama: 'Projek Ilmu Pengetahuan Alam dan Sosial (IPAS)', onlyKelas: ['X'], jp: { X: 6 },
    cpE: [
      ['Makhluk Hidup dan Lingkungannya', 'Menjelaskan keterkaitan makhluk hidup dan ekosistem dengan isu lingkungan kerja dan keberlanjutan.'],
      ['Zat dan Perubahannya', 'Menganalisis sifat zat, perubahan fisika/kimia, dan penerapannya dalam bidang keahlian.'],
      ['Energi dan Perubahannya', 'Menerapkan konsep energi, usaha, dan efisiensi energi terbarukan dalam proyek vokasi.'],
      ['Bumi dan Antariksa', 'Mengidentifikasi fenomena geosfer, cuaca, iklim, dan mitigasi bencana lingkungan kerja.'],
      ['Keruangan dan Konektivitas Antarruang', 'Menganalisis interaksi wilayah, dinamika kependudukan, dan potensi ekonomi daerah.'],
      ['Interaksi Sosial dan Ekonomi', 'Merancang solusi berbasis riset kolaboratif terkait perilaku ekonomi dan kesejahteraan masyarakat.']
    ]
  },
  {
    key: 'pkk', prefix: 'PKK', nama: 'Projek Kreatif dan Kewirausahaan (PKK)', onlyKelas: ['XI', 'XII'], jp: { XI: 5, XII: 5 },
    cpF: [
      ['Kegiatan Produksi', 'Menyusun rencana produksi barang/jasa kejuruan, desain prototipe, pengendalian mutu, dan pengemasan standar industri.'],
      ['Kewirausahaan', 'Menganalisis peluang usaha, menghitung HPP/BEP, merancang model bisnis, pemasaran digital, dan laporan keuangan usaha.']
    ]
  },
  {
    key: 'tjkt', prefix: 'TJKT', nama: 'Teknik Jaringan Komputer dan Telekomunikasi (TJKT)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & Perkembangan Teknologi', 'Memahami proses bisnis, K3LH, dan perkembangan teknologi jaringan komputer serta telekomunikasi.'],
      ['Media & Jaringan Telekomunikasi', 'Mengenal prinsip dasar TCP/IP, media transmisi kabel/nirkabel, dan alat ukur jaringan.'],
      ['Instalasi Perangkat Jaringan', 'Mengoperasikan dan melakukan perakitan serta konfigurasi dasar perangkat jaringan lokal (LAN).']
    ],
    cpF: [
      ['Perencanaan & Pengalamatan Jaringan', 'Merancang topologi jaringan, subnetting VLSM, dan pengalamatan IPv4/IPv6 sesuai kebutuhan organisasi.'],
      ['Teknologi Jaringan Kabel & Nirkabel', 'Menginstalasi dan mengonfigurasi switch, router, VLAN, routing statis/dinamis, dan akses poin nirkabel.'],
      ['Keamanan & Administrasi Sistem Jaringan', 'Mengelola server layanan jaringan, firewall, VPN, monitoring, dan pemecahan masalah gangguan jaringan.']
    ]
  },
  {
    key: 'pplg', prefix: 'PPLG', nama: 'Pengembangan Perangkat Lunak dan Gim (PPLG)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & K3LH Perangkat Lunak', 'Memahami siklus hidup pengembangan perangkat lunak (SDLC), profesi IT, dan budaya kerja industri.'],
      ['Pemrograman Terstruktur', 'Menerapkan algoritma, struktur data dasar, HTML/CSS/JavaScript atau bahasa pemrograman dasar.'],
      ['Basis Data Dasar', 'Mengenal konsep basis data relasional, ERD, dan perintah SQL dasar untuk pengelolaan data.']
    ],
    cpF: [
      ['Pemrograman Web & Perangkat Bergerak', 'Membangun aplikasi web dan mobile responsif berbasis kerangka kerja modern serta integrasi REST API.'],
      ['Basis Data & Pengujian', 'Merancang basis data ternormalisasi, menerapkan keamanan query, serta melakukan pengujian perangkat lunak.'],
      ['Pengembangan Gim & Proyek Kolaboratif', 'Mengembangkan prototipe aplikasi/gim secara kolaboratif menggunakan version control (Git).']
    ]
  },
  {
    key: 'dkv', prefix: 'DKV', nama: 'Desain Komunikasi Visual (DKV)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Profesi & Proses Bisnis DKV', 'Memahami alur kerja industri kreatif, K3LH studio, dan etika hak kekayaan intelektual.'],
      ['Sketsa, Tipografi & Ilustrasi', 'Menerapkan teknik sketsa manual/digital, prinsip tipografi, dan tata letak dasar.'],
      ['Fotografi & Perangkat Lunak Desain', 'Mengoperasikan kamera dasar serta perangkat lunak grafis vektor dan raster.']
    ],
    cpF: [
      ['Identitas Visual & Branding', 'Merancang brief kreatif, logo, panduan merek (brand guideline), dan media promosi terpadu.'],
      ['Desain Publikasi & Kemasan', 'Memproduksi desain kemasan, layout publikasi cetak/digital, serta materi UI/UX dasar.'],
      ['Produksi Multimedia & Portofolio', 'Mengolah fotografi komersial, videografi/motion graphic singkat, dan kurasi portofolio siap kerja.']
    ]
  },
  {
    key: 'akl', prefix: 'AKL', nama: 'Akuntansi dan Keuangan Lembaga (AKL)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & Etika Profesi AKL', 'Memahami siklus akuntansi dasar, etika profesi akuntan, dan budaya kerja keuangan.'],
      ['Aplikasi Pengolah Angka (Spreadsheet)', 'Menggunakan fungsi logika, lookup, dan tabel keuangan pada lembar kerja digital.'],
      ['Akuntansi Perusahaan Jasa & Dagang Dasar', 'Mencatat bukti transaksi, jurnal umum, buku besar, dan neraca saldo sederhana.']
    ],
    cpF: [
      ['Akuntansi Keuangan & Perusahaan Manufaktur', 'Menyusun jurnal penyesuaian, laporan laba rugi, neraca, arus kas, dan perhitungan harga pokok produksi.'],
      ['Komputer Akuntansi & Perpajakan', 'Mengoperasikan aplikasi akuntansi komputer serta menghitung kewajiban perpajakan PPh dan PPN.'],
      ['Akuntansi Lembaga/Instansi Pemerintah', 'Mencatat transaksi keuangan desa/instansi pemerintah sesuai standar akuntansi pemerintahan.']
    ]
  },
  {
    key: 'mplb', prefix: 'MPLB', nama: 'Manajemen Perkantoran dan Layanan Bisnis (MPLB)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & Budaya Kerja MPLB', 'Memahami operasional kantor modern, pelayanan prima, dan K3LH perkantoran.'],
      ['Teknologi Perkantoran & Komunikasi', 'Mengoperasikan perangkat lunak perkantoran, surat elektronik, dan komunikasi bisnis efektif.'],
      ['Kearsipan & Dokumen Dasar', 'Menerapkan pengelolaan dokumen fisik dan digital secara sistematis.']
    ],
    cpF: [
      ['Pengelolaan Administrasi & Kearsipan Digital', 'Mengelola surat masuk/keluar, agenda pimpinan, jadwal rapat, dan sistem kearsipan elektronik.'],
      ['Pengelolaan Keuangan & Sarana Prasarana', 'Mengelola kas kecil, pengadaan ATK/aset kantor, serta pemeliharaan sarana bisnis.'],
      ['Layanan Pelanggan & Hubungan Masyarakat', 'Menangani keluhan pelanggan, layanan bisnis profesional, dan publikasi organisasi.']
    ]
  },
  {
    key: 'pm', prefix: 'PM', nama: 'Pemasaran', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & Konsep Pemasaran', 'Memahami perkembangan ritel modern, bauran pemasaran (4P/7P), dan perilaku konsumen.'],
      ['Pelayanan Prima & Komunikasi Bisnis', 'Menerapkan teknik negosiasi, komunikasi persuasif, dan pelayanan pelanggan profesional.'],
      ['Dasar Pemasaran Digital', 'Mengenal konten media sosial, katalog digital, dan transaksi niaga elektronik.']
    ],
    cpF: [
      ['Strategi & Riset Pemasaran', 'Melakukan riset pasar sederhana, segmentasi pelanggan, serta menyusun rencana pemasaran.'],
      ['Digital Marketing & E-Commerce', 'Mengelola toko daring, konten promosi kreatif, copywriting, dan analitik media sosial.'],
      ['Pengelolaan Bisnis Ritel & Kasir', 'Mengelola penataan produk (visual merchandising), stok barang, dan operasional POS.']
    ]
  },
  {
    key: 'tkr', prefix: 'TKR', nama: 'Teknik Kendaraan Ringan (TKR)', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis & K3LH Otomotif', 'Menerapkan prosedur keselamatan kerja bengkel, 5R, serta memahami proses bisnis industri otomotif.'],
      ['Alat Ukur & Perawatan Dasar', 'Menggunakan alat tangan, alat ukur mekanik/elektrik, dan membaca gambar teknik otomotif.'],
      ['Dasar Mesin, Kelistrikan & Sasis', 'Memahami prinsip kerja motor bakar, rangkaian kelistrikan dasar, dan komponen sasis.']
    ],
    cpF: [
      ['Perawatan & Perbaikan Mesin', 'Melakukan tune-up, pemeriksaan sistem pelumasan, pendinginan, dan bahan bakar injeksi (EFI).'],
      ['Perawatan Sasis & Pemindah Tenaga', 'Memeriksa dan memperbaiki sistem rem, kemudi, suspensi, kopling, dan transmisi.'],
      ['Kelistrikan & AC Kendaraan Ringan', 'Mendiagnosis sistem starter, pengisian, penerangan, pengapian, dan AC kendaraan ringan.']
    ]
  },
  {
    key: 'kul', prefix: 'KUL', nama: 'Kuliner', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis, Sanitasi & K3LH Dapur', 'Menerapkan higiene sanitasi pangan, keselamatan kerja dapur, dan etika profesi juru masak.'],
      ['Pengetahuan Bahan & Teknik Dasar Memasak', 'Mengidentifikasi bahan makanan, potongan sayuran, kaldu dasar, dan teknik pengolahan panas basah/kering.'],
      ['Dasar Penyajian & Pelayanan Makanan', 'Menata hidangan sederhana sesuai standar kebersihan dan estetika dasar.']
    ],
    cpF: [
      ['Pengolahan Makanan Indonesia & Kontinental', 'Memproduksi hidangan pembuka, utama, dan penutup nusantara maupun kontinental sesuai resep standar.'],
      ['Pastry, Bakery & Plating Kreatif', 'Mengolah produk roti, kue, dessert, serta teknik penataan hidangan (plating) modern.'],
      ['Perhitungan Harga Pokok & Pengelolaan Dapur', 'Menghitung food cost, merencanakan menu produksi, dan menjaga standar mutu pelayanan.']
    ]
  },
  {
    key: 'htl', prefix: 'HTL', nama: 'Perhotelan', jp: { X: 12, XI: 14, XII: 14 },
    cpE: [
      ['Proses Bisnis Industri Perhotelan', 'Memahami struktur organisasi hotel, layanan keramahtamahan, K3LH, dan standar penampilan (grooming).'],
      ['Komunikasi & Pelayanan Prima', 'Menerapkan komunikasi efektif lintas budaya (Indonesia & Inggris dasar) dan penanganan tamu awal.'],
      ['Operasional Dasar Tata Graha & Kantor Depan', 'Mengenal peralatan kebersihan hotel dan alur reservasi kamar sederhana.']
    ],
    cpF: [
      ['Front Office (Kantor Depan)', 'Melaksanakan layanan reservasi, check-in, check-out, layanan telepon, dan administrasi tamu.'],
      ['Housekeeping (Tata Graha)', 'Melaksanakan pembersihan kamar tamu, public area, penataan tempat tidur (making bed), dan linen.'],
      ['Laundry & Layanan Makanan Minuman Dasar', 'Menangani layanan pencucian pakaian tamu serta tata hidang dasar sesuai SOP industri perhotelan.']
    ]
  }
];

const KKO_SEQ = ['mengidentifikasi', 'menjelaskan', 'menerapkan', 'menganalisis', 'menerapkan', 'menganalisis', 'mengevaluasi', 'merancang'];
const DIM_SEQ = [
  ['Penalaran Kritis', 'Kemandirian'],
  ['Komunikasi', 'Kolaborasi'],
  ['Kreativitas', 'Kemandirian'],
  ['Penalaran Kritis', 'Kesehatan'],
  ['Kolaborasi', 'Komunikasi'],
  ['Kreativitas', 'Penalaran Kritis'],
  ['Kemandirian', 'Kewargaan'],
  ['Kreativitas', 'Kolaborasi']
];

export const CP_SMK = [];
export const PRESET_SMK = [];
export const TP_SMK = {};

for (const prog of SMK_PROGS) {
  const cpRefE = prog.cpE ? `smk_${prog.key}_e` : null;
  const cpRefF = prog.cpF ? `smk_${prog.key}_f` : null;

  if (cpRefE) {
    CP_SMK.push({
      id: cpRefE,
      label: `${prog.nama} — SMK Fase E (Kelas X)`,
      mapelKey: prog.key,
      jenjang: 'SMK',
      rumpun: 'SMK Kejuruan',
      fase: 'E',
      regulasi: REG_SMK,
      elemenList: prog.cpE.map(([elemen, rumusanCp]) => ({ elemen, rumusanCp, materiSaran: [elemen] }))
    });
  }
  if (cpRefF) {
    CP_SMK.push({
      id: cpRefF,
      label: `${prog.nama} — SMK Fase F (Kelas XI–XII)`,
      mapelKey: prog.key,
      jenjang: 'SMK',
      rumpun: 'SMK Kejuruan',
      fase: 'F',
      regulasi: REG_SMK,
      elemenList: prog.cpF.map(([elemen, rumusanCp]) => ({ elemen, rumusanCp, materiSaran: [elemen] }))
    });
  }

  const targetKelas = prog.onlyKelas || ['X', 'XI', 'XII'];
  for (const kelas of targetKelas) {
    const fase = kelas === 'X' ? 'E' : 'F';
    const cpRefId = fase === 'E' ? cpRefE : cpRefF;
    const elemSrc = fase === 'E' ? prog.cpE : prog.cpF;
    if (!cpRefId || !elemSrc?.length) continue;

    const key = `${prog.key}-smk-${kelas.toLowerCase()}`;
    const kodeMapel = `${prog.prefix}-SMK${kelas}`;
    const jp = prog.jp[kelas] || 12;

    PRESET_SMK.push({
      key,
      jenjang: 'SMK',
      label: `${prog.nama} — SMK Kelas ${kelas} (Fase ${fase})`,
      rumpun: 'SMK Kejuruan',
      kodeMapel,
      namaMapel: prog.nama,
      fase,
      kelas,
      rombel: [`${kelas} ${prog.prefix} 1`, `${kelas} ${prog.prefix} 2`],
      jpPerMinggu: jp,
      menitPerJp: 45,
      kurikulum: 'Kurikulum Merdeka SMK (BSKAP 046/H/KR/2025 Lamp. III)',
      cpRefId,
      cadanganSem1: Math.min(8, Math.round(jp * 0.5)),
      cadanganSem2: kelas === 'XII' ? 0 : Math.min(6, Math.round(jp * 0.35))
    });

    const rows = [];
    for (let i = 0; i < 8; i++) {
      const sem = i < 4 ? 1 : 2;
      const [elemen] = elemSrc[i % elemSrc.length];
      const kko = KKO_SEQ[i];
      const unitLabel =
        kelas === 'XII' && i >= 4
          ? `Proyek / Uji Kompetensi ${elemen}`
          : i < 4
            ? `Dasar & Praktik ${elemen}`
            : `Implementasi Industri ${elemen}`;
      rows.push([
        sem,
        `Unit ${i + 1}: ${unitLabel}`,
        elemen,
        unitLabel,
        kko,
        `Peserta didik mampu ${kko} ${unitLabel.toLowerCase()} sesuai standar operasional prosedur (SOP) dunia kerja dan K3LH Fase ${fase} Kelas ${kelas}.`,
        Math.max(4, Math.round(jp * 3.5)),
        DIM_SEQ[i]
      ]);
    }
    TP_SMK[key] = mkTpSet(prog.prefix, kelas, `BSKAP 046/H/KR/2025 Lamp. III — ${prog.nama} Kelas ${kelas}`, rows);
  }
}
