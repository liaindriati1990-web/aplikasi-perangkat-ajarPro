import { APP, SYNC_TABLES } from './config.js';
import {
  applySyncedSnapshot,
  getAuthSession,
  getMeta,
  getSavedServerUrl,
  getState,
  setMeta,
  setSavedServerUrl
} from './store.js';

const TOKEN_STORAGE_KEY = 'perangkatajar_gas_token_v1';
const META_TS_KEY = 'perangkatajar_meta_ts_v1';
const PENDING_SYNC_KEY = 'perangkatajar_sync_pending_v1';
const LAST_SYNC_KEY = 'perangkatajar_last_sync_v1';
const GAS_FETCH_TIMEOUT_MS = 35000;
const AUTO_SYNC_DEBOUNCE_MS = 1500;
const AUTO_PULL_INTERVAL_MS = 60000;

let autoSyncTimer = null;
let autoPullInterval = null;
let autoSyncInitialized = false;
let inFlightSync = null;
let mutationEpoch = 0;
let lastErrorMsg = '';
let liveStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'pending' | 'error' | 'auth_needed' | 'unconfigured'
const syncStatusListeners = new Set();

// Menerima URL Google Apps Script (produksi) maupun server uji lokal (http://localhost / 127.0.0.1).
export function isValidGasUrl(url) {
  const clean = String(url || '').trim();
  return (
    /^https:\/\/script\.google\.com\//i.test(clean) ||
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{2,5})?\//i.test(clean)
  );
}

export const GAS_URL_HINT = 'URL harus diawali https://script.google.com/... (atau http://localhost:PORT/exec untuk uji lokal)';

function readTokenCache() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    const activeUrl = getGasUrl();
    if (!activeUrl || (parsed.url && String(parsed.url).trim() !== activeUrl)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeTokenCache(tokenObj) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!tokenObj) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokenObj));
    }
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }
}

function setPendingFlag(flag) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (flag) localStorage.setItem(PENDING_SYNC_KEY, 'true');
    else localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {
    // Abaikan
  }
}

export function hasPendingSync() {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(PENDING_SYNC_KEY) === 'true';
  } catch {
    return false;
  }
}

function readLastSyncedAt() {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(LAST_SYNC_KEY) || '';
  } catch {
    return '';
  }
}

function writeLastSyncedAt(iso) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (iso) localStorage.setItem(LAST_SYNC_KEY, iso);
  } catch {
    // Abaikan
  }
}

function notifySyncStatus() {
  const snap = getAutoSyncState();
  for (const fn of syncStatusListeners) {
    try {
      fn(snap);
    } catch {
      // Abaikan error listener
    }
  }
}

export function subscribeSyncStatus(fn) {
  syncStatusListeners.add(fn);
  try {
    fn(getAutoSyncState());
  } catch {
    // Abaikan
  }
  return () => syncStatusListeners.delete(fn);
}

export function getAutoSyncState() {
  const url = getGasUrl();
  const ses = readTokenCache();
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  const pending = hasPendingSync();
  let computed = liveStatus;
  if (!url) {
    computed = 'unconfigured';
  } else if (!online && pending) {
    computed = 'offline';
  } else if (!online) {
    computed = 'offline';
  } else if (!ses) {
    computed = 'auth_needed';
  } else if (inFlightSync) {
    computed = 'syncing';
  } else if (pending && liveStatus !== 'error') {
    computed = 'pending';
  } else if (liveStatus === 'idle') {
    computed = readLastSyncedAt() ? 'synced' : 'idle';
  }

  return {
    status: computed,
    online,
    connected: Boolean(url && ses),
    gasUrl: url,
    pending,
    lastSyncedAt: readLastSyncedAt(),
    lastError: lastErrorMsg,
    role: ses?.role || ''
  };
}

export function getSyncSession() {
  return readTokenCache();
}

export function getGasUrl() {
  const metaUrl = String(getMeta()?.gasUrl || '').trim();
  if (isValidGasUrl(metaUrl)) return metaUrl;
  const saved = getSavedServerUrl();
  if (isValidGasUrl(saved)) return saved;
  const def = String(APP.defaultGasUrl || '').trim();
  return isValidGasUrl(def) ? def : '';
}

export function captureServerUrlFromQuery() {
  if (typeof window === 'undefined') return '';
  try {
    let candidate = '';
    const sp = new URLSearchParams(window.location.search || '');
    candidate = sp.get('server') || sp.get('gas') || '';
    if (!candidate && window.location.hash && window.location.hash.includes('?')) {
      const hp = new URLSearchParams(window.location.hash.split('?')[1]);
      candidate = hp.get('server') || hp.get('gas') || '';
    }
    const clean = String(candidate || '').trim();
    if (isValidGasUrl(clean)) {
      setSavedServerUrl(clean);
      if (String(getMeta()?.gasUrl || '').trim() !== clean) {
        setMeta({ gasUrl: clean });
      }
      // Bersihkan parameter URL agar tampilan rapi & tautan mudah dibagikan ulang
      if (sp.has('server') || sp.has('gas')) {
        sp.delete('server');
        sp.delete('gas');
        const nextSearch = sp.toString() ? `?${sp.toString()}` : '';
        window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}${window.location.hash || ''}`);
      }
      return clean;
    }
  } catch {
    // Abaikan error parsing URL
  }
  return getGasUrl();
}

export function buildSchoolLoginUrl(customUrl = null) {
  const target = String(customUrl || getGasUrl() || '').trim();
  if (typeof window === 'undefined' || !isValidGasUrl(target)) return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?server=${encodeURIComponent(target)}`;
}

export function trackMetaTimestamp(key) {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(META_TS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[key] = new Date().toISOString();
    localStorage.setItem(META_TS_KEY, JSON.stringify(map));
  } catch {
    // Abaikan
  }
}

function readMetaTimestamps() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(META_TS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function callGas(payload, customUrl = null) {
  const url = String(customUrl || getGasUrl() || '').trim();
  if (!url) {
    throw new Error('URL Web App Google Apps Script (GAS) belum diisi.');
  }
  if (!isValidGasUrl(url)) {
    throw new Error(GAS_URL_HINT);
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), GAS_FETCH_TIMEOUT_MS) : null;
  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {})
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Koneksi ke server GAS melampaui batas waktu (timeout). Silakan coba lagi.');
    }
    throw new Error(
      'Tidak dapat menghubungi server database GAS. Periksa koneksi internet dan pastikan Web App dideploy untuk "Anyone".'
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  const text = await resp.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'Respons server bukan JSON valid. Pastikan hak akses Web App diatur ke "Anyone" dan eksekusi sebagai "Me".'
    );
  }

  if (json.authRequired) {
    writeTokenCache(null);
    liveStatus = 'auth_needed';
    lastErrorMsg = json.error || 'Sesi habis.';
    notifySyncStatus();
  }
  if (!json.ok) {
    throw new Error(json.error || 'Permintaan ke server GAS ditolak.');
  }
  return json;
}

export async function pingGas(customUrl = null) {
  return callGas({ action: 'ping' }, customUrl);
}

export async function authLoginGas(password, customUrl = null) {
  const url = String(customUrl || getGasUrl() || '').trim();
  const res = await callGas({ action: 'authLogin', password }, url);
  setSavedServerUrl(url);
  writeTokenCache({
    token: res.token,
    expiresAt: res.expiresAt,
    role: res.role || 'admin',
    guruId: '',
    isDefaultPassword: Boolean(res.isDefaultPassword),
    url
  });
  liveStatus = 'synced';
  lastErrorMsg = '';
  notifySyncStatus();
  return res;
}

export async function userLoginGas({ username, password, customUrl = null } = {}) {
  const targetUrl = String(customUrl || getGasUrl() || '').trim();
  const res = await callGas(
    {
      action: 'userLogin',
      username: String(username || '').trim(),
      password: String(password || '')
    },
    targetUrl
  );
  setSavedServerUrl(targetUrl);
  writeTokenCache({
    token: res.token,
    expiresAt: res.expiresAt,
    role: res.role || 'guru',
    guruId: res.user?.id || '',
    username: res.user?.username || username,
    isDefaultPassword: Boolean(res.isDefaultPassword),
    url: targetUrl
  });
  if (res.data) {
    applySyncedSnapshot(res.data, {
      scopedGuruId: res.role === 'guru' ? res.user?.id || '' : '',
      emitReason: 'sync'
    });
  }
  setPendingFlag(false);
  writeLastSyncedAt(new Date().toISOString());
  liveStatus = 'synced';
  lastErrorMsg = '';
  notifySyncStatus();
  return res;
}

export async function authLogoutGas() {
  let cur = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      cur = raw ? JSON.parse(raw) : null;
    }
  } catch {
    cur = null;
  }
  try {
    const url = cur?.url || getGasUrl();
    if (cur?.token && url) {
      await callGas({ action: 'authLogout', token: cur.token }, url);
    }
  } catch {
    // Abaikan kegagalan jaringan saat keluar sesi agar sesi lokal tetap bersih
  } finally {
    writeTokenCache(null);
    clearTimeout(autoSyncTimer);
    autoSyncTimer = null;
    liveStatus = getGasUrl() ? 'auth_needed' : 'unconfigured';
    notifySyncStatus();
  }
}

export async function authUpdateGas({ currentPassword, newPassword }) {
  const cur = readTokenCache();
  if (!cur?.token) {
    throw new Error('Anda harus masuk (Login Server GAS) terlebih dahulu.');
  }
  const res = await callGas({
    action: 'authUpdate',
    token: cur.token,
    currentPassword,
    newPassword
  });
  writeTokenCache({
    ...cur,
    token: res.token || cur.token,
    expiresAt: res.expiresAt || cur.expiresAt,
    isDefaultPassword: false
  });
  return res;
}

export async function syncDownGas({ silent = false } = {}) {
  const cur = readTokenCache();
  if (!cur?.token) {
    throw new Error('Masuk ke server GAS terlebih dahulu sebelum menarik data (Sync Down).');
  }
  if (!silent) {
    liveStatus = 'syncing';
    notifySyncStatus();
  }
  try {
    const res = await callGas({ action: 'syncDown', token: cur.token });
    if (res.data) {
      const activeSes = getAuthSession();
      const scopedId =
        cur.role === 'guru'
          ? cur.guruId || activeSes?.guruId || ''
          : activeSes?.role === 'guru'
            ? activeSes.guruId
            : '';
      applySyncedSnapshot(res.data, {
        scopedGuruId: scopedId,
        emitReason: 'sync',
        skipEmitIfUnchanged: silent
      });
    }
    const ts = res.syncedAt || new Date().toISOString();
    writeLastSyncedAt(ts);
    liveStatus = 'synced';
    lastErrorMsg = '';
    notifySyncStatus();
    return res;
  } catch (err) {
    lastErrorMsg = err?.message || 'Gagal mengambil data terbaru.';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      liveStatus = 'offline';
    } else if (!readTokenCache()) {
      liveStatus = 'auth_needed';
    } else {
      liveStatus = 'error';
    }
    notifySyncStatus();
    throw err;
  }
}

export async function syncUpGas({ isAuto = false } = {}) {
  const cur = readTokenCache();
  if (!cur?.token) {
    throw new Error('Masuk ke server GAS terlebih dahulu sebelum mengunggah data (Sync Up / Merge).');
  }
  const epochBefore = mutationEpoch;
  const state = getState();
  const activeSes = getAuthSession();
  const isGuruScope = cur.role === 'guru' || activeSes?.role === 'guru';
  const targetGuruId = cur.guruId || activeSes?.guruId || '';

  let payloadData;
  if (isGuruScope && targetGuruId) {
    payloadData = {
      _meta: {},
      _metaTimestamps: {},
      metaUpdatedAt: '',
      guru: (state.guru || []).filter((g) => g.id === targetGuruId)
    };
  } else {
    const cleanMeta = { ...(state._meta || {}) };
    delete cleanMeta.aiApiKey; // Kunci AI pribadi tetap lokal di browser
    payloadData = {
      _meta: cleanMeta,
      _metaTimestamps: readMetaTimestamps(),
      metaUpdatedAt: ''
    };
    for (const t of SYNC_TABLES) {
      payloadData[t] = state[t] || [];
    }
  }

  liveStatus = 'syncing';
  notifySyncStatus();

  try {
    const res = await callGas({
      action: 'syncUp',
      token: cur.token,
      data: payloadData
    });
    if (res.data) {
      applySyncedSnapshot(res.data, {
        scopedGuruId: isGuruScope ? targetGuruId : '',
        emitReason: 'sync',
        skipEmitIfUnchanged: isAuto
      });
    }
    const ts = res.syncedAt || new Date().toISOString();
    writeLastSyncedAt(ts);
    // Hanya bersihkan antrean pending bila tidak ada perubahan lokal baru selama proses upload
    if (mutationEpoch === epochBefore) {
      setPendingFlag(false);
      liveStatus = 'synced';
    } else {
      liveStatus = 'pending';
    }
    lastErrorMsg = '';
    notifySyncStatus();
    return res;
  } catch (err) {
    lastErrorMsg = err?.message || 'Gagal menyinkronkan ke database.';
    setPendingFlag(true);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      liveStatus = 'offline';
    } else if (!readTokenCache()) {
      liveStatus = 'auth_needed';
    } else {
      liveStatus = 'error';
    }
    notifySyncStatus();
    throw err;
  }
}

export function markDirtyAndScheduleSync() {
  mutationEpoch += 1;
  setPendingFlag(true);
  const url = getGasUrl();
  if (!url) {
    liveStatus = 'unconfigured';
    notifySyncStatus();
    return;
  }
  if (!readTokenCache()) {
    liveStatus = 'auth_needed';
    notifySyncStatus();
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    liveStatus = 'offline';
    notifySyncStatus();
    return;
  }
  liveStatus = 'pending';
  notifySyncStatus();
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => {
    autoSyncTimer = null;
    flushAutoSync();
  }, AUTO_SYNC_DEBOUNCE_MS);
}

export async function flushAutoSync() {
  clearTimeout(autoSyncTimer);
  autoSyncTimer = null;

  if (!getGasUrl()) return null;
  if (!readTokenCache()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    liveStatus = 'offline';
    notifySyncStatus();
    return null;
  }

  if (inFlightSync) {
    return inFlightSync;
  }

  const run = (async () => {
    let lastRes = null;
    try {
      while (hasPendingSync() && readTokenCache()) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
        const beforeEpoch = mutationEpoch;
        lastRes = await syncUpGas({ isAuto: true });
        if (mutationEpoch === beforeEpoch) break;
      }
      return lastRes;
    } catch {
      return null;
    }
  })();

  inFlightSync = run;
  notifySyncStatus();
  try {
    return await run;
  } finally {
    inFlightSync = null;
    notifySyncStatus();
  }
}

export async function pullLatestFromDb({ silent = true, force = false } = {}) {
  if (!getGasUrl() || !readTokenCache()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    liveStatus = 'offline';
    notifySyncStatus();
    return null;
  }
  if (inFlightSync) return inFlightSync;

  // Jika ada perubahan lokal tertunda, kirim & merge ke server terlebih dahulu agar editan tidak hilang
  if (hasPendingSync()) {
    return flushAutoSync();
  }

  if (!force) {
    const last = Date.parse(readLastSyncedAt() || '');
    if (Number.isFinite(last) && Date.now() - last < 15000) {
      return null;
    }
  }

  const run = (async () => {
    try {
      return await syncDownGas({ silent });
    } catch {
      return null;
    }
  })();

  inFlightSync = run;
  notifySyncStatus();
  try {
    return await run;
  } finally {
    inFlightSync = null;
    notifySyncStatus();
  }
}

export function initAutoSync() {
  if (typeof window === 'undefined' || autoSyncInitialized) return;
  autoSyncInitialized = true;

  window.addEventListener('online', () => {
    if (getGasUrl() && readTokenCache()) {
      if (hasPendingSync()) flushAutoSync();
      else pullLatestFromDb({ silent: true, force: true });
    } else {
      notifySyncStatus();
    }
  });

  window.addEventListener('offline', () => {
    liveStatus = 'offline';
    notifySyncStatus();
  });

  window.addEventListener('focus', () => {
    if (getAuthSession() && getGasUrl() && readTokenCache()) {
      pullLatestFromDb({ silent: true });
    }
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && getAuthSession() && getGasUrl() && readTokenCache()) {
        pullLatestFromDb({ silent: true });
      }
    });
  }

  autoPullInterval = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (getAuthSession() && getGasUrl() && readTokenCache()) {
      if (hasPendingSync()) flushAutoSync();
      else pullLatestFromDb({ silent: true });
    }
  }, AUTO_PULL_INTERVAL_MS);

  // Sinkronkan antrean tersisa dari sesi sebelumnya saat aplikasi dibuka kembali
  if (getAuthSession() && getGasUrl() && readTokenCache()) {
    if (hasPendingSync()) {
      setTimeout(() => flushAutoSync(), 800);
    } else {
      setTimeout(() => pullLatestFromDb({ silent: true, force: true }), 800);
    }
  }
  notifySyncStatus();
}

export function clearLocalSyncToken() {
  writeTokenCache(null);
  liveStatus = getGasUrl() ? 'auth_needed' : 'unconfigured';
  notifySyncStatus();
}

export function setGasUrlFromSync(url) {
  const clean = String(url || '').trim();
  setSavedServerUrl(clean);
  setMeta({ gasUrl: clean });
  liveStatus = clean ? (readTokenCache() ? 'synced' : 'auth_needed') : 'unconfigured';
  notifySyncStatus();
}
