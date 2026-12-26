import { DEFAULT_META, TABLES } from './config.js';
import { PRESET_MAPEL } from './cpReferensi.js';
import { createPasswordRecord } from './crypto.js';
import { buildPresetBundle } from './presetBuilder.js';

function svgToDataUri(svg) {
  const encoded = typeof btoa === 'function'
    ? btoa(encodeURIComponent(svg).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))))
    : Buffer.from(svg, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${encoded}`;
}

const LOGO_INSTANSI = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#1e40af"/><circle cx="40" cy="40" r="30" fill="none" stroke="#bfdbfe" stroke-width="2"/><text x="40" y="47" font-family="Arial,sans-serif" font-size="22" font-weight="bold" fill="#ffffff" text-anchor="middle">DIK</text></svg>`
);

const LOGO_SEKOLAH = svgToDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#2563eb"/><path d="M40 16 62 28 40 40 18 28Z" fill="#ffffff"/><path d="M24 33v15c0 5 7 9 16 9s16-4 16-9V33" fill="none" stroke="#ffffff" stroke-width="3"/><text x="40" y="68" font-family="Arial,sans-serif" font-size="10" font-weight="bold" fill="#dbeafe" text-anchor="middle">SMAN 1</text></svg>`
);

export function buildDemoData() {
  const now = new Date().toISOString();
  const adminCreds = createPasswordRecord('admin123', 'demo-adm-salt');
  const paiCreds = createPasswordRecord('guru123', 'demo-pai-salt');
  const ppCreds = createPasswordRecord('guru123', 'demo-pp-salt');

  const base = {
    _meta: {
      ...DEFAULT_META,
      instansi: 'DINAS PENDIDIKAN PROVINSI',
      namaSekolah: 'SMA NEGERI 1 SUKAMAJU',
      npsn: '20212345',
      alamat: 'Jl. Pendidikan No. 12, Sukamaju 45123',
      website: 'https://sman1sukamaju.sch.id',
      email: 'info@sman1sukamaju.sch.id',
      telepon: '(021) 555-0142',
      tahunAjaran: '2025/2026',
      kotaTtd: 'Sukamaju',
      namaKepsek: 'Drs. Ahmad Fauzi, M.Pd.',
      nipKepsek: '196805121994031005',
      namaGuru: 'Siti Rahmawati, S.Pd.I.',
      nipGuru: '198703152010012008',
      logoInstansi: LOGO_INSTANSI,
      logoSekolah: LOGO_SEKOLAH,
      ukuranKertas: 'A4',
      orientasi: 'portrait',
      adminUsername: 'admin',
      adminNama: 'Administrator Sekolah',
      adminPasswordSalt: adminCreds.salt,
      adminPasswordHash: adminCreds.hash,
      adminIsDefaultPwd: 'true'
    },
    _ui: {
      activeMapelId: 'map-pai-x-demo',
      paperByModule: {},
      orientasiByModule: {},
      autoPpXZDone: true,
      ppCp2025Synced: true
    }
  };

  for (const table of TABLES) {
    base[table] = [];
  }

  base.guru.push(
    {
      id: '198703152010012008',
      username: '198703152010012008',
      nama: 'Siti Rahmawati, S.Pd.I.',
      nip: '198703152010012008',
      email: 'pai@sman1sukamaju.sch.id',
      telepon: '081234560001',
      passwordSalt: paiCreds.salt,
      passwordHash: paiCreds.hash,
      isDefaultPwd: 'true',
      status: 'Aktif',
      catatan: 'Guru Pendidikan Agama Islam dan Budi Pekerti (Fase E & F)',
      updatedAt: now,
      isDeleted: false
    },
    {
      id: '198508172011011004',
      username: '198508172011011004',
      nama: 'Budi Santoso, S.Pd.',
      nip: '198508172011011004',
      email: 'ppkn@sman1sukamaju.sch.id',
      telepon: '081234560002',
      passwordSalt: ppCreds.salt,
      passwordHash: ppCreds.hash,
      isDefaultPwd: 'true',
      status: 'Aktif',
      catatan: 'Guru Pendidikan Pancasila (Kelas X, XI, XII)',
      updatedAt: now,
      isDeleted: false
    }
  );

  const DEMO_KEYS = new Set(['pai-x', 'pai-xi', 'pai-xii', 'pp-x', 'pp-xi', 'pp-xii']);
  const starterPresets = PRESET_MAPEL.filter((p) => DEMO_KEYS.has(p.key));

  for (const preset of starterPresets) {
    const bundle = buildPresetBundle(preset, {
      tahunAjaran: '2025/2026',
      deterministicIds: true,
      now,
      kktpVaried: true
    });
    bundle.mapel.guruId = preset.key.startsWith('pai-') ? '198703152010012008' : '198508172011011004';
    base.mapel.push(bundle.mapel);
    for (const table of TABLES) {
      if (table !== 'mapel' && table !== 'guru' && Array.isArray(bundle[table])) {
        base[table].push(...bundle[table]);
      }
    }
  }

  // Simpan ringkasan mapel yang diampu langsung di kolom guru.mapelJson agar tersinkron ke database
  for (const g of base.guru) {
    const owned = base.mapel
      .filter((m) => !m.isDeleted && m.status !== 'Arsip' && m.guruId === g.id)
      .map((m) => ({
        id: m.id,
        kodeMapel: m.kodeMapel,
        namaMapel: m.namaMapel,
        fase: m.fase,
        kelas: m.kelas,
        jpPerMinggu: Number(m.jpPerMinggu) || 0,
        menitPerJp: Number(m.menitPerJp) || 45,
        kurikulum: m.kurikulum || 'Kurikulum Merdeka',
        daftarRombel: (() => {
          try { return JSON.parse(m.daftarRombelJson || '[]'); } catch { return []; }
        })(),
        status: m.status || 'Aktif'
      }));
    g.mapelJson = JSON.stringify(owned);
  }

  return base;
}
