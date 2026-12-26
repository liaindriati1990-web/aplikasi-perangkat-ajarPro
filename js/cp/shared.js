export const REGULASI_CP = {
  pai: 'Kepka BKPDM No. 020 Tahun 2026 (Pembaruan BSKAP No. 046/H/KR/2025)',
  pp: 'Keputusan Kepala BSKAP No. 046/H/KR/2025',
  umum: 'Keputusan Kepala BSKAP No. 046/H/KR/2025',
  smk: 'Keputusan Kepala BSKAP No. 046/H/KR/2025 Lampiran III (SMK/MAK)',
  kka: 'Permendikdasmen No. 13 Tahun 2025 & BSKAP No. 046/H/KR/2025'
};

export const JENJANG_LIST = [
  { id: 'SD', label: 'SD/MI (Fase A–C)' },
  { id: 'SMP', label: 'SMP/MTs (Fase D)' },
  { id: 'SMA', label: 'SMA/MA (Fase E–F)' },
  { id: 'SMK', label: 'SMK/MAK (Fase E–F)' }
];

export const RUMPUN_MAPEL = [
  'Pendidikan Agama',
  'Wajib Umum',
  'MIPA',
  'IPS & Humaniora',
  'Bahasa & Sastra',
  'Informatika & KKA',
  'Seni & PKWU',
  'SMK Kejuruan'
];

export const tp = (
  semester,
  urutan,
  bab,
  elemen,
  lingkupMateri,
  kodeTp,
  kko,
  rumusanTp,
  alokasiJp,
  dimensi,
  sumber
) => ({
  semester: String(semester),
  urutan,
  bab,
  elemen,
  lingkupMateri,
  kodeTp,
  kataKerjaOperasional: kko,
  rumusanTp,
  alokasiJp,
  dimensiProfil: dimensi,
  sumberReferensi: sumber
});
