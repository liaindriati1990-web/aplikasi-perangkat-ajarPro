import { BULAN_SEMESTER } from './config.js';
import { JENJANG_LIST, REGULASI_CP, RUMPUN_MAPEL } from './cp/shared.js';
import { CP_AGAMA, PRESET_AGAMA, TP_AGAMA } from './cp/agama.js';
import { CP_WAJIB, PRESET_WAJIB, TP_WAJIB } from './cp/wajibUmum.js';
import { CP_MIPA, PRESET_MIPA, TP_MIPA } from './cp/mipa.js';
import { CP_IPS, PRESET_IPS, TP_IPS } from './cp/ipsHumaniora.js';
import {
  CP_BAHASA_TEK_SENI,
  PRESET_BAHASA_TEK_SENI,
  TP_BAHASA_TEK_SENI
} from './cp/bahasaTeknologiSeni.js';
import { CP_SD, PRESET_SD, TP_SD } from './cp/sd.js';
import { CP_SMP, PRESET_SMP, TP_SMP } from './cp/smp.js';
import { CP_SMK, PRESET_SMK, TP_SMK } from './cp/smk.js';

export { JENJANG_LIST, REGULASI_CP, RUMPUN_MAPEL };

const tagSma = (arr) => arr.map((item) => ({ jenjang: 'SMA', ...item }));

export const CP_REFERENSI = [
  ...tagSma(CP_AGAMA),
  ...tagSma(CP_WAJIB),
  ...tagSma(CP_MIPA),
  ...tagSma(CP_IPS),
  ...tagSma(CP_BAHASA_TEK_SENI),
  ...CP_SD,
  ...CP_SMP,
  ...CP_SMK
];

export const PRESET_MAPEL = [
  ...tagSma(PRESET_WAJIB.filter((p) => p.kodeMapel.startsWith('PP-'))),
  ...tagSma(PRESET_AGAMA.filter((p) => p.kodeMapel.startsWith('PAI-'))),
  ...tagSma(PRESET_WAJIB.filter((p) => !p.kodeMapel.startsWith('PP-'))),
  ...tagSma(PRESET_MIPA),
  ...tagSma(PRESET_IPS),
  ...tagSma(PRESET_BAHASA_TEK_SENI),
  ...tagSma(PRESET_AGAMA.filter((p) => !p.kodeMapel.startsWith('PAI-'))),
  ...PRESET_SD,
  ...PRESET_SMP,
  ...PRESET_SMK
];

export const PAKET_TP_RESMI = {
  ...TP_AGAMA,
  ...TP_WAJIB,
  ...TP_MIPA,
  ...TP_IPS,
  ...TP_BAHASA_TEK_SENI,
  ...TP_SD,
  ...TP_SMP,
  ...TP_SMK
};

export const PRESET_KALENDER_SMA = {
  '2025/2026': {
    label: 'Kalender Pendidikan SMA TA 2025/2026',
    sem1: [
      { bulan: BULAN_SEMESTER[1][0], jumlahPekan: 4, pekanTidakEfektif: 2, keterangan: 'Libur kenaikan kelas & MPLS' },
      { bulan: BULAN_SEMESTER[1][1], jumlahPekan: 5, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][2], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Sumatif Tengah Semester (STS)' },
      { bulan: BULAN_SEMESTER[1][3], jumlahPekan: 5, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][4], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][5], jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'SAS, pengolahan rapor & libur semester' }
    ],
    sem2: [
      { bulan: BULAN_SEMESTER[2][0], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Libur awal tahun semester genap' },
      { bulan: BULAN_SEMESTER[2][1], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][2], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Perkiraan libur awal Ramadan & STS' },
      { bulan: BULAN_SEMESTER[2][3], jumlahPekan: 5, pekanTidakEfektif: 2, keterangan: 'Libur Hari Raya Idulfitri' },
      { bulan: BULAN_SEMESTER[2][4], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][5], jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'SAS, classmeeting & libur kenaikan kelas' }
    ],
    sem2XII: [
      { bulan: BULAN_SEMESTER[2][0], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Libur awal tahun semester genap' },
      { bulan: BULAN_SEMESTER[2][1], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][2], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Uji coba / Asesmen Tengah Semester' },
      { bulan: BULAN_SEMESTER[2][3], jumlahPekan: 5, pekanTidakEfektif: 3, keterangan: 'Libur Idulfitri & Ujian Sekolah Kelas XII' },
      { bulan: BULAN_SEMESTER[2][4], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Pengolahan nilai akhir & kelulusan' },
      { bulan: BULAN_SEMESTER[2][5], jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'Pasca kelulusan & libur akhir tahun' }
    ]
  },
  '2026/2027': {
    label: 'Kalender Pendidikan SMA TA 2026/2027',
    sem1: [
      { bulan: BULAN_SEMESTER[1][0], jumlahPekan: 4, pekanTidakEfektif: 2, keterangan: 'Libur kenaikan kelas & MPLS' },
      { bulan: BULAN_SEMESTER[1][1], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][2], jumlahPekan: 5, pekanTidakEfektif: 1, keterangan: 'Sumatif Tengah Semester (STS)' },
      { bulan: BULAN_SEMESTER[1][3], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][4], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[1][5], jumlahPekan: 5, pekanTidakEfektif: 3, keterangan: 'SAS, pengolahan rapor & libur semester' }
    ],
    sem2: [
      { bulan: BULAN_SEMESTER[2][0], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Libur awal tahun semester genap' },
      { bulan: BULAN_SEMESTER[2][1], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][2], jumlahPekan: 5, pekanTidakEfektif: 2, keterangan: 'Libur Idulfitri & STS' },
      { bulan: BULAN_SEMESTER[2][3], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Kegiatan tengah semester' },
      { bulan: BULAN_SEMESTER[2][4], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][5], jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'SAS, classmeeting & libur kenaikan kelas' }
    ],
    sem2XII: [
      { bulan: BULAN_SEMESTER[2][0], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Libur awal tahun semester genap' },
      { bulan: BULAN_SEMESTER[2][1], jumlahPekan: 4, pekanTidakEfektif: 0, keterangan: '' },
      { bulan: BULAN_SEMESTER[2][2], jumlahPekan: 5, pekanTidakEfektif: 2, keterangan: 'Libur Idulfitri & Uji Coba Ujian Sekolah' },
      { bulan: BULAN_SEMESTER[2][3], jumlahPekan: 4, pekanTidakEfektif: 1, keterangan: 'Asesmen Akhir Jenjang / Ujian Sekolah' },
      { bulan: BULAN_SEMESTER[2][4], jumlahPekan: 4, pekanTidakEfektif: 2, keterangan: 'Pengolahan nilai, kelulusan & libur sekolah' },
      { bulan: BULAN_SEMESTER[2][5], jumlahPekan: 4, pekanTidakEfektif: 3, keterangan: 'Pasca kelulusan & libur akhir tahun' }
    ]
  }
};

export function getCpTextByElemen(cpRefId, elemenName) {
  const group = CP_REFERENSI.find((g) => g.id === cpRefId);
  const found = group?.elemenList.find((e) => e.elemen === elemenName);
  return found?.rumusanCp || '';
}

export function getCpByFaseAndMapel(fase, mapelKey) {
  const f = String(fase || 'E').toUpperCase();
  return (
    CP_REFERENSI.find((g) => g.fase === f && g.mapelKey === mapelKey) ||
    CP_REFERENSI.find((g) => g.mapelKey === mapelKey) ||
    CP_REFERENSI.find((g) => g.id === 'bind_e') ||
    CP_REFERENSI[0]
  );
}

// Urutan spesifik ke umum agar mapel Tingkat Lanjut dan cabang agama tepat sasaran
const MAPEL_KEY_RULES = [
  { key: 'projek-ipas', codePrefix: 'pipas', match: /projek\s+(ilmu\s+pengetahuan\s+alam|ipas)/ },
  { key: 'pkk', codePrefix: 'pkk', match: /projek\s+kreatif|kewirausahaan.*smk|\bpkk\b/ },
  { key: 'tjkt', codePrefix: 'tjkt', match: /tjkt|tkj|teknik\s+jaringan\s+komputer/ },
  { key: 'pplg', codePrefix: 'pplg', match: /pplg|rpl|pengembangan\s+perangkat\s+lunak/ },
  { key: 'dkv', codePrefix: 'dkv', match: /dkv|desain\s+komunikasi\s+visual/ },
  { key: 'akl', codePrefix: 'akl', match: /akl|akuntansi/ },
  { key: 'mplb', codePrefix: 'mplb', match: /mplb|otkp|manajemen\s+perkantoran/ },
  { key: 'pm', codePrefix: 'pm', match: /pemasaran|bdp|bisnis\s+daring/ },
  { key: 'tkr', codePrefix: 'tkr', match: /tkr|tkro|kendaraan\s+ringan|otomotif/ },
  { key: 'kul', codePrefix: 'kul', match: /kuliner|tata\s+boga/ },
  { key: 'htl', codePrefix: 'htl', match: /perhotelan/ },
  { key: 'matl', codePrefix: 'matl', match: /matematika\s+(tingkat\s+)?lanjut/ },
  { key: 'bindl', codePrefix: 'bindl', match: /bahasa\s+indonesia\s+(tingkat\s+)?lanjut/ },
  { key: 'bingl', codePrefix: 'bingl', match: /bahasa\s+inggris\s+(tingkat\s+)?lanjut/ },
  { key: 'sejl', codePrefix: 'sejl', match: /sejarah\s+(tingkat\s+)?lanjut/ },
  { key: 'kka', codePrefix: 'kka', match: /koding|kecerdasan\s+artifisial/ },
  { key: 'pp', codePrefix: 'pp', match: /pancasila|ppkn|kewarganegaraan/ },
  { key: 'pakat', codePrefix: 'pakat', match: /agama\s+katolik/ },
  { key: 'pak', codePrefix: 'pak', match: /agama\s+kristen/ },
  { key: 'pah', codePrefix: 'pah', match: /agama\s+hindu/ },
  { key: 'pab', codePrefix: 'pab', match: /agama\s+buddha/ },
  { key: 'pakh', codePrefix: 'pakh', match: /agama\s+khonghucu/ },
  { key: 'pai', codePrefix: 'pai', match: /agama\s+islam|\bpai\b|\bpaibp\b/ },
  { key: 'bind', codePrefix: 'bind', match: /bahasa\s+indonesia/ },
  { key: 'bing', codePrefix: 'bing', match: /bahasa\s+inggris/ },
  { key: 'mat', codePrefix: 'mat', match: /matematika/ },
  { key: 'pjok', codePrefix: 'pjok', match: /pjok|jasmani|olahraga/ },
  { key: 'sej', codePrefix: 'sej', match: /sejarah/ },
  { key: 'fis', codePrefix: 'fis', match: /fisika/ },
  { key: 'kim', codePrefix: 'kim', match: /kimia/ },
  { key: 'bio', codePrefix: 'bio', match: /biologi/ },
  { key: 'ipa', codePrefix: 'ipa', match: /ilmu\s+pengetahuan\s+alam|\bipa\b|\bipas\b/ },
  { key: 'ipa', codePrefix: 'ipas', match: /\bipas\b/ },
  { key: 'eko', codePrefix: 'eko', match: /ekonomi/ },
  { key: 'sos', codePrefix: 'sos', match: /sosiologi/ },
  { key: 'geo', codePrefix: 'geo', match: /geografi/ },
  { key: 'ant', codePrefix: 'ant', match: /antropologi/ },
  { key: 'ips', codePrefix: 'ips', match: /ilmu\s+pengetahuan\s+sosial|\bips\b/ },
  { key: 'barb', codePrefix: 'barb', match: /bahasa\s+arab/ },
  { key: 'bjpn', codePrefix: 'bjpn', match: /bahasa\s+jepang/ },
  { key: 'bjrm', codePrefix: 'bjrm', match: /bahasa\s+jerman/ },
  { key: 'bind', codePrefix: 'bdaerah', match: /bahasa\s+(daerah|jawa|sunda|bali|madura|bugis|minang|mandarin|prancis|korea)/ },
  { key: 'inf', codePrefix: 'inf', match: /informatika|\btik\b|komputer/ },
  { key: 'srup', codePrefix: 'srup', match: /seni\s+rupa|seni\s+budaya/ },
  { key: 'smus', codePrefix: 'smus', match: /seni\s+musik/ },
  { key: 'star', codePrefix: 'star', match: /seni\s+tari/ },
  { key: 'stea', codePrefix: 'stea', match: /seni\s+teater/ },
  { key: 'pkwu', codePrefix: 'pkwu', match: /prakarya|kewirausahaan|pkwu/ }
];

export function detectMapelKey(mapel) {
  if (!mapel) return 'bind';
  const nama = String(mapel.namaMapel || '').toLowerCase();
  const kode = String(mapel.kodeMapel || '').toLowerCase().split('-')[0];
  const byCode = MAPEL_KEY_RULES.find((r) => kode === r.codePrefix);
  if (byCode) return byCode.key;
  const byName = MAPEL_KEY_RULES.find((r) => r.match.test(nama));
  // Gunakan fallback umum netral ('bind') agar mata pelajaran kustom/muatan lokal tidak salah jatuh ke PAI
  return byName ? byName.key : 'bind';
}

export function guessCpRefIdFromMapel(mapel) {
  if (!mapel) return 'bind_e';
  const mapelKey = detectMapelKey(mapel);
  const rawFase = String(mapel.fase || '').toUpperCase();
  const kelas = String(mapel.kelas || '').toUpperCase();
  const normFase = ['A', 'B', 'C', 'D', 'E', 'F'].includes(rawFase)
    ? rawFase
    : ['1', '2'].includes(kelas)
      ? 'A'
      : ['3', '4'].includes(kelas)
        ? 'B'
        : ['5', '6'].includes(kelas)
          ? 'C'
          : ['VII', 'VIII', 'IX'].includes(kelas)
            ? 'D'
            : kelas === 'X'
              ? 'E'
              : 'F';
  const exact = CP_REFERENSI.find((g) => g.mapelKey === mapelKey && g.fase === normFase);
  if (exact) return exact.id;
  // Fallback Fase A–D ke E bila mapel khusus belum tersedia di fase dasar
  const fallbackFase = ['A', 'B', 'C', 'D'].includes(normFase) ? 'E' : normFase;
  const near = CP_REFERENSI.find((g) => g.mapelKey === mapelKey && g.fase === fallbackFase);
  if (near) return near.id;
  const fallback = CP_REFERENSI.find((g) => g.mapelKey === mapelKey);
  return fallback?.id || 'bind_e';
}

export function guessPresetKeyFromMapel(mapel) {
  if (!mapel) return 'bind-x';
  const mapelKey = detectMapelKey(mapel);
  const kelas = String(mapel.kelas || '').toUpperCase();
  const rawFase = String(mapel.fase || '').toUpperCase();
  const exact = PRESET_MAPEL.find((p) => p.key.startsWith(`${mapelKey}-`) && p.kelas.toUpperCase() === kelas);
  if (exact) return exact.key;
  const byFase = PRESET_MAPEL.find((p) => p.key.startsWith(`${mapelKey}-`) && p.fase === rawFase);
  if (byFase) return byFase.key;
  const fallback = PRESET_MAPEL.find((p) => p.key.startsWith(`${mapelKey}-`));
  return fallback?.key || 'bind-x';
}
