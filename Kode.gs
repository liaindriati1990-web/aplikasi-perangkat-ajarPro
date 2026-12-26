/**
 * PerangkatAjar Pro — Backend Google Apps Script (v1.7.1)
 * Mode Ringan & Cepat — Terhubung ke 3 tab Google Sheets:
 *   _meta          : identitas sekolah, logo, kepsek, tahun ajaran, pengaturan & kredensial admin
 *   guru           : akun login, profil guru & kolom mapelJson (daftar mapel yang diampu per guru)
 *   mapelTambahan  : katalog mata pelajaran tambahan opsional milik sekolah (muatan lokal/khusus)
 *
 * Mapel bawaan (205 preset SD–SMK) dan seluruh data perangkat pembelajaran (APE, CP-TP-ATP, PROTA,
 * PROMES, KKTP, Modul Ajar, LKPD, Asesmen & Bank Soal) disimpan lokal di frontend (IndexedDB / localStorage)
 * agar aplikasi jauh lebih cepat dan hemat kuota server.
 *
 * Fitur Keamanan & Integritas Data:
 * - Autentikasi SHA-256 + random salt di PropertiesService & akun Admin/Guru
 * - Endpoint userLogin (verifikasi akun Admin & Guru + isolasi data Guru)
 * - Rate limit & lockout sementara (maks. 5 percobaan gagal -> kunci 15 menit)
 * - Token sesi berumur 6 jam di CacheService
 * - Endpoint doPost (ping, authLogin, userLogin, authLogout, authUpdate, syncDown, syncUp)
 * - LockService.getScriptLock() pada setiap operasi tulis
 * - Merge by ID berbasis updatedAt terbaru & soft delete (isDeleted)
 * - Merge sheet _meta + chunking base64 45.000 karakter untuk logo instansi/sekolah
 * - Format teks murni '@' untuk kolom teks agar NIP/username tidak terkonversi Sheets
 */

var SHEET_SCHEMAS = {
  _meta: ['key', 'value', 'updatedAt'],
  guru: [
    'id', 'username', 'nama', 'nip', 'email', 'telepon',
    'passwordSalt', 'passwordHash', 'isDefaultPwd', 'status',
    'catatan', 'mapelJson', 'updatedAt', 'isDeleted'
  ],
  mapelTambahan: [
    'id', 'kodeMapel', 'namaMapel', 'jenjang', 'fase', 'kelas',
    'jpPerMinggu', 'menitPerJp', 'kurikulum', 'status',
    'catatan', 'updatedAt', 'isDeleted'
  ]
};

var DATA_TABLES = ['guru', 'mapelTambahan'];

var TEXT_COLUMNS = [
  'id', 'guruId', 'mapelId', 'tpId', 'protaId', 'modulId', 'asesmenId', 'kodeTp', 'kodeMapel',
  'username', 'isDefaultPwd', 'kelas', 'semester', 'pertemuanKe', 'tahunAjaran', 'nip', 'nipKepsek',
  'nipGuru', 'npsn', 'telepon', 'kunciJawaban', 'updatedAt', 'isDeleted'
];

var NUMERIC_COLUMNS = {
  jpPerMinggu: true,
  menitPerJp: true,
  totalPekan: true,
  totalPekanTidakEfektif: true,
  totalPekanEfektif: true,
  totalJamEfektif: true,
  cadanganJp: true,
  jamEfektifIntrakurikuler: true,
  urutan: true,
  alokasiJp: true,
  totalJpTarget: true,
  batasTuntas: true,
  alokasiMenit: true,
  durasiMenit: true,
  totalSkorTarget: true,
  nomorUrut: true,
  skorMaks: true
};

var CHUNK_SIZE = 45000;
var SESSION_TTL_SECONDS = 21600; // 6 jam
var MAX_LOGIN_ATTEMPTS = 5;
var LOCKOUT_MS = 15 * 60 * 1000; // 15 menit
var DEFAULT_INIT_PASSWORD = 'guru123';

function doGet() {
  return jsonOut({
    ok: true,
    app: 'PerangkatAjar Pro GAS Backend',
    version: '1.8.0',
    syncMode: 'meta-guru-mapelTambahan',
    info: 'Mode cepat: menyinkronkan _meta, guru & mapelTambahan. Gunakan POST (doPost) untuk autentikasi dan sinkronisasi.'
  });
}

function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var req = JSON.parse(rawBody);
    var action = String(req.action || '');

    ensureAuthInitialized_();

    if (action === 'ping') {
      return jsonOut(handlePing_());
    }
    if (action === 'authLogin') {
      return jsonOut(handleAuthLogin_(req));
    }
    if (action === 'userLogin') {
      return jsonOut(handleUserLogin_(req));
    }
    if (action === 'authLogout') {
      return jsonOut(handleAuthLogout_(req));
    }
    if (action === 'authUpdate') {
      return jsonOut(handleAuthUpdate_(req));
    }
    if (action === 'syncDown') {
      return jsonOut(handleSyncDown_(req));
    }
    if (action === 'syncUp') {
      return jsonOut(handleSyncUp_(req));
    }

    return jsonOut({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* =========================================================
   KEAMANAN: SHA-256 + RANDOM SALT + LOCKOUT + SESI 6 JAM
   ========================================================= */

function computeSha256Hex_(salt, secret) {
  var raw = String(salt) + '::' + String(secret);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  var hex = [];
  for (var i = 0; i < bytes.length; i++) {
    var v = bytes[i] < 0 ? 256 + bytes[i] : bytes[i];
    hex.push(('0' + v.toString(16)).slice(-2));
  }
  return hex.join('');
}

function timingSafeEqualStr_(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  var len = Math.max(sa.length, sb.length);
  var diff = sa.length ^ sb.length;
  for (var i = 0; i < len; i++) {
    diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function issueSessionToken_(salt, nowMs, extra) {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var sessionData = {
    salt: String(salt || ''),
    role: (extra && extra.role) || 'admin',
    guruId: (extra && extra.guruId) || '',
    username: (extra && extra.username) || '',
    tokenKind: (extra && extra.tokenKind) || 'server',
    issuedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + SESSION_TTL_SECONDS * 1000).toISOString()
  };
  CacheService.getScriptCache().put('SES_' + token, JSON.stringify(sessionData), SESSION_TTL_SECONDS);
  return { token: token, expiresAt: sessionData.expiresAt };
}

function ensureAuthInitialized_() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('AUTH_HASH') || !props.getProperty('AUTH_SALT')) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(10000)) {
      try {
        if (!props.getProperty('AUTH_HASH') || !props.getProperty('AUTH_SALT')) {
          var salt = Utilities.getUuid();
          var hash = computeSha256Hex_(salt, DEFAULT_INIT_PASSWORD);
          props.setProperties({
            AUTH_SALT: salt,
            AUTH_HASH: hash,
            AUTH_IS_DEFAULT: 'true',
            AUTH_FAIL_COUNT: '0',
            AUTH_LOCK_UNTIL: '0'
          });
        }
      } finally {
        lock.releaseLock();
      }
    }
  }
}

/**
 * Opsional: jalankan fungsi ini langsung dari editor Apps Script untuk mengganti sandi awal.
 */
function initSpreadsheetDanResetSandi(sandiBaru) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Gagal mendapatkan kunci script.');
  try {
    ensureAllSheets_();
    var pwd = String(sandiBaru || DEFAULT_INIT_PASSWORD);
    var salt = Utilities.getUuid();
    PropertiesService.getScriptProperties().setProperties({
      AUTH_SALT: salt,
      AUTH_HASH: computeSha256Hex_(salt, pwd),
      AUTH_IS_DEFAULT: pwd === DEFAULT_INIT_PASSWORD ? 'true' : 'false',
      AUTH_FAIL_COUNT: '0',
      AUTH_LOCK_UNTIL: '0'
    });
    return 'Spreadsheet siap dan sandi telah diperbarui.';
  } finally {
    lock.releaseLock();
  }
}

function handlePing_() {
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    ok: true,
    app: 'PerangkatAjar Pro',
    version: '1.8.0',
    syncMode: 'meta-guru-mapelTambahan',
    spreadsheetName: ss ? ss.getName() : '-',
    tabsReady: Object.keys(SHEET_SCHEMAS),
    isDefaultPassword: props.getProperty('AUTH_IS_DEFAULT') === 'true',
    serverTime: new Date().toISOString()
  };
}

function isRowDeleted_(row) {
  return row && (row.isDeleted === true || String(row.isDeleted || '').toLowerCase() === 'true');
}

function sanitizeMetaForGuru_(meta) {
  var out = {};
  var keys = Object.keys(meta || {});
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === 'adminPasswordSalt' || k === 'adminPasswordHash' || k === 'adminIsDefaultPwd' || k === 'aiApiKey') {
      continue;
    }
    out[k] = meta[k];
  }
  return out;
}

function buildScopedPayloadForGuru_(ss, guruId) {
  var metaWrap = readMetaObject_(ss);
  var data = {
    _meta: sanitizeMetaForGuru_(metaWrap.meta),
    _metaTimestamps: {}
  };
  var allGurus = readTableRecords_(ss, 'guru', metaWrap.overflow);
  var myGuruRows = [];
  for (var g = 0; g < allGurus.length; g++) {
    if (String(allGurus[g].id) === String(guruId)) {
      myGuruRows.push(allGurus[g]);
    }
  }
  data.guru = myGuruRows;
  data.mapelTambahan = readTableRecords_(ss, 'mapelTambahan', metaWrap.overflow);
  return data;
}

function buildFullPayload_(ss) {
  var metaWrap = readMetaObject_(ss);
  var data = { _meta: metaWrap.meta, _metaTimestamps: metaWrap.timestamps };
  for (var i = 0; i < DATA_TABLES.length; i++) {
    var t = DATA_TABLES[i];
    data[t] = readTableRecords_(ss, t, metaWrap.overflow);
  }
  return data;
}

function handleUserLogin_(req) {
  var username = String(req.username || '').trim().toLowerCase();
  var password = String(req.password || '');
  if (!username || !password) {
    return { ok: false, error: 'Username dan kata sandi wajib diisi.' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server sedang sibuk, silakan coba sesaat lagi.' };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var nowMs = Date.now();
    var lockUntil = Number(props.getProperty('AUTH_LOCK_UNTIL') || 0);
    if (lockUntil > nowMs) {
      var sisaMenit = Math.ceil((lockUntil - nowMs) / 60000);
      return {
        ok: false,
        locked: true,
        error: 'Terlalu banyak percobaan gagal. Akun terkunci sementara selama ' + sisaMenit + ' menit.'
      };
    }

    var ss = ensureAllSheets_();
    var metaWrap = readMetaObject_(ss);
    var meta = metaWrap.meta || {};
    var adminUsername = String(meta.adminUsername || 'admin').trim().toLowerCase();

    if (username === adminUsername) {
      var admOk = false;
      var admSalt = String(meta.adminPasswordSalt || '');
      var admHash = String(meta.adminPasswordHash || '');
      if (admSalt && admHash) {
        admOk = timingSafeEqualStr_(computeSha256Hex_(admSalt, password), admHash);
      } else {
        var srvSalt = props.getProperty('AUTH_SALT') || '';
        var srvHash = props.getProperty('AUTH_HASH') || '';
        admOk =
          timingSafeEqualStr_(password, 'admin123') ||
          (srvSalt && srvHash && timingSafeEqualStr_(computeSha256Hex_(srvSalt, password), srvHash));
        // Database baru yang belum memiliki kredensial Admin: simpan hash default ke _meta otomatis
        if (admOk) {
          var initAdmSalt = Utilities.getUuid();
          var initAdmPwd = timingSafeEqualStr_(password, 'admin123') ? 'admin123' : password;
          var initNow = new Date().toISOString();
          meta.adminUsername = meta.adminUsername || 'admin';
          meta.adminNama = meta.adminNama || 'Administrator Sekolah';
          meta.adminPasswordSalt = initAdmSalt;
          meta.adminPasswordHash = computeSha256Hex_(initAdmSalt, initAdmPwd);
          meta.adminIsDefaultPwd = initAdmPwd === 'admin123' ? 'true' : 'false';
          admSalt = meta.adminPasswordSalt;
          var initTs = metaWrap.timestamps || {};
          initTs.adminUsername = initNow;
          initTs.adminNama = initNow;
          initTs.adminPasswordSalt = initNow;
          initTs.adminPasswordHash = initNow;
          initTs.adminIsDefaultPwd = initNow;
          writeMetaObject_(ss, meta, initTs, initNow, metaWrap.overflow);
        }
      }
      if (admOk) {
        props.setProperties({ AUTH_FAIL_COUNT: '0', AUTH_LOCK_UNTIL: '0' });
        var issuedAdm = issueSessionToken_(admSalt || (props.getProperty('AUTH_SALT') || ''), nowMs, {
          role: 'admin',
          guruId: '',
          username: meta.adminUsername || 'admin',
          tokenKind: 'user'
        });
        return {
          ok: true,
          role: 'admin',
          token: issuedAdm.token,
          expiresAt: issuedAdm.expiresAt,
          isDefaultPassword: meta.adminIsDefaultPwd === 'true',
          user: {
            username: meta.adminUsername || 'admin',
            nama: meta.adminNama || 'Administrator Sekolah'
          },
          data: buildFullPayload_(ss)
        };
      }
    } else {
      var gurus = readTableRecords_(ss, 'guru', metaWrap.overflow);
      var matchedGuru = null;
      for (var i = 0; i < gurus.length; i++) {
        var g = gurus[i];
        if (isRowDeleted_(g)) continue;
        var gUser = String(g.username || '').trim().toLowerCase();
        var gNip = String(g.nip || '').replace(/[\s-]/g, '').toLowerCase();
        var gId = String(g.id || '').trim().toLowerCase();
        if (gUser === username || (gNip && gNip === username) || gId === username) {
          matchedGuru = g;
          break;
        }
      }
      if (matchedGuru) {
        if (String(matchedGuru.status || 'Aktif') === 'Nonaktif') {
          return { ok: false, error: 'Akun guru ini sedang dinonaktifkan oleh Admin Sekolah.' };
        }
        var gSalt = String(matchedGuru.passwordSalt || '');
        var gHash = String(matchedGuru.passwordHash || '');
        if (gSalt && gHash && timingSafeEqualStr_(computeSha256Hex_(gSalt, password), gHash)) {
          props.setProperties({ AUTH_FAIL_COUNT: '0', AUTH_LOCK_UNTIL: '0' });
          var issuedGuru = issueSessionToken_(gSalt, nowMs, {
            role: 'guru',
            guruId: matchedGuru.id,
            username: matchedGuru.username,
            tokenKind: 'user'
          });
          return {
            ok: true,
            role: 'guru',
            token: issuedGuru.token,
            expiresAt: issuedGuru.expiresAt,
            isDefaultPassword: String(matchedGuru.isDefaultPwd || '').toLowerCase() === 'true',
            user: {
              id: matchedGuru.id,
              username: matchedGuru.username,
              nama: matchedGuru.nama || matchedGuru.username,
              nip: matchedGuru.nip || '',
              salt: gSalt
            },
            data: buildScopedPayloadForGuru_(ss, matchedGuru.id)
          };
        }
      }
    }

    var failCount = Number(props.getProperty('AUTH_FAIL_COUNT') || 0) + 1;
    if (failCount >= MAX_LOGIN_ATTEMPTS) {
      props.setProperties({
        AUTH_FAIL_COUNT: '0',
        AUTH_LOCK_UNTIL: String(nowMs + LOCKOUT_MS)
      });
      return {
        ok: false,
        locked: true,
        error: '5 kali gagal masuk. Server dikunci selama 15 menit demi keamanan.'
      };
    }
    props.setProperty('AUTH_FAIL_COUNT', String(failCount));
    return {
      ok: false,
      error: 'Username atau kata sandi salah (sisa percobaan: ' + (MAX_LOGIN_ATTEMPTS - failCount) + ').'
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAuthLogin_(req) {
  var password = String(req.password || '');
  if (!password) {
    return { ok: false, error: 'Kata sandi wajib diisi.' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server sedang sibuk, silakan coba sesaat lagi.' };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var nowMs = Date.now();
    var lockUntil = Number(props.getProperty('AUTH_LOCK_UNTIL') || 0);
    if (lockUntil > nowMs) {
      var sisaMenit = Math.ceil((lockUntil - nowMs) / 60000);
      return {
        ok: false,
        locked: true,
        error: 'Terlalu banyak percobaan gagal. Akun terkunci sementara selama ' + sisaMenit + ' menit.'
      };
    }

    var salt = props.getProperty('AUTH_SALT') || '';
    var expectedHash = props.getProperty('AUTH_HASH') || '';
    var actualHash = computeSha256Hex_(salt, password);

    if (!timingSafeEqualStr_(actualHash, expectedHash)) {
      var failCount = Number(props.getProperty('AUTH_FAIL_COUNT') || 0) + 1;
      if (failCount >= MAX_LOGIN_ATTEMPTS) {
        props.setProperties({
          AUTH_FAIL_COUNT: '0',
          AUTH_LOCK_UNTIL: String(nowMs + LOCKOUT_MS)
        });
        return {
          ok: false,
          locked: true,
          error: '5 kali gagal masuk. Server dikunci selama 15 menit demi keamanan.'
        };
      }
      props.setProperty('AUTH_FAIL_COUNT', String(failCount));
      return {
        ok: false,
        error: 'Kata sandi salah (sisa percobaan: ' + (MAX_LOGIN_ATTEMPTS - failCount) + ').'
      };
    }

    // Login berhasil -> reset fail count & terbitkan token sesi 6 jam di CacheService
    props.setProperties({ AUTH_FAIL_COUNT: '0', AUTH_LOCK_UNTIL: '0' });
    var issued = issueSessionToken_(salt, nowMs);

    return {
      ok: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      isDefaultPassword: props.getProperty('AUTH_IS_DEFAULT') === 'true'
    };
  } finally {
    lock.releaseLock();
  }
}

function verifyToken_(token) {
  var clean = String(token || '').trim();
  if (!clean) return null;
  var raw = CacheService.getScriptCache().get('SES_' + clean);
  if (!raw) return null;
  try {
    var parsed = JSON.parse(raw);
    if (parsed.tokenKind === 'user') {
      return parsed;
    }
    var currentSalt = PropertiesService.getScriptProperties().getProperty('AUTH_SALT') || '';
    // Jika sandi/salt server telah diganti, otomatis cabut semua token server lama
    if (parsed.salt && currentSalt && !timingSafeEqualStr_(parsed.salt, currentSalt)) {
      CacheService.getScriptCache().remove('SES_' + clean);
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

function handleAuthLogout_(req) {
  var clean = String(req.token || '').trim();
  if (clean) {
    CacheService.getScriptCache().remove('SES_' + clean);
  }
  return { ok: true };
}

function handleAuthUpdate_(req) {
  var session = verifyToken_(req.token);
  if (!session) {
    return { ok: false, authRequired: true, error: 'Sesi habis atau tidak valid. Silakan masuk kembali.' };
  }

  var currentPassword = String(req.currentPassword || '');
  var newPassword = String(req.newPassword || '');
  if (newPassword.length < 6) {
    return { ok: false, error: 'Kata sandi baru minimal 6 karakter.' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server sibuk, coba sesaat lagi.' };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var oldSalt = props.getProperty('AUTH_SALT') || '';
    var oldHash = props.getProperty('AUTH_HASH') || '';
    if (!timingSafeEqualStr_(computeSha256Hex_(oldSalt, currentPassword), oldHash)) {
      return { ok: false, error: 'Kata sandi lama tidak cocok.' };
    }

    var newSalt = Utilities.getUuid();
    var newHash = computeSha256Hex_(newSalt, newPassword);
    props.setProperties({
      AUTH_SALT: newSalt,
      AUTH_HASH: newHash,
      AUTH_IS_DEFAULT: 'false',
      AUTH_FAIL_COUNT: '0',
      AUTH_LOCK_UNTIL: '0'
    });
    CacheService.getScriptCache().remove('SES_' + String(req.token || '').trim());
    var refreshed = issueSessionToken_(newSalt, Date.now());
    return {
      ok: true,
      token: refreshed.token,
      expiresAt: refreshed.expiresAt,
      message: 'Kata sandi server berhasil diperbarui dan sesi lama telah dicabut.'
    };
  } finally {
    lock.releaseLock();
  }
}

/* =========================================================
   GOOGLE SHEETS 11 TAB + CHUNKING + MERGE BY ID
   ========================================================= */

function ensureSheet_(ss, name, headers, formatCells) {
  var sh = ss.getSheetByName(name);
  var isNew = false;
  if (!sh) {
    sh = ss.insertSheet(name);
    isNew = true;
  }
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    isNew = true;
  } else {
    var firstRow = sh.getRange(1, 1, 1, headers.length).getValues()[0];
    var needsHeaderSync = false;
    for (var hi = 0; hi < headers.length; hi++) {
      if (String(firstRow[hi] || '').trim() !== headers[hi]) {
        needsHeaderSync = true;
        break;
      }
    }
    if (needsHeaderSync) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sh.setFrozenRows(1);
      isNew = true;
    }
  }
  if (isNew || formatCells) {
    applyTextFormats_(sh, headers);
  }
  return sh;
}

function ensureAllSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Skrip belum terikat pada file Google Spreadsheet.');
  var names = Object.keys(SHEET_SCHEMAS);
  for (var i = 0; i < names.length; i++) {
    ensureSheet_(ss, names[i], SHEET_SCHEMAS[names[i]], false);
  }
  return ss;
}

function applyTextFormats_(sh, headers) {
  var maxRows = Math.max(200, sh.getMaxRows());
  var isMeta = sh.getName() === '_meta';
  if (isMeta) {
    sh.getRange(1, 1, maxRows, headers.length).setNumberFormat('@');
    return;
  }
  // Format semua kolom non-numerik sebagai teks murni '@' agar teks seperti '=2x+5', '-5', atau '10-1' tidak berubah menjadi formula/tanggal
  for (var c = 0; c < headers.length; c++) {
    var colName = headers[c];
    if (!NUMERIC_COLUMNS[colName]) {
      sh.getRange(1, c + 1, maxRows, 1).setNumberFormat('@');
    }
  }
}

function coerceCellOut_(colName, rawVal) {
  if (colName === 'isDeleted' || colName === 'isHots') {
    if (rawVal === true || String(rawVal).toLowerCase() === 'true') return true;
    return false;
  }
  if (NUMERIC_COLUMNS[colName]) {
    if (rawVal === '' || rawVal === null || rawVal === undefined) return '';
    var num = Number(rawVal);
    return isNaN(num) ? 0 : num;
  }
  return rawVal === null || rawVal === undefined ? '' : String(rawVal);
}

var OVERFLOW_PREFIX = '[[__META_OVERFLOW__:';
var OVERFLOW_SUFFIX = ']]';

function readTableRecords_(ss, tableName, overflowStore) {
  var headers = SHEET_SCHEMAS[tableName];
  var sh = ensureSheet_(ss, tableName, headers, false);
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];

  var values = sh.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var rows = [];
  for (var r = 0; r < values.length; r++) {
    var rowArr = values[r];
    var idVal = String(rowArr[0] || '').trim();
    if (!idVal) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var cellOut = coerceCellOut_(headers[c], rowArr[c]);
      if (
        overflowStore &&
        typeof cellOut === 'string' &&
        cellOut.indexOf(OVERFLOW_PREFIX) === 0 &&
        cellOut.slice(-OVERFLOW_SUFFIX.length) === OVERFLOW_SUFFIX
      ) {
        var ovKey = cellOut.slice(OVERFLOW_PREFIX.length, -OVERFLOW_SUFFIX.length);
        if (overflowStore[ovKey] !== undefined) {
          cellOut = overflowStore[ovKey];
        }
      }
      obj[headers[c]] = cellOut;
    }
    rows.push(obj);
  }
  return rows;
}

function writeTableRecords_(ss, tableName, records, overflowOut) {
  var headers = SHEET_SCHEMAS[tableName];
  var sh = ensureSheet_(ss, tableName, headers, false);
  var oldLastRow = sh.getLastRow();

  if (!records || !records.length) {
    if (oldLastRow > 1) {
      sh.getRange(2, 1, oldLastRow - 1, headers.length).clearContent();
    }
    return;
  }

  if (sh.getMaxRows() < records.length + 1) {
    sh.insertRowsAfter(sh.getMaxRows(), records.length + 1 - sh.getMaxRows());
  }
  applyTextFormats_(sh, headers);

  var matrix = [];
  for (var r = 0; r < records.length; r++) {
    var rec = records[r];
    var recId = String(rec.id || r);
    var line = [];
    for (var c = 0; c < headers.length; c++) {
      var col = headers[c];
      var val = rec[col];
      var prepared;
      if (col === 'isDeleted' || col === 'isHots') {
        prepared = val === true || String(val).toLowerCase() === 'true' ? 'true' : 'false';
      } else if (!NUMERIC_COLUMNS[col]) {
        prepared = val === null || val === undefined ? '' : String(val);
      } else if (val === null || val === undefined || val === '') {
        prepared = '';
      } else {
        var nVal = Number(val);
        prepared = isNaN(nVal) ? '' : nVal;
      }

      if (typeof prepared === 'string' && prepared.length > CHUNK_SIZE && overflowOut) {
        var ovKey = '__ovf__' + tableName + '__' + recId + '__' + col;
        overflowOut[ovKey] = prepared;
        prepared = OVERFLOW_PREFIX + ovKey + OVERFLOW_SUFFIX;
      }
      line.push(prepared);
    }
    matrix.push(line);
  }

  // Tulis data baru terlebih dahulu SEBELUM menghapus baris sisa agar gagal tulis tidak pernah mengosongkan tabel
  sh.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  if (oldLastRow > matrix.length + 1) {
    sh.getRange(matrix.length + 2, 1, oldLastRow - (matrix.length + 1), headers.length).clearContent();
  }
}

function readMetaObject_(ss) {
  var headers = SHEET_SCHEMAS._meta;
  var sh = ensureSheet_(ss, '_meta', headers, false);
  var lastRow = sh.getLastRow();
  var meta = {};
  var overflow = {};
  var metaTimestamps = {};
  var chunkBuckets = {};

  if (lastRow <= 1) {
    return { meta: meta, timestamps: metaTimestamps, overflow: overflow };
  }

  var values = sh.getRange(2, 1, lastRow - 1, headers.length).getValues();
  for (var r = 0; r < values.length; r++) {
    var k = String(values[r][0] || '').trim();
    var v = values[r][1] === null || values[r][1] === undefined ? '' : String(values[r][1]);
    var ts = String(values[r][2] || '').trim();
    if (!k) continue;

    var chunkMatch = k.match(/^(.+)__chunk_(\d+)$/);
    if (chunkMatch) {
      var baseKey = chunkMatch[1];
      var chunkIdx = Number(chunkMatch[2]);
      if (!chunkBuckets[baseKey]) chunkBuckets[baseKey] = [];
      chunkBuckets[baseKey][chunkIdx] = v;
      if (baseKey.indexOf('__ovf__') !== 0 && ts && (!metaTimestamps[baseKey] || ts > metaTimestamps[baseKey])) {
        metaTimestamps[baseKey] = ts;
      }
    } else if (k.indexOf('__ovf__') === 0) {
      overflow[k] = v;
    } else {
      meta[k] = v;
      if (ts) metaTimestamps[k] = ts;
    }
  }

  var chunkKeys = Object.keys(chunkBuckets);
  for (var i = 0; i < chunkKeys.length; i++) {
    var bk = chunkKeys[i];
    if (bk.indexOf('__ovf__') === 0) {
      overflow[bk] = chunkBuckets[bk].join('');
    } else {
      meta[bk] = chunkBuckets[bk].join('');
    }
  }

  return { meta: meta, timestamps: metaTimestamps, overflow: overflow };
}

function writeMetaObject_(ss, mergedMeta, mergedTimestamps, nowIso, overflowMap) {
  var headers = SHEET_SCHEMAS._meta;
  var sh = ensureSheet_(ss, '_meta', headers, false);
  var oldLastRow = sh.getLastRow();

  var rows = [];
  var pushKeyVal = function(k, val, ts) {
    if (val.length > CHUNK_SIZE) {
      var count = Math.ceil(val.length / CHUNK_SIZE);
      for (var p = 0; p < count; p++) {
        rows.push([k + '__chunk_' + p, val.substring(p * CHUNK_SIZE, (p + 1) * CHUNK_SIZE), ts]);
      }
    } else {
      rows.push([k, val, ts]);
    }
  };

  var keys = Object.keys(mergedMeta || {});
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (!k || k === 'aiApiKey' || k.indexOf('__ovf__') === 0 || /__chunk_\d+$/.test(k)) continue;
    var val = mergedMeta[k] === null || mergedMeta[k] === undefined ? '' : String(mergedMeta[k]);
    var ts = (mergedTimestamps && mergedTimestamps[k]) || nowIso;
    pushKeyVal(k, val, ts);
  }

  var ovKeys = Object.keys(overflowMap || {});
  for (var j = 0; j < ovKeys.length; j++) {
    var ok = ovKeys[j];
    pushKeyVal(ok, String(overflowMap[ok] || ''), nowIso);
  }

  if (!rows.length) {
    if (oldLastRow > 1) {
      sh.getRange(2, 1, oldLastRow - 1, headers.length).clearContent();
    }
    return;
  }
  if (sh.getMaxRows() < rows.length + 1) {
    sh.insertRowsAfter(sh.getMaxRows(), rows.length + 1 - sh.getMaxRows());
  }
  applyTextFormats_(sh, headers);
  sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  if (oldLastRow > rows.length + 1) {
    sh.getRange(rows.length + 2, 1, oldLastRow - (rows.length + 1), headers.length).clearContent();
  }
}

function parseIsoMs_(iso) {
  if (!iso) return 0;
  var t = Date.parse(String(iso));
  return isNaN(t) ? 0 : t;
}

function mergeRowsById_(serverRows, clientRows) {
  var map = {};
  var order = [];

  for (var i = 0; i < serverRows.length; i++) {
    var sr = serverRows[i];
    if (!sr || !sr.id) continue;
    var sid = String(sr.id);
    if (!map[sid]) {
      order.push(sid);
      map[sid] = sr;
    } else if (parseIsoMs_(sr.updatedAt) >= parseIsoMs_(map[sid].updatedAt)) {
      map[sid] = sr;
    }
  }

  for (var j = 0; j < clientRows.length; j++) {
    var cr = clientRows[j];
    if (!cr || !cr.id) continue;
    var cid = String(cr.id);
    var cur = map[cid];
    if (!cur) {
      map[cid] = cr;
      order.push(cid);
    } else {
      var tServer = parseIsoMs_(cur.updatedAt);
      var tClient = parseIsoMs_(cr.updatedAt);
      if (tClient >= tServer) {
        map[cid] = cr;
      }
    }
  }

  var merged = [];
  for (var k = 0; k < order.length; k++) {
    merged.push(map[order[k]]);
  }
  return merged;
}

function handleSyncDown_(req) {
  var session = verifyToken_(req.token);
  if (!session) {
    return { ok: false, authRequired: true, error: 'Token sesi tidak valid atau sudah kedaluwarsa. Silakan masuk kembali.' };
  }
  var ss = ensureAllSheets_();
  var data =
    session.role === 'guru' && session.guruId
      ? buildScopedPayloadForGuru_(ss, session.guruId)
      : buildFullPayload_(ss);

  return {
    ok: true,
    syncedAt: new Date().toISOString(),
    data: data
  };
}

function handleSyncUp_(req) {
  var session = verifyToken_(req.token);
  if (!session) {
    return { ok: false, authRequired: true, error: 'Token sesi tidak valid atau sudah kedaluwarsa. Silakan masuk kembali.' };
  }
  var clientData = req.data || {};
  var isGuruScope = session.role === 'guru' && session.guruId;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'Operasi sinkronisasi sedang berlangsung di perangkat lain. Coba beberapa detik lagi.' };
  }

  try {
    var ss = ensureAllSheets_();
    var nowIso = new Date().toISOString();

    // 1. Merge _meta hanya bila sesi Admin (Guru tidak boleh menimpa identitas/kredensial sekolah)
    var serverMetaWrap = readMetaObject_(ss);
    var mergedMeta = {};
    var mergedTimestamps = {};
    var sk;
    for (sk in serverMetaWrap.meta) {
      mergedMeta[sk] = serverMetaWrap.meta[sk];
      mergedTimestamps[sk] = serverMetaWrap.timestamps[sk] || '';
    }

    if (!isGuruScope) {
      var clientMeta = clientData._meta || {};
      var clientMetaTsMap = clientData._metaTimestamps || {};
      var clientFallbackTs = String(clientData.metaUpdatedAt || '').trim();
      var ck;
      for (ck in clientMeta) {
        if (ck === 'aiApiKey' || ck.indexOf('__ovf__') === 0) continue;
        var explicitClientTs = String(clientMetaTsMap[ck] || '').trim();
        var cTs = explicitClientTs || clientFallbackTs;
        var sTs = String(mergedTimestamps[ck] || '');
        var serverHasValue = mergedMeta[ck] !== undefined && String(mergedMeta[ck]) !== '';

        if (!serverHasValue && !sTs) {
          mergedMeta[ck] = clientMeta[ck];
          mergedTimestamps[ck] = cTs || nowIso;
        } else if (cTs && (!sTs || parseIsoMs_(cTs) >= parseIsoMs_(sTs))) {
          mergedMeta[ck] = clientMeta[ck];
          mergedTimestamps[ck] = cTs;
        }
      }
    }

    var overflowOut = {};
    var stats = {};

    if (isGuruScope) {
      var targetGuruId = String(session.guruId);
      var sGurus = readTableRecords_(ss, 'guru', serverMetaWrap.overflow);
      var serverSelfGuru = null;
      for (var sgi = 0; sgi < sGurus.length; sgi++) {
        if (String(sGurus[sgi].id || '') === targetGuruId) {
          serverSelfGuru = sGurus[sgi];
          break;
        }
      }
      var cGurus = [];
      var rawCGurus = Array.isArray(clientData.guru) ? clientData.guru : [];
      for (var gi = 0; gi < rawCGurus.length; gi++) {
        var cg = rawCGurus[gi];
        if (String(cg.id || '') === targetGuruId) {
          // Lindungi kolom kewenangan Admin agar Guru tidak dapat mengubah username, status, atau menghapus akun sendiri
          if (serverSelfGuru) {
            cg = {
              id: serverSelfGuru.id,
              username: serverSelfGuru.username,
              nama: cg.nama !== undefined ? cg.nama : serverSelfGuru.nama,
              nip: serverSelfGuru.nip,
              email: cg.email !== undefined ? cg.email : serverSelfGuru.email,
              telepon: cg.telepon !== undefined ? cg.telepon : serverSelfGuru.telepon,
              passwordSalt: cg.passwordSalt || serverSelfGuru.passwordSalt,
              passwordHash: cg.passwordHash || serverSelfGuru.passwordHash,
              isDefaultPwd: cg.isDefaultPwd !== undefined ? cg.isDefaultPwd : serverSelfGuru.isDefaultPwd,
              status: serverSelfGuru.status,
              catatan: serverSelfGuru.catatan,
              mapelJson: serverSelfGuru.mapelJson !== undefined ? serverSelfGuru.mapelJson : '',
              updatedAt: cg.updatedAt || nowIso,
              isDeleted: serverSelfGuru.isDeleted
            };
          }
          cGurus.push(cg);
        }
      }
      var mergedGurus = mergeRowsById_(sGurus, cGurus);
      writeTableRecords_(ss, 'guru', mergedGurus, overflowOut);
      stats.guru = mergedGurus.length;

      writeMetaObject_(ss, mergedMeta, mergedTimestamps, nowIso, overflowOut);
      return {
        ok: true,
        syncedAt: nowIso,
        stats: stats,
        data: buildScopedPayloadForGuru_(ss, targetGuruId)
      };
    }

    // 2. Merge tabel _meta & guru secara penuh untuk Admin (perangkat ajar tetap frontend-only)
    var mergedPayload = { _meta: mergedMeta, _metaTimestamps: mergedTimestamps };
    for (var i = 0; i < DATA_TABLES.length; i++) {
      var t = DATA_TABLES[i];
      var sRows = readTableRecords_(ss, t, serverMetaWrap.overflow);
      var cRows = Array.isArray(clientData[t]) ? clientData[t] : [];
      var merged = mergeRowsById_(sRows, cRows);
      writeTableRecords_(ss, t, merged, overflowOut);
      mergedPayload[t] = merged;
      stats[t] = merged.length;
    }

    writeMetaObject_(ss, mergedMeta, mergedTimestamps, nowIso, overflowOut);

    return {
      ok: true,
      syncedAt: nowIso,
      stats: stats,
      data: mergedPayload
    };
  } finally {
    lock.releaseLock();
  }
}
