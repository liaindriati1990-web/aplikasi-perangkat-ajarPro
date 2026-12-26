import { APP, DEFAULT_META, META_KEYS, SCHEMA, SYNC_TABLES, TABLES } from './config.js';
import { PRESET_MAPEL } from './cpReferensi.js';
import { createPasswordRecord } from './crypto.js';
import { buildDemoData } from './demoData.js';
import {
  getStorageEstimate,
  idbGet,
  idbSet,
  isIndexedDbAvailable,
  requestPersistentStorage
} from './idbStorage.js';
import { buildPresetBundle } from './presetBuilder.js';

const META_TS_STORAGE_KEY = 'perangkatajar_meta_ts_v1';
const GAS_TOKEN_STORAGE_KEY = 'perangkatajar_gas_token_v1';
const AUTH_SESSION_STORAGE_KEY = 'perangkatajar_auth_session_v1';
const SERVER_URL_STORAGE_KEY = 'perangkatajar_server_url_v1';
const IDB_MARKER_VALUE = '__IDB_ONLY__';
const TOMBSTONE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
let lastStateBytes = 0;
let storageEngine = 'localStorage'; // 'localStorage' | 'indexedDB+localStorage' | 'indexedDB'

export function getSavedServerUrl() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = String(localStorage.getItem(SERVER_URL_STORAGE_KEY) || '').trim();
      if (saved && /^https:\/\/script\.google\.com\//i.test(saved)) return saved;
    }
  } catch {
    // Abaikan
  }
  const def = String(APP.defaultGasUrl || '').trim();
  return /^https:\/\/script\.google\.com\//i.test(def) ? def : '';
}

export function setSavedServerUrl(url) {
  const clean = String(url || '').trim();
  try {
    if (typeof localStorage !== 'undefined') {
      if (clean && /^https:\/\/script\.google\.com\//i.test(clean)) {
        localStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
      } else if (!clean) {
        localStorage.removeItem(SERVER_URL_STORAGE_KEY);
      }
    }
  } catch {
    // Abaikan
  }
  return clean;
}

let state = createEmptyState();
const listeners = new Set();
let saveTimer = null;
let savePending = false;
let saveStatusCb = null;
let quotaErrorCb = null;
let batchDepth = 0;
let batchReason = null;
let authSession = null;

function createEmptyState() {
  const base = {
    _meta: { ...DEFAULT_META },
    _ui: {
      activeMapelId: '',
      sidebarCollapsed: false,
      sidebarAutoHide: false,
      previewWide: false,
      themeId: 'biru-akademik',
      uiDensity: 'nyaman',
      paperByModule: {},
      orientasiByModule: {},
      autoPpXZDone: true,
      ppCp2025Synced: true
    }
  };
  for (const table of TABLES) {
    base[table] = [];
  }
  return base;
}

export function parseBool(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    return clean === 'true' || clean === '1';
  }
  return false;
}

export function uid(prefix = 'id') {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${ts}-${rand}`;
}

export function parseJson(str, fallback = null) {
  if (str === null || str === undefined || str === '') return fallback;
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function toJson(value) {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return '[]';
  }
}

export function setStoreHandlers({ onSaveStatus, onQuotaError } = {}) {
  saveStatusCb = onSaveStatus || null;
  quotaErrorCb = onQuotaError || null;
}

function sanitizeRecord(table, obj = {}) {
  const cols = SCHEMA[table];
  const record = {};
  for (const col of cols) {
    if (col === 'id') {
      record.id = String(obj.id || uid(table.slice(0, 3)));
    } else if (col === 'updatedAt') {
      record.updatedAt = obj.updatedAt || new Date().toISOString();
    } else if (col === 'isDeleted') {
      record.isDeleted = parseBool(obj.isDeleted);
    } else if (col === 'isHots') {
      record.isHots = parseBool(obj.isHots);
    } else if (obj[col] !== undefined && obj[col] !== null) {
      record[col] = obj[col];
    } else {
      record[col] = '';
    }
  }
  return record;
}

function readStoredAuthSession() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistAuthSession(ses) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!ses) {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(ses));
    }
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }
}

export function getAuthSession() {
  if (!authSession) {
    authSession = readStoredAuthSession();
  }
  if (!authSession) return null;

  if (authSession.role === 'admin') {
    const expectedSalt = String(state._meta?.adminPasswordSalt || '');
    if (expectedSalt && authSession.salt && authSession.salt !== expectedSalt) {
      authSession = null;
      persistAuthSession(null);
      return null;
    }
    return authSession;
  }

  if (authSession.role === 'guru') {
    const guru = (state.guru || []).find((g) => !g.isDeleted && g.id === authSession.guruId);
    if (!guru || guru.status === 'Nonaktif') {
      authSession = null;
      persistAuthSession(null);
      return null;
    }
    if (guru.passwordSalt && authSession.salt && guru.passwordSalt !== authSession.salt) {
      authSession = null;
      persistAuthSession(null);
      return null;
    }
    return {
      ...authSession,
      nama: guru.nama || authSession.nama,
      nip: guru.nip || '',
      username: guru.username || authSession.username
    };
  }

  return null;
}

export function setAuthSession(ses, { silent = false } = {}) {
  authSession = ses || null;
  persistAuthSession(authSession);
  ensureActiveMapel();
  if (!silent) {
    for (const fn of listeners) {
      try {
        fn(state, 'auth');
      } catch (err) {
        console.error('Kesalahan listener auth:', err);
      }
    }
  }
  return getAuthSession();
}

export function getMapelsForSession(targetState = state) {
  const ses = getAuthSession();
  const all = (targetState.mapel || []).filter((m) => !parseBool(m.isDeleted));
  if (ses && ses.role === 'guru') {
    return all.filter((m) => String(m.guruId || '') === String(ses.guruId));
  }
  return all;
}

export function getEffectiveMeta(mapelOrId = null, customState = null) {
  const st = customState || state;
  const meta = { ...DEFAULT_META, ...(st._meta || {}) };
  let targetMapel = null;
  if (mapelOrId && typeof mapelOrId === 'object') {
    targetMapel = mapelOrId;
  } else {
    const mId = mapelOrId || st._ui?.activeMapelId || '';
    targetMapel = (st.mapel || []).find((m) => !parseBool(m.isDeleted) && m.id === mId) || null;
  }

  const ses = getAuthSession();
  const gurus = (st.guru || []).filter((g) => !parseBool(g.isDeleted));
  let assignedGuru = targetMapel?.guruId
    ? gurus.find((g) => g.id === targetMapel.guruId) || null
    : null;

  if (!assignedGuru && ses?.role === 'guru') {
    assignedGuru = gurus.find((g) => g.id === ses.guruId) || null;
  }

  if (assignedGuru) {
    meta.namaGuru = assignedGuru.nama || meta.namaGuru;
    meta.nipGuru = assignedGuru.nip || '';
  } else if (ses?.role === 'guru' && ses.nama) {
    meta.namaGuru = ses.nama;
    meta.nipGuru = ses.nip || '';
  }

  return meta;
}

function dedupeRowsById(rows) {
  const map = new Map();
  const order = [];
  for (const row of rows || []) {
    if (!row || !row.id) continue;
    const id = String(row.id);
    if (!map.has(id)) {
      map.set(id, row);
      order.push(id);
      continue;
    }
    const cur = map.get(id);
    const tCur = Date.parse(String(cur.updatedAt || '')) || 0;
    const tNext = Date.parse(String(row.updatedAt || '')) || 0;
    const nextDel = parseBool(row.isDeleted);
    const curDel = parseBool(cur.isDeleted);
    if (tNext > tCur || (tNext === tCur && nextDel && !curDel)) {
      map.set(id, row);
    }
  }
  return order.map((id) => map.get(id));
}

function ensureAuthSeeded(targetState, { allowSeedGurus = true } = {}) {
  let modified = false;
  const now = new Date().toISOString();
  const m = targetState._meta;

  if (!targetState._ui || typeof targetState._ui !== 'object') {
    targetState._ui = {};
  }

  if (!m.adminPasswordHash || !m.adminPasswordSalt) {
    const admCred = createPasswordRecord('admin123', 'demo-adm-salt');
    m.adminUsername = m.adminUsername || 'admin';
    m.adminNama = m.adminNama || 'Administrator Sekolah';
    m.adminPasswordSalt = admCred.salt;
    m.adminPasswordHash = admCred.hash;
    m.adminIsDefaultPwd = m.adminIsDefaultPwd || 'true';
    modified = true;
  }

  if (!Array.isArray(targetState.guru)) {
    targetState.guru = [];
    modified = true;
  }

  const dedupedGurus = dedupeRowsById(targetState.guru);
  if (dedupedGurus.length !== targetState.guru.length) {
    targetState.guru = dedupedGurus;
    modified = true;
  }

  const hasAnyGuruRecord = targetState.guru.length > 0;
  const alreadySeededOrSynced = Boolean(targetState._ui.demoGurusSeededOnce);
  const activeMapels = (targetState.mapel || []).filter((mp) => !parseBool(mp.isDeleted));

  // Jangan pernah menghidupkan kembali akun guru demo/migrasi jika:
  // - sedang menerapkan data dari database server (allowSeedGurus = false),
  // - tabel guru sudah pernah berisi data/tombstone isDeleted: true, atau
  // - proses seed/sync awal sudah pernah dilakukan sebelumnya.
  if (allowSeedGurus && !hasAnyGuruRecord && !alreadySeededOrSynced && activeMapels.length) {
    const hasDemoIds = activeMapels.some((mp) => /^map-(pai|pp)-x(i{0,2})?-demo$/.test(mp.id));
    if (hasDemoIds) {
      const paiCred = createPasswordRecord('guru123', 'demo-pai-salt');
      const ppCred = createPasswordRecord('guru123', 'demo-pp-salt');
      targetState.guru.push(
        sanitizeRecord('guru', {
          id: 'guru-pai-demo',
          username: 'guru.pai',
          nama: 'Siti Rahmawati, S.Pd.I.',
          nip: '198703152010012008',
          email: 'pai@sman1sukamaju.sch.id',
          telepon: '081234560001',
          passwordSalt: paiCred.salt,
          passwordHash: paiCred.hash,
          isDefaultPwd: 'true',
          status: 'Aktif',
          catatan: 'Guru Pendidikan Agama Islam dan Budi Pekerti',
          updatedAt: now,
          isDeleted: false
        }),
        sanitizeRecord('guru', {
          id: 'guru-pp-demo',
          username: 'guru.pp',
          nama: 'Budi Santoso, S.Pd.',
          nip: '198508172011011004',
          email: 'ppkn@sman1sukamaju.sch.id',
          telepon: '081234560002',
          passwordSalt: ppCred.salt,
          passwordHash: ppCred.hash,
          isDefaultPwd: 'true',
          status: 'Aktif',
          catatan: 'Guru Pendidikan Pancasila',
          updatedAt: now,
          isDeleted: false
        })
      );
      activeMapels.forEach((mp) => {
        if (!mp.guruId) {
          if (/^map-pai-/.test(mp.id) || /agama islam/i.test(mp.namaMapel || '')) {
            mp.guruId = 'guru-pai-demo';
          } else {
            mp.guruId = 'guru-pp-demo';
          }
        }
      });
      targetState._ui.demoGurusSeededOnce = true;
      modified = true;
    } else {
      const guruNama = String(m.namaGuru || '').trim() || 'Guru Mata Pelajaran';
      const baseUser = guruNama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 18) || 'guru1';
      const cred = createPasswordRecord('guru123');
      const gId = 'guru-migrasi-1';
      targetState.guru.push(
        sanitizeRecord('guru', {
          id: gId,
          username: baseUser === (m.adminUsername || 'admin') ? 'guru1' : baseUser,
          nama: guruNama,
          nip: m.nipGuru || '',
          email: m.email || '',
          telepon: '',
          passwordSalt: cred.salt,
          passwordHash: cred.hash,
          isDefaultPwd: 'true',
          status: 'Aktif',
          catatan: 'Akun guru hasil migrasi otomatis data sebelumnya',
          updatedAt: now,
          isDeleted: false
        })
      );
      activeMapels.forEach((mp) => {
        if (!mp.guruId) mp.guruId = gId;
      });
      targetState._ui.demoGurusSeededOnce = true;
      modified = true;
    }
  } else if (hasAnyGuruRecord && !targetState._ui.demoGurusSeededOnce) {
    targetState._ui.demoGurusSeededOnce = true;
    modified = true;
  }

  // Backfill guru.mapelJson untuk akun guru lama yang sudah memiliki mapel lokal tetapi mapelJson masih kosong
  // Sekaligus migrasikan ID akun demo lama ('guru-pai-demo' / 'guru-pp-demo') ke NIP/NIK unik (16-18 digit)
  const legacyIdMap = new Map();
  for (const g of targetState.guru || []) {
    if (parseBool(g.isDeleted)) continue;
    const cleanNip = String(g.nip || '').replace(/[\s-]/g, '');
    if (/^\d{16,18}$/.test(cleanNip) && (g.id === 'guru-pai-demo' || g.id === 'guru-pp-demo')) {
      const taken = (targetState.guru || []).some((x) => !parseBool(x.isDeleted) && x.id === cleanNip && x !== g);
      if (!taken) {
        legacyIdMap.set(g.id, cleanNip);
        g.id = cleanNip;
        g.username = cleanNip;
        g.nip = cleanNip;
        modified = true;
      }
    }
  }
  if (legacyIdMap.size) {
    for (const mp of targetState.mapel || []) {
      if (legacyIdMap.has(mp.guruId)) {
        mp.guruId = legacyIdMap.get(mp.guruId);
        modified = true;
      }
    }
    if (authSession?.role === 'guru' && legacyIdMap.has(authSession.guruId)) {
      const nextId = legacyIdMap.get(authSession.guruId);
      authSession = { ...authSession, guruId: nextId, userId: nextId, username: nextId };
      persistAuthSession(authSession);
    }
  }

  for (const g of targetState.guru || []) {
    if (parseBool(g.isDeleted)) continue;
    const rawMj = String(g.mapelJson || '').trim();
    if (!rawMj) {
      const owned = (targetState.mapel || []).filter(
        (mp) => !parseBool(mp.isDeleted) && mp.status !== 'Arsip' && String(mp.guruId || '') === String(g.id)
      );
      if (owned.length) {
        g.mapelJson = serializeGuruMapels(g.id, targetState);
        modified = true;
      }
    }
  }

  return modified;
}

export function serializeGuruMapels(guruId, targetState = state) {
  const gId = String(guruId || '');
  if (!gId) return '[]';
  const rows = (targetState.mapel || [])
    .filter((m) => !parseBool(m.isDeleted) && m.status !== 'Arsip' && String(m.guruId || '') === gId)
    .map((m) => {
      const rombel = parseJson(m.daftarRombelJson, []);
      return {
        id: String(m.id),
        kodeMapel: String(m.kodeMapel || ''),
        namaMapel: String(m.namaMapel || ''),
        fase: String(m.fase || ''),
        kelas: String(m.kelas || ''),
        jpPerMinggu: Number(m.jpPerMinggu) || 0,
        menitPerJp: Number(m.menitPerJp) || 45,
        kurikulum: String(m.kurikulum || 'Kurikulum Merdeka'),
        daftarRombel: Array.isArray(rombel) ? rombel : [],
        status: String(m.status || 'Aktif')
      };
    });
  return JSON.stringify(rows);
}

function syncGuruMapelJson(guruIds, targetState = state) {
  const ids = Array.from(new Set((guruIds || []).map((x) => String(x || '').trim()).filter(Boolean)));
  if (!ids.length) return false;
  const now = new Date().toISOString();
  let changed = false;
  for (const gId of ids) {
    const g = (targetState.guru || []).find((row) => !parseBool(row.isDeleted) && String(row.id) === gId);
    if (!g) continue;
    const nextJson = serializeGuruMapels(gId, targetState);
    if (String(g.mapelJson || '') !== nextJson) {
      g.mapelJson = nextJson;
      g.updatedAt = now;
      changed = true;
    }
  }
  return changed;
}

function reconcileGuruMapelsFromJson(guruRow, targetState = state) {
  if (!guruRow || parseBool(guruRow.isDeleted)) return false;
  const raw = typeof guruRow.mapelJson === 'string' ? guruRow.mapelJson.trim() : '';
  // '' (kosong) menandakan baris lama belum pernah mengisi mapelJson -> jangan sentuh data lokal
  if (!raw) return false;
  const parsed = parseJson(raw, null);
  if (!Array.isArray(parsed)) return false;

  let changed = false;
  const now = guruRow.updatedAt || new Date().toISOString();
  const gId = String(guruRow.id);
  const assignedIds = new Set();

  for (const item of parsed) {
    if (!item || typeof item !== 'object' || !item.id) continue;
    const mId = String(item.id);
    assignedIds.add(mId);
    const exist = (targetState.mapel || []).find((m) => String(m.id) === mId);
    if (exist) {
      if (
        String(exist.guruId || '') !== gId ||
        parseBool(exist.isDeleted) ||
        exist.status === 'Arsip'
      ) {
        exist.guruId = gId;
        exist.isDeleted = false;
        exist.status = item.status || 'Aktif';
        exist.updatedAt = now;
        changed = true;
      }
    } else {
      const kelasStr = String(item.kelas || 'X');
      const rombelArr = Array.isArray(item.daftarRombel) && item.daftarRombel.length
        ? item.daftarRombel
        : [`${kelasStr}-1`];
      targetState.mapel.push(
        sanitizeRecord('mapel', {
          id: mId,
          kodeMapel: item.kodeMapel || '',
          namaMapel: item.namaMapel || 'Mata Pelajaran',
          fase: item.fase || 'E',
          kelas: kelasStr,
          daftarRombelJson: toJson(rombelArr),
          jpPerMinggu: Number(item.jpPerMinggu) || 2,
          menitPerJp: Number(item.menitPerJp) || 45,
          kurikulum: item.kurikulum || 'Kurikulum Merdeka',
          status: item.status || 'Aktif',
          guruId: gId,
          updatedAt: now,
          isDeleted: false
        })
      );
      changed = true;
    }
  }

  // Lepaskan mapel lokal milik guru ini jika sudah dihapus dari kolom guru.mapelJson di database
  for (const m of targetState.mapel || []) {
    if (!parseBool(m.isDeleted) && String(m.guruId || '') === gId && !assignedIds.has(String(m.id))) {
      m.guruId = '';
      m.updatedAt = now;
      changed = true;
    }
  }

  return changed;
}

function ensureActiveMapel() {
  const scoped = getMapelsForSession(state);
  const activeList = scoped.filter((m) => m.status !== 'Arsip');
  const candidates = activeList.length ? activeList : scoped;
  if (!candidates.some((m) => m.id === state._ui.activeMapelId)) {
    state._ui.activeMapelId = candidates[0]?.id || '';
  }
}

function safeGetStorage(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function load() {
  const raw = safeGetStorage(APP.storageKey);
  if (raw === IDB_MARKER_VALUE) {
    storageEngine = 'indexedDB';
    state = createEmptyState();
    ensureAuthSeeded(state);
    return state;
  }
  if (!raw) {
    state = buildDemoData();
    state._ui.autoPpXZDone = true;
    state._ui.ppCp2025Synced = true;
    ensureActiveMapel();
    saveNow();
    return state;
  }
  try {
    const parsed = JSON.parse(raw);
    const oldDemoIds = new Set(['map-inf7-demo', 'map-ipa7-demo']);
    const isUnmodifiedOldDemo =
      parsed._meta?.namaSekolah === 'SMP NEGERI 1 SUKAMAJU' &&
      Array.isArray(parsed.mapel) &&
      parsed.mapel.length > 0 &&
      parsed.mapel.every((m) => oldDemoIds.has(m.id));
    if (isUnmodifiedOldDemo) {
      state = buildDemoData();
      state._ui.autoPpXZDone = true;
      state._ui.ppCp2025Synced = true;
      ensureActiveMapel();
      saveNow();
      return state;
    }

    const next = createEmptyState();
    next._meta = { ...DEFAULT_META, ...(parsed._meta || {}) };
    next._ui = { ...next._ui, ...(parsed._ui || {}) };
    for (const table of TABLES) {
      const rows = Array.isArray(parsed[table]) ? parsed[table] : [];
      next[table] = rows.map((r) => sanitizeRecord(table, r));
    }

    // Upgrade non-destruktif jika localStorage masih berisi data demo Tahap 1/2
    const smaDemoIds = new Set([
      'map-pai-x-demo', 'map-pai-xi-demo', 'map-pai-xii-demo',
      'map-pp-x-demo', 'map-pp-xi-demo', 'map-pp-xii-demo'
    ]);
    const hasIntactSmaDemo =
      next.mapel.length === 6 &&
      next.mapel.every((m) => !m.isDeleted && smaDemoIds.has(m.id)) &&
      next.cpTpAtp.length >= 68 &&
      next.cpTpAtp.every((t) => !t.isDeleted && /^tp-(pai|pp)/.test(t.id));

    const needsTahap2Seed =
      hasIntactSmaDemo &&
      next.prota.length === 0 &&
      next.promes.length === 0 &&
      next.kktp.length === 0;

    const needsTahap3Seed =
      hasIntactSmaDemo &&
      next.modulAjar.length === 0 &&
      next.lkpd.length === 0 &&
      next.asesmen.length === 0 &&
      next.asesmenSoal.length === 0;

    state = next;
    let changed = false;

    if (needsTahap2Seed || needsTahap3Seed) {
      const demoFull = buildDemoData();
      if (needsTahap2Seed) {
        state.prota = demoFull.prota;
        state.promes = demoFull.promes;
        state.kktp = demoFull.kktp;
      }
      if (needsTahap3Seed) {
        state.modulAjar = demoFull.modulAjar;
        state.lkpd = demoFull.lkpd;
        state.asesmen = demoFull.asesmen;
        state.asesmenSoal = demoFull.asesmenSoal;
      }
      changed = true;
    }

    // Pastikan mapel aktif Pendidikan Pancasila Kelas X & XII tersedia pada profil eksisting (non-reset)
    if (state.mapel.length > 0 && !state._ui.autoPpXZDone) {
      const ensurePresetIfAbsent = (presetKey, kelasTarget) => {
        const existing = state.mapel.find(
          (m) =>
            !m.isDeleted &&
            (m.id === `map-${presetKey}-demo` ||
              (/pancasila/i.test(String(m.namaMapel || '')) &&
                String(m.kelas || '').toUpperCase() === kelasTarget))
        );
        if (existing) {
          if (existing.status === 'Arsip') {
            existing.status = 'Aktif';
            existing.updatedAt = new Date().toISOString();
            changed = true;
          }
          return;
        }
        const preset = PRESET_MAPEL.find((p) => p.key === presetKey);
        if (!preset) return;
        const bundle = buildPresetBundle(preset, {
          tahunAjaran: state._meta.tahunAjaran || '2025/2026',
          deterministicIds: true,
          kktpVaried: true
        });
        state.mapel.push(bundle.mapel);
        for (const table of TABLES) {
          if (table !== 'mapel' && Array.isArray(bundle[table])) {
            state[table].push(...bundle[table]);
          }
        }
        changed = true;
      };

      ensurePresetIfAbsent('pp-x', 'X');
      ensurePresetIfAbsent('pp-xii', 'XII');
      state._ui.autoPpXZDone = true;
      changed = true;
    }

    // Sinkronisasi satu kali CP & struktur Bab resmi Pendidikan Pancasila (BSKAP 046/H/KR/2025, 7 Bab Kelas XII)
    // Hanya memperbarui mapel demo PP yang perangkatnya belum dimodifikasi manual oleh guru
    if (state.mapel.length > 0 && !state._ui.ppCp2025Synced) {
      const isUniformDemoRows = (rows, idPrefix, refTs = null) => {
        if (!rows.length) return false;
        const ts0 = refTs || rows[0].updatedAt;
        return rows.every(
          (r) =>
            !r.isDeleted &&
            String(r.id || '').startsWith(idPrefix) &&
            r.updatedAt === ts0
        );
      };

      for (const presetKey of ['pp-x', 'pp-xi', 'pp-xii']) {
        const m = state.mapel.find((r) => !r.isDeleted && r.id === `map-${presetKey}-demo`);
        if (!m) continue;
        const preset = PRESET_MAPEL.find((p) => p.key === presetKey);
        if (!preset) continue;

        const tpsOfMapel = state.cpTpAtp.filter((t) => t.mapelId === m.id);
        const alreadyLatest =
          tpsOfMapel.some(
            (t) =>
              !t.isDeleted &&
              String(t.sumberReferensi || '').includes('Kemendikbudristek')
          ) &&
          (presetKey !== 'pp-xii' ||
            tpsOfMapel.some((t) => !t.isDeleted && String(t.bab || '').includes('Pemilih Pemula')));
        if (alreadyLatest) continue;

        const apesOfMapel = state.ape.filter((a) => !a.isDeleted && a.mapelId === m.id);
        const apeTs = apesOfMapel[0]?.updatedAt || null;
        if (!isUniformDemoRows(tpsOfMapel, `tp-${presetKey}-`, apeTs)) continue;

        const modsOfMapel = state.modulAjar.filter((r) => r.mapelId === m.id);
        const lkpdsOfMapel = state.lkpd.filter((r) => r.mapelId === m.id);
        const asesmensOfMapel = state.asesmen.filter((r) => r.mapelId === m.id);
        const soalsOfMapel = state.asesmenSoal.filter((r) => r.mapelId === m.id);

        const modIntact = !modsOfMapel.length || isUniformDemoRows(modsOfMapel, `mod-${presetKey}-`);
        const lkpdIntact = !lkpdsOfMapel.length || isUniformDemoRows(lkpdsOfMapel, `lkpd-${presetKey}-`);
        const aseIntact = !asesmensOfMapel.length || isUniformDemoRows(asesmensOfMapel, `ase-${presetKey}-`);
        const soalIntact = !soalsOfMapel.length || isUniformDemoRows(soalsOfMapel, `soa-${presetKey}-`);

        if (!modIntact || !lkpdIntact || !aseIntact || !soalIntact) continue;

        const bundle = buildPresetBundle(preset, {
          mapelRecord: m,
          tahunAjaran: state._meta.tahunAjaran || '2025/2026',
          deterministicIds: true,
          kktpVaried: true
        });
        for (const table of TABLES) {
          if (table === 'mapel' || table === 'ape') continue;
          state[table] = state[table].filter((r) => r.mapelId !== m.id);
          if (Array.isArray(bundle[table])) {
            state[table].push(...bundle[table]);
          }
        }
        changed = true;
      }
      state._ui.ppCp2025Synced = true;
      changed = true;
    }

    if (ensureAuthSeeded(state)) {
      changed = true;
    }
    const savedSrv = getSavedServerUrl();
    if (!state._meta.gasUrl && savedSrv) {
      state._meta.gasUrl = savedSrv;
      changed = true;
    }
    ensureActiveMapel();
    if (purgeDeletedRecords({ silent: true }) > 0) {
      changed = true;
    }
    if (changed) saveNow();
  } catch (err) {
    console.error('Gagal memulihkan data lokal:', err);
    try {
      if (typeof localStorage !== 'undefined' && raw) {
        localStorage.setItem(`${APP.storageKey}_recovery_backup`, raw);
      }
    } catch {
      // Abaikan jika penyimpanan penuh
    }
    state = buildDemoData();
    ensureActiveMapel();
    saveNow();
  }
  return state;
}

export function purgeDeletedRecords({ maxAgeMs = TOMBSTONE_RETENTION_MS, forceAll = false, silent = false } = {}) {
  const cutoff = Date.now() - Math.max(0, Number(maxAgeMs) || 0);
  let removed = 0;
  for (const table of TABLES) {
    const rows = state[table] || [];
    const kept = rows.filter((r) => {
      if (!r?.isDeleted) return true;
      if (forceAll) {
        removed += 1;
        return false;
      }
      const ts = Date.parse(String(r.updatedAt || ''));
      if (Number.isFinite(ts) && ts < cutoff) {
        removed += 1;
        return false;
      }
      return true;
    });
    state[table] = kept;
  }
  if (removed > 0 && !silent) {
    saveNow();
  }
  return removed;
}

export function saveNow() {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  savePending = false;
  const serialized = JSON.stringify(state);
  lastStateBytes = (APP.storageKey.length + serialized.length) * 2;
  const hasIdb = isIndexedDbAvailable();
  if (hasIdb) {
    idbSet(APP.storageKey, serialized).catch(() => {});
  }
  try {
    if (typeof localStorage === 'undefined') {
      storageEngine = hasIdb ? 'indexedDB' : 'localStorage';
      return true;
    }
    localStorage.setItem(APP.storageKey, serialized);
    storageEngine = hasIdb ? 'indexedDB+localStorage' : 'localStorage';
    saveStatusCb?.('saved');
    return true;
  } catch (err) {
    const isQuota =
      err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014);
    if (isQuota) {
      // Jika IndexedDB tersedia, data besar tetap aman tersimpan di IndexedDB (ratusan MB – GB)
      if (hasIdb) {
        try {
          localStorage.setItem(APP.storageKey, IDB_MARKER_VALUE);
        } catch {
          // Abaikan
        }
        storageEngine = 'indexedDB';
        saveStatusCb?.('saved');
        return true;
      }
      // Coba pangkas rekaman soft-delete lama terlebih dahulu lalu ulangi penyimpanan
      const freed = purgeDeletedRecords({ forceAll: true, silent: true });
      if (freed > 0) {
        try {
          const retryRaw = JSON.stringify(state);
          lastStateBytes = (APP.storageKey.length + retryRaw.length) * 2;
          localStorage.setItem(APP.storageKey, retryRaw);
          saveStatusCb?.('saved');
          return true;
        } catch {
          // Lanjut ke pelaporan error kuota
        }
      }
      saveStatusCb?.('error');
      quotaErrorCb?.('Penyimpanan browser penuh. Gunakan gambar/logo berukuran lebih kecil atau unduh cadangan JSON.');
      return false;
    }
    saveStatusCb?.('error');
    return false;
  }
}

export async function hydrateFromIndexedDb() {
  if (!isIndexedDbAvailable()) return false;
  try {
    requestPersistentStorage().catch(() => {});
    const rawIdb = await idbGet(APP.storageKey);
    const rawLs = safeGetStorage(APP.storageKey);
    if (!rawIdb || typeof rawIdb !== 'string') {
      // Migrasikan data awal localStorage ke IndexedDB agar langsung terlindungi kapasitas besar
      if (rawLs && rawLs !== IDB_MARKER_VALUE) {
        await idbSet(APP.storageKey, rawLs);
        storageEngine = 'indexedDB+localStorage';
      }
      return false;
    }

    // Prioritaskan IndexedDB bila localStorage hanya marker overflow, kosong, atau lebih kecil
    const shouldHydrate = rawLs === IDB_MARKER_VALUE || !rawLs || rawIdb.length > rawLs.length;
    if (!shouldHydrate) {
      storageEngine = 'indexedDB+localStorage';
      return false;
    }

    const parsed = JSON.parse(rawIdb);
    if (!parsed || typeof parsed !== 'object') return false;
    const next = createEmptyState();
    next._meta = { ...DEFAULT_META, ...(parsed._meta || {}) };
    next._ui = { ...next._ui, ...(parsed._ui || {}) };
    for (const table of TABLES) {
      const rows = Array.isArray(parsed[table]) ? parsed[table] : [];
      next[table] = rows.map((r) => sanitizeRecord(table, r));
    }
    ensureAuthSeeded(next);
    state = next;
    lastStateBytes = (APP.storageKey.length + rawIdb.length) * 2;
    storageEngine = rawLs === IDB_MARKER_VALUE ? 'indexedDB' : 'indexedDB+localStorage';
    ensureActiveMapel();
    for (const fn of listeners) {
      try {
        fn(state, 'hydrate');
      } catch {
        // Abaikan
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function getStorageInfoSync() {
  return {
    engine: storageEngine,
    bytes: getStorageUsageBytes(),
    indexedDbReady: isIndexedDbAvailable()
  };
}

export { getStorageEstimate, requestPersistentStorage };

export function flushSave() {
  if (savePending || saveTimer !== null) {
    return saveNow();
  }
  return true;
}

export function save() {
  savePending = true;
  saveStatusCb?.('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNow();
  }, 300);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flushSave());
  window.addEventListener('beforeunload', () => flushSave());
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function batch(fn, reason = 'change') {
  batchDepth += 1;
  try {
    return fn();
  } finally {
    batchDepth = Math.max(0, batchDepth - 1);
    if (batchDepth === 0) {
      const finalReason = batchReason || reason;
      batchReason = null;
      emit(finalReason);
    }
  }
}

function emit(reason = 'change') {
  if (batchDepth > 0) {
    const structural = ['activeMapel', 'import', 'reset', 'demo', 'cloneMapel', 'guru'];
    if (!batchReason || structural.includes(reason)) {
      batchReason = reason;
    }
    return;
  }
  ensureActiveMapel();
  save();
  for (const fn of listeners) {
    try {
      fn(state, reason);
    } catch (err) {
      console.error('Kesalahan listener store:', err);
    }
  }
}

export function getState() {
  return state;
}

export function getMeta() {
  return state._meta;
}

export function setMeta(patch) {
  const prevGasUrl = state._meta?.gasUrl || '';
  state._meta = { ...state._meta, ...patch };
  try {
    if (typeof localStorage !== 'undefined' && patch && typeof patch === 'object') {
      const raw = localStorage.getItem(META_TS_STORAGE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      const now = new Date().toISOString();
      for (const k of Object.keys(patch)) {
        map[k] = now;
      }
      localStorage.setItem(META_TS_STORAGE_KEY, JSON.stringify(map));
      if ('gasUrl' in patch && String(patch.gasUrl || '').trim() !== String(prevGasUrl).trim()) {
        localStorage.removeItem(GAS_TOKEN_STORAGE_KEY);
        setSavedServerUrl(patch.gasUrl);
      }
    }
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }
  emit('meta');
}

export function getUi() {
  return state._ui;
}

export function setUi(patch) {
  state._ui = { ...state._ui, ...patch };
  emit('ui');
}

export function getActiveMapelId() {
  ensureActiveMapel();
  return state._ui.activeMapelId;
}

export function setActiveMapelId(id) {
  state._ui.activeMapelId = id;
  emit('activeMapel');
}

export function list(table, { includeDeleted = false, where, unscoped = false } = {}) {
  let rows = state[table] || [];
  if (table === 'mapel' && !unscoped) {
    const ses = getAuthSession();
    if (ses && ses.role === 'guru') {
      rows = rows.filter((r) => String(r.guruId || '') === String(ses.guruId));
    }
  }
  return rows.filter((row) => {
    if (!includeDeleted && row.isDeleted) return false;
    if (typeof where === 'function') return where(row);
    if (where && typeof where === 'object') {
      for (const [k, v] of Object.entries(where)) {
        if (String(row[k]) !== String(v)) return false;
      }
    }
    return true;
  });
}

export function get(table, id) {
  return (state[table] || []).find((r) => r.id === id) || null;
}

export function insert(table, obj) {
  if (!SCHEMA[table]) throw new Error(`Tabel tidak dikenal: ${table}`);
  const record = sanitizeRecord(table, {
    ...obj,
    id: obj.id || uid(table.slice(0, 3)),
    updatedAt: new Date().toISOString(),
    isDeleted: false
  });
  state[table].push(record);
  const guruChanged = table === 'mapel' && record.guruId ? syncGuruMapelJson([record.guruId]) : false;
  emit(guruChanged ? 'guru' : table);
  return record;
}

export function insertBundle(bundle, { activate = true, silent = false } = {}) {
  if (!bundle || typeof bundle !== 'object') return null;
  const now = new Date().toISOString();
  let createdMapel = null;

  if (bundle.mapel && typeof bundle.mapel === 'object') {
    createdMapel = sanitizeRecord('mapel', {
      ...bundle.mapel,
      updatedAt: now,
      isDeleted: false
    });
    state.mapel.push(createdMapel);
  }

  for (const table of TABLES) {
    if (table === 'mapel' || !Array.isArray(bundle[table])) continue;
    for (const row of bundle[table]) {
      state[table].push(
        sanitizeRecord(table, {
          ...row,
          updatedAt: now,
          isDeleted: false
        })
      );
    }
  }

  if (createdMapel?.guruId) {
    syncGuruMapelJson([createdMapel.guruId]);
  }

  if (activate && createdMapel) {
    state._ui.activeMapelId = createdMapel.id;
  }
  if (!silent) emit(createdMapel?.guruId ? 'guru' : 'cloneMapel');
  return createdMapel;
}

export function update(table, id, patch) {
  const rows = state[table] || [];
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const prevRow = rows[idx];
  const updated = sanitizeRecord(table, {
    ...prevRow,
    ...patch,
    id,
    updatedAt: new Date().toISOString()
  });
  rows[idx] = updated;
  const guruChanged =
    table === 'mapel'
      ? syncGuruMapelJson([prevRow.guruId, updated.guruId])
      : false;
  emit(guruChanged ? 'guru' : table);
  return updated;
}

export function remove(table, id) {
  const now = new Date().toISOString();
  return batch(() => {
    const removed = update(table, id, { isDeleted: true });
    if (!removed) return null;

    if (table === 'guru') {
      if (state._ui) state._ui.demoGurusSeededOnce = true;
      for (const g of state.guru || []) {
        if (String(g.id) === String(id)) {
          g.isDeleted = true;
          g.updatedAt = now;
        }
      }
      for (const mp of state.mapel || []) {
        if (!mp.isDeleted && mp.guruId === id) {
          mp.guruId = '';
          mp.updatedAt = now;
        }
      }
    } else if (table === 'mapel') {
      for (const childTable of TABLES) {
        if (childTable === 'mapel' || childTable === 'guru') continue;
        for (const row of state[childTable] || []) {
          if (!row.isDeleted && row.mapelId === id) {
            row.isDeleted = true;
            row.updatedAt = now;
          }
        }
      }
    } else if (table === 'asesmen') {
      for (const soal of state.asesmenSoal || []) {
        if (!soal.isDeleted && soal.asesmenId === id) {
          soal.isDeleted = true;
          soal.updatedAt = now;
        }
      }
    } else if (table === 'prota') {
      for (const pm of state.promes || []) {
        if (!pm.isDeleted && pm.protaId === id) {
          pm.isDeleted = true;
          pm.updatedAt = now;
        }
      }
    } else if (table === 'cpTpAtp') {
      for (const kk of state.kktp || []) {
        if (!kk.isDeleted && kk.tpId === id) {
          kk.isDeleted = true;
          kk.updatedAt = now;
        }
      }
    }
    return removed;
  }, table);
}

export function cloneRecord(table, id, overrides = {}) {
  const source = get(table, id);
  if (!source) return null;
  const copy = { ...source, ...overrides, id: uid(table.slice(0, 3)), isDeleted: false };
  return insert(table, copy);
}

export function cloneAsesmen(asesmenId, overrides = {}) {
  const src = get('asesmen', asesmenId);
  if (!src || src.isDeleted) return null;
  const newAsesmenId = uid('ase');
  const now = new Date().toISOString();
  const created = sanitizeRecord('asesmen', {
    ...src,
    judulPaket: overrides.judulPaket || `${src.judulPaket} (Salinan)`,
    ...overrides,
    id: newAsesmenId,
    updatedAt: now,
    isDeleted: false
  });
  state.asesmen.push(created);

  const soalChildren = state.asesmenSoal.filter((s) => !s.isDeleted && s.asesmenId === asesmenId);
  for (const soal of soalChildren) {
    state.asesmenSoal.push(
      sanitizeRecord('asesmenSoal', {
        ...soal,
        id: uid('soa'),
        asesmenId: newAsesmenId,
        updatedAt: now,
        isDeleted: false
      })
    );
  }
  emit('asesmen');
  return created;
}

function remapIdArrayJson(jsonStr, idMap) {
  const arr = parseJson(jsonStr, []);
  if (!Array.isArray(arr)) return toJson([]);
  return toJson(arr.map((oldId) => idMap[oldId] || oldId));
}

export function cloneMapel(mapelId, overrides = {}) {
  const srcMapel = get('mapel', mapelId);
  if (!srcMapel || srcMapel.isDeleted) return null;

  const newMapelId = uid('map');
  const idMap = { [mapelId]: newMapelId };
  const now = new Date().toISOString();

  const newMapel = sanitizeRecord('mapel', {
    ...srcMapel,
    namaMapel: overrides.namaMapel || `${srcMapel.namaMapel} (Salinan)`,
    kodeMapel: overrides.kodeMapel || `${srcMapel.kodeMapel}-COPY`,
    kelas: overrides.kelas || srcMapel.kelas,
    daftarRombelJson: overrides.daftarRombelJson !== undefined ? overrides.daftarRombelJson : srcMapel.daftarRombelJson,
    id: newMapelId,
    updatedAt: now,
    isDeleted: false
  });
  state.mapel.push(newMapel);

  const childTables = [
    'ape', 'cpTpAtp', 'prota', 'promes', 'kktp',
    'modulAjar', 'lkpd', 'asesmen', 'asesmenSoal'
  ];

  // Siapkan ID baru terlebih dahulu untuk relasi antar-anak
  for (const table of childTables) {
    for (const row of state[table]) {
      if (!row.isDeleted && row.mapelId === mapelId) {
        idMap[row.id] = uid(table.slice(0, 3));
      }
    }
  }

  for (const table of childTables) {
    const clonedRows = [];
    for (const row of state[table]) {
      if (row.isDeleted || row.mapelId !== mapelId) continue;
      const copy = {
        ...row,
        id: idMap[row.id],
        mapelId: newMapelId,
        updatedAt: now,
        isDeleted: false
      };
      if (copy.tpId && idMap[copy.tpId]) copy.tpId = idMap[copy.tpId];
      if (copy.protaId && idMap[copy.protaId]) copy.protaId = idMap[copy.protaId];
      if (copy.modulId && idMap[copy.modulId]) copy.modulId = idMap[copy.modulId];
      if (copy.asesmenId && idMap[copy.asesmenId]) copy.asesmenId = idMap[copy.asesmenId];
      if (copy.tpIdsJson) copy.tpIdsJson = remapIdArrayJson(copy.tpIdsJson, idMap);
      if (copy.kktpIdsJson) copy.kktpIdsJson = remapIdArrayJson(copy.kktpIdsJson, idMap);
      clonedRows.push(sanitizeRecord(table, copy));
    }
    state[table].push(...clonedRows);
  }

  const hasGuru = Boolean(newMapel.guruId && syncGuruMapelJson([newMapel.guruId]));
  state._ui.activeMapelId = newMapelId;
  emit(hasGuru ? 'guru' : 'cloneMapel');
  return newMapel;
}

export function exportBackup() {
  flushSave();
  const safeMeta = { ...state._meta };
  delete safeMeta.aiApiKey; // Jangan bocorkan API Key pribadi ke berkas cadangan JSON

  const safeUi = {
    themeId: state._ui?.themeId || 'biru-akademik',
    uiDensity: state._ui?.uiDensity || 'nyaman',
    paperByModule: state._ui?.paperByModule || {},
    orientasiByModule: state._ui?.orientasiByModule || {},
    supervisiConfig: state._ui?.supervisiConfig || undefined,
    analisisKktpByMapel: state._ui?.analisisKktpByMapel || undefined
  };

  const payload = {
    app: APP.name,
    version: APP.version,
    exportedAt: new Date().toISOString(),
    data: {
      _meta: safeMeta,
      _ui: safeUi,
      ...Object.fromEntries(TABLES.map((t) => [t, state[t]]))
    }
  };
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const filename = `perangkatajar-backup-${stamp}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

export async function importBackup(file) {
  if (file && file.size > 25 * 1024 * 1024) {
    throw new Error('Ukuran berkas cadangan terlalu besar (maksimal 25 MB).');
  }
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Berkas JSON tidak valid atau rusak.');
  }

  const data = parsed?.data;
  if (!data || typeof data !== 'object' || !data._meta || typeof data._meta !== 'object' || Array.isArray(data._meta)) {
    throw new Error('Struktur cadangan tidak sesuai: data._meta tidak ditemukan.');
  }

  const coreTables = TABLES.filter((t) => t !== 'guru' && t !== 'mapelTambahan');
  const hasValidTables = coreTables.every((t) => Array.isArray(data[t]));
  if (!hasValidTables) {
    throw new Error('Struktur cadangan tidak lengkap: sebagian tabel tidak berupa daftar.');
  }

  const prevState = state;
  const curMeta = state._meta || {};
  const next = createEmptyState();
  const cleanIncomingMeta = {};
  for (const key of META_KEYS) {
    if (data._meta[key] !== undefined && data._meta[key] !== null) {
      cleanIncomingMeta[key] = data._meta[key];
    }
  }
  next._meta = {
    ...DEFAULT_META,
    ...cleanIncomingMeta,
    aiApiKey: cleanIncomingMeta.aiApiKey || curMeta.aiApiKey || '',
    gasUrl: cleanIncomingMeta.gasUrl || curMeta.gasUrl || ''
  };

  const incomingUi = (data._ui && typeof data._ui === 'object' && !Array.isArray(data._ui)) ? data._ui : {};
  next._ui = {
    ...state._ui,
    ...incomingUi,
    autoPpXZDone: true,
    ppCp2025Synced: true
  };

  for (const table of TABLES) {
    next[table] = Array.isArray(data[table]) ? data[table].map((r) => sanitizeRecord(table, r)) : [];
  }
  ensureAuthSeeded(next);
  state = next;
  ensureActiveMapel();
  const saved = saveNow();
  if (!saved) {
    state = prevState;
    throw new Error('Penyimpanan lokal peramban penuh, tidak dapat memulihkan berkas cadangan ini.');
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const nowIso = new Date().toISOString();
      const tsMap = {};
      for (const k of Object.keys(cleanIncomingMeta)) {
        if (k !== 'aiApiKey' && String(cleanIncomingMeta[k] ?? '') !== '') {
          tsMap[k] = nowIso;
        }
      }
      localStorage.setItem(META_TS_STORAGE_KEY, JSON.stringify(tsMap));
      if (String(next._meta.gasUrl || '').trim() !== String(curMeta.gasUrl || '').trim()) {
        localStorage.removeItem(GAS_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }

  emit('import');
  return state;
}

export function applySyncedSnapshot(mergedData, { scopedGuruId = '', emitReason = 'sync', skipEmitIfUnchanged = false } = {}) {
  if (!mergedData || typeof mergedData !== 'object') {
    throw new Error('Data sinkronisasi tidak valid.');
  }
  // Database backend hanya menyinkronkan _meta, guru & mapelTambahan.
  // Mapel bawaan & data perangkat ajar (mapel, ape, cpTpAtp, prota, promes, kktp, modulAjar, lkpd, asesmen, asesmenSoal)
  // selalu dipertahankan di penyimpanan lokal frontend (IndexedDB / localStorage).
  const prevFingerprint = skipEmitIfUnchanged
    ? JSON.stringify({ _meta: state._meta, guru: state.guru, mapelTambahan: state.mapelTambahan })
    : '';
  const curMeta = state._meta || {};

  const upsertGuruById = (incomingRows) => {
    const map = new Map((state.guru || []).map((r) => [r.id, r]));
    for (const raw of incomingRows) {
      const clean = sanitizeRecord('guru', raw);
      map.set(clean.id, clean);
    }
    state.guru = Array.from(map.values());
  };

  if (scopedGuruId) {
    // Sinkronisasi terisolasi untuk akun Guru: pertahankan kredensial Admin & akun guru lain di peramban yang sama
    const incomingMeta = { ...(mergedData._meta || {}) };
    delete incomingMeta.adminUsername;
    delete incomingMeta.adminNama;
    delete incomingMeta.adminPasswordSalt;
    delete incomingMeta.adminPasswordHash;
    delete incomingMeta.adminIsDefaultPwd;

    state._meta = {
      ...DEFAULT_META,
      ...curMeta,
      ...incomingMeta,
      aiApiKey: curMeta.aiApiKey || '',
      aiProvider: curMeta.aiProvider || incomingMeta.aiProvider || 'gemini',
      gasUrl: curMeta.gasUrl || incomingMeta.gasUrl || getSavedServerUrl()
    };

    const incomingGurus = Array.isArray(mergedData.guru) ? mergedData.guru : [];
    const scopedRows = incomingGurus.filter((g) => g.id === scopedGuruId);
    upsertGuruById(scopedRows);
    for (const g of state.guru || []) {
      if (String(g.id) === String(scopedGuruId)) {
        reconcileGuruMapelsFromJson(g, state);
      }
    }
    if (Array.isArray(mergedData.mapelTambahan)) {
      state.mapelTambahan = mergedData.mapelTambahan.map((r) => sanitizeRecord('mapelTambahan', r));
    }
  } else {
    state._meta = {
      ...DEFAULT_META,
      ...curMeta,
      ...(mergedData._meta || {}),
      // Pertahankan kunci API AI lokal, URL GAS, dan fallback kredensial Admin lokal bila server belum memilikinya
      aiApiKey: curMeta.aiApiKey || '',
      aiProvider: curMeta.aiProvider || mergedData._meta?.aiProvider || 'gemini',
      gasUrl: curMeta.gasUrl || mergedData._meta?.gasUrl || getSavedServerUrl(),
      adminUsername: mergedData._meta?.adminUsername || curMeta.adminUsername || 'admin',
      adminNama: mergedData._meta?.adminNama || curMeta.adminNama || 'Administrator Sekolah',
      adminPasswordSalt: mergedData._meta?.adminPasswordSalt || curMeta.adminPasswordSalt || '',
      adminPasswordHash: mergedData._meta?.adminPasswordHash || curMeta.adminPasswordHash || '',
      adminIsDefaultPwd: mergedData._meta?.adminIsDefaultPwd || curMeta.adminIsDefaultPwd || 'true'
    };

    for (const table of SYNC_TABLES) {
      if (Array.isArray(mergedData[table])) {
        state[table] = dedupeRowsById(mergedData[table].map((r) => sanitizeRecord(table, r)));
        if (table === 'guru') {
          if (!state._ui || typeof state._ui !== 'object') state._ui = {};
          state._ui.demoGurusSeededOnce = true;
        }
      }
    }
    ensureAuthSeeded(state, { allowSeedGurus: false });
    // Rekonsiliasi daftar mapel tiap guru dari kolom guru.mapelJson di database
    for (const g of state.guru || []) {
      reconcileGuruMapelsFromJson(g, state);
    }
  }

  if (mergedData._metaTimestamps && typeof mergedData._metaTimestamps === 'object') {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(META_TS_STORAGE_KEY);
        const curTs = raw ? JSON.parse(raw) : {};
        localStorage.setItem(
          META_TS_STORAGE_KEY,
          JSON.stringify({ ...curTs, ...mergedData._metaTimestamps })
        );
      }
    } catch {
      // Abaikan jika penyimpanan dibatasi
    }
  }

  ensureActiveMapel();
  saveNow();

  if (skipEmitIfUnchanged) {
    const nextFingerprint = JSON.stringify({ _meta: state._meta, guru: state.guru, mapelTambahan: state.mapelTambahan });
    if (nextFingerprint === prevFingerprint) {
      return state;
    }
  }
  emit(emitReason);
  return state;
}

export function resetAll() {
  const prevAdminCreds = {
    adminUsername: state._meta?.adminUsername || 'admin',
    adminNama: state._meta?.adminNama || 'Administrator Sekolah',
    adminPasswordSalt: state._meta?.adminPasswordSalt || '',
    adminPasswordHash: state._meta?.adminPasswordHash || '',
    adminIsDefaultPwd: state._meta?.adminIsDefaultPwd || 'true',
    gasUrl: state._meta?.gasUrl || getSavedServerUrl()
  };
  const keepUi = {
    sidebarCollapsed: Boolean(state._ui?.sidebarCollapsed),
    sidebarAutoHide: Boolean(state._ui?.sidebarAutoHide),
    previewWide: Boolean(state._ui?.previewWide),
    themeId: state._ui?.themeId || 'biru-akademik',
    uiDensity: state._ui?.uiDensity || 'nyaman',
    autoPpXZDone: true,
    ppCp2025Synced: true
  };
  state = createEmptyState();
  state._meta = { ...state._meta, ...prevAdminCreds };
  state._ui = { ...state._ui, ...keepUi };
  ensureAuthSeeded(state);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(META_TS_STORAGE_KEY);
    }
  } catch {
    // Abaikan
  }
  saveNow();
  emit('reset');
}

export function loadDemo() {
  const keepUi = {
    sidebarCollapsed: Boolean(state._ui?.sidebarCollapsed),
    sidebarAutoHide: Boolean(state._ui?.sidebarAutoHide),
    previewWide: Boolean(state._ui?.previewWide),
    themeId: state._ui?.themeId || 'biru-akademik',
    uiDensity: state._ui?.uiDensity || 'nyaman'
  };
  const prevGasUrl = state._meta?.gasUrl || '';
  const prevAiKey = state._meta?.aiApiKey || '';
  const prevAiProvider = state._meta?.aiProvider || 'gemini';
  const keepCustomAdmin =
    state._meta?.adminIsDefaultPwd === 'false' && state._meta?.adminPasswordHash
      ? {
          adminUsername: state._meta.adminUsername || 'admin',
          adminNama: state._meta.adminNama || 'Administrator Sekolah',
          adminPasswordSalt: state._meta.adminPasswordSalt,
          adminPasswordHash: state._meta.adminPasswordHash,
          adminIsDefaultPwd: 'false'
        }
      : {};
  state = buildDemoData();
  state._meta = {
    ...state._meta,
    gasUrl: prevGasUrl,
    aiApiKey: prevAiKey,
    aiProvider: prevAiProvider,
    ...keepCustomAdmin
  };
  state._ui = { ...state._ui, ...keepUi, autoPpXZDone: true, ppCp2025Synced: true };
  if (authSession?.role === 'admin') {
    authSession = {
      ...authSession,
      username: state._meta.adminUsername,
      nama: state._meta.adminNama,
      salt: state._meta.adminPasswordSalt
    };
    persistAuthSession(authSession);
  } else if (authSession?.role === 'guru') {
    const stillExists = state.guru.some((g) => !g.isDeleted && g.id === authSession.guruId);
    if (!stillExists) {
      authSession = null;
      persistAuthSession(null);
    }
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(META_TS_STORAGE_KEY);
    }
  } catch {
    // Abaikan
  }
  ensureActiveMapel();
  saveNow();
  emit('demo');
}

export function getStorageUsageBytes() {
  if (lastStateBytes > 0) return lastStateBytes;
  const raw = safeGetStorage(APP.storageKey) || '';
  if (raw === IDB_MARKER_VALUE) return 0;
  return (APP.storageKey.length + raw.length) * 2;
}
