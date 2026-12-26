/**
 * PerangkatAjar Pro — Server Uji Lokal (tanpa GitHub & tanpa Google Spreadsheet)
 *
 * Cara kerja:
 *  1. Menyajikan berkas aplikasi (index.html, css, js, icons) dari folder induk.
 *  2. Menjalankan Kode.gs ASLI (backend Google Apps Script) di dalam sandbox Node.js
 *     dengan layanan Google tiruan (SpreadsheetApp, PropertiesService, CacheService, dst.)
 *     sehingga login Admin/Guru, sinkronisasi, dan keamanan berperilaku sama seperti produksi.
 *  3. Menyimpan "Spreadsheet" tiruan ke berkas JSON: local-server/data/db.json
 *
 * Tanpa dependensi npm. Cukup Node.js 18+.
 *   Jalankan : node local-server/server.mjs [port]
 *   Reset DB : node local-server/server.mjs --reset
 */
import crypto from 'node:crypto';
import { exec } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DB_FILE = process.env.PA_DB_FILE ? path.resolve(process.env.PA_DB_FILE) : path.join(HERE, 'data', 'db.json');
const DATA_DIR = path.dirname(DB_FILE);
const GAS_FILE = path.join(ROOT, 'Kode.gs');

const args = process.argv.slice(2);
const FLAG_RESET = args.includes('--reset');
const FLAG_NO_OPEN = args.includes('--no-open');
const portArg = args.find((a) => /^\d{2,5}$/.test(a));
const START_PORT = Number(process.env.PORT || portArg || 8787);

/* ------------------------------------------------------------------ */
/* Penyimpanan JSON (pengganti Google Spreadsheet + Script Properties) */
/* ------------------------------------------------------------------ */
function emptyDb() {
  return { sheets: {}, props: {}, cache: {} };
}

function loadDb() {
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return {
      sheets: raw.sheets || {},
      props: raw.props || {},
      cache: raw.cache || {}
    };
  } catch {
    return emptyDb();
  }
}

if (FLAG_RESET) {
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
  console.log('✔ Database lokal direset. Akun awal kembali ke: admin / admin123');
  process.exit(0);
}

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = loadDb();

function saveDb() {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}

/* ------------------------------------------------------------------ */
/* Tiruan layanan Google Apps Script                                   */
/* ------------------------------------------------------------------ */
class MockRange {
  constructor(sheet, row, col, numRows, numCols) {
    this.sheet = sheet;
    this.row = row;
    this.col = col;
    this.numRows = numRows;
    this.numCols = numCols;
  }

  getValues() {
    const out = [];
    for (let i = 0; i < this.numRows; i++) {
      const line = [];
      for (let j = 0; j < this.numCols; j++) {
        line.push(this.sheet.get(this.row + i, this.col + j));
      }
      out.push(line);
    }
    return out;
  }

  setValues(matrix) {
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix[i].length; j++) {
        this.sheet.set(this.row + i, this.col + j, matrix[i][j]);
      }
    }
    return this;
  }

  clearContent() {
    for (let i = 0; i < this.numRows; i++) {
      for (let j = 0; j < this.numCols; j++) {
        this.sheet.set(this.row + i, this.col + j, '');
      }
    }
    return this;
  }

  setFontWeight() {
    return this;
  }

  setNumberFormat() {
    return this;
  }
}

class MockSheet {
  constructor(name, store) {
    this.name = name;
    this.store = store; // { rows: [][], maxRows }
  }

  getName() {
    return this.name;
  }

  get(row, col) {
    const line = this.store.rows[row - 1];
    if (!line) return '';
    const v = line[col - 1];
    return v === undefined || v === null ? '' : v;
  }

  set(row, col, value) {
    while (this.store.rows.length < row) this.store.rows.push([]);
    const line = this.store.rows[row - 1];
    while (line.length < col) line.push('');
    line[col - 1] = value === undefined || value === null ? '' : value;
  }

  getLastRow() {
    const rows = this.store.rows;
    for (let r = rows.length - 1; r >= 0; r--) {
      if (rows[r].some((v) => v !== '' && v !== null && v !== undefined)) return r + 1;
    }
    return 0;
  }

  getMaxRows() {
    return Math.max(this.store.maxRows, this.store.rows.length);
  }

  insertRowsAfter(position, howMany) {
    this.store.maxRows = Math.max(this.getMaxRows(), position) + howMany;
  }

  setFrozenRows() {}

  getRange(row, col, numRows = 1, numCols = 1) {
    return new MockRange(this, row, col, numRows, numCols);
  }
}

const mockSpreadsheet = {
  getName: () => 'PerangkatAjar Pro — Database Lokal (uji coba)',
  getSheetByName(name) {
    const store = db.sheets[name];
    return store ? new MockSheet(name, store) : null;
  },
  insertSheet(name) {
    db.sheets[name] = { rows: [], maxRows: 1000 };
    return new MockSheet(name, db.sheets[name]);
  }
};

const mockProps = {
  getProperty: (k) => (Object.prototype.hasOwnProperty.call(db.props, k) ? db.props[k] : null),
  setProperty(k, v) {
    db.props[k] = String(v);
    return this;
  },
  setProperties(obj, deleteAll) {
    if (deleteAll) db.props = {};
    Object.keys(obj || {}).forEach((k) => {
      db.props[k] = String(obj[k]);
    });
    return this;
  },
  deleteProperty(k) {
    delete db.props[k];
    return this;
  },
  getProperties: () => ({ ...db.props })
};

const mockCache = {
  get(k) {
    const hit = db.cache[k];
    if (!hit) return null;
    if (hit.expiresAt && hit.expiresAt <= Date.now()) {
      delete db.cache[k];
      return null;
    }
    return hit.value;
  },
  put(k, v, ttlSeconds) {
    db.cache[k] = { value: String(v), expiresAt: Date.now() + (Number(ttlSeconds) || 600) * 1000 };
  },
  remove(k) {
    delete db.cache[k];
  }
};

function createOutput(text) {
  return {
    setMimeType() {
      return this;
    },
    getContent: () => text
  };
}

function buildSandbox() {
  return {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => mockSpreadsheet },
    PropertiesService: { getScriptProperties: () => mockProps },
    CacheService: { getScriptCache: () => mockCache },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    ContentService: {
      MimeType: { JSON: 'JSON', TEXT: 'TEXT' },
      createTextOutput: createOutput
    },
    Utilities: {
      Charset: { UTF_8: 'UTF_8' },
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      getUuid: () => crypto.randomUUID(),
      computeDigest(_algo, value) {
        const buf = crypto.createHash('sha256').update(String(value), 'utf8').digest();
        return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
      }
    }
  };
}

let gasContext = null;
let gasMtime = 0;

function getGasContext() {
  const mtime = fs.statSync(GAS_FILE).mtimeMs;
  if (!gasContext || mtime !== gasMtime) {
    const code = fs.readFileSync(GAS_FILE, 'utf8');
    gasContext = vm.createContext(buildSandbox());
    vm.runInContext(code, gasContext, { filename: 'Kode.gs' });
    gasMtime = mtime;
    console.log('↻ Kode.gs dimuat' + (gasMtime ? '' : ''));
  }
  return gasContext;
}

function runGas(fnName, event) {
  const ctx = getGasContext();
  const out = ctx[fnName](event);
  return out && typeof out.getContent === 'function' ? out.getContent() : JSON.stringify({ ok: false, error: 'Respons kosong' });
}

/* ------------------------------------------------------------------ */
/* Server HTTP                                                         */
/* ------------------------------------------------------------------ */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.gs': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

const BLOCKED_TOP = new Set(['local-server', 'aplikasi-perangkat-ajarpro', 'node_modules']);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function readBody(req, limitBytes = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...CORS
  });
  res.end(text);
}

async function handleExec(req, res) {
  if (req.method === 'GET') {
    sendJson(res, 200, runGas('doGet', {}));
    return;
  }
  const body = await readBody(req);
  let action = '?';
  try {
    action = JSON.parse(body).action || '?';
  } catch {
    // biarkan Kode.gs yang melaporkan JSON tidak valid
  }
  const started = Date.now();
  const text = runGas('doPost', { postData: { contents: body } });
  saveDb();
  let ok = false;
  let errMsg = '';
  try {
    const parsed = JSON.parse(text);
    ok = Boolean(parsed.ok);
    errMsg = parsed.error || '';
  } catch {
    // abaikan
  }
  const stamp = new Date().toLocaleTimeString('id-ID');
  console.log(`${stamp}  ${ok ? '✔' : '✘'} ${String(action).padEnd(10)} ${Date.now() - started}ms${errMsg ? '  → ' + errMsg : ''}`);
  sendJson(res, 200, text);
}

async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const abs = path.normalize(path.join(ROOT, rel));
  const relFromRoot = path.relative(ROOT, abs);
  const segments = relFromRoot.split(path.sep);
  if (
    relFromRoot.startsWith('..') ||
    path.isAbsolute(relFromRoot) ||
    BLOCKED_TOP.has(segments[0].toLowerCase()) ||
    segments.some((s) => s.startsWith('.'))
  ) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Tidak ditemukan');
    return;
  }
  try {
    const stat = await fs.promises.stat(abs);
    if (!stat.isFile()) throw new Error('bukan berkas');
    const data = await fs.promises.readFile(abs);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Tidak ditemukan');
  }
}

function createServer(port) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

      if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS);
        res.end();
        return;
      }

      if (url.pathname === '/exec') {
        await handleExec(req, res);
        return;
      }

      // Buka aplikasi otomatis terhubung ke database lokal (tanpa mengetik URL server)
      if ((url.pathname === '/' || url.pathname === '/index.html') && !url.searchParams.has('server')) {
        const host = req.headers.host || `localhost:${port}`;
        res.writeHead(302, {
          Location: `/?server=${encodeURIComponent(`http://${host}/exec`)}`,
          'Cache-Control': 'no-store'
        });
        res.end();
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        res.end();
        return;
      }
      await serveStatic(req, res, url);
    } catch (err) {
      console.error('Kesalahan server:', err);
      if (!res.headersSent) {
        sendJson(res, 500, JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }));
      } else {
        res.end();
      }
    }
  });
}

function listen(port, attemptsLeft = 10) {
  const server = createServer(port);
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.log(`Port ${port} sedang dipakai, mencoba port ${port + 1} ...`);
      listen(port + 1, attemptsLeft - 1);
      return;
    }
    console.error('Gagal menjalankan server:', err.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const appUrl = `http://localhost:${port}/`;
    console.log('');
    console.log('══════════════════════════════════════════════════════════');
    console.log('  PerangkatAjar Pro — MODE UJI LOKAL (tanpa GitHub/Sheets)');
    console.log('══════════════════════════════════════════════════════════');
    console.log(`  Aplikasi     : ${appUrl}`);
    console.log(`  API database : http://localhost:${port}/exec`);
    console.log(`  Berkas data  : ${path.relative(ROOT, DB_FILE)}`);
    console.log('  Akun awal    : admin / admin123  (Admin Sekolah)');
    console.log('  Guru         : dibuat Admin lewat menu Guru (NIP/NIK 16–18 digit)');
    console.log('  Reset data   : jalankan reset-database-lokal.bat');
    console.log('  Berhenti     : tekan Ctrl+C');
    console.log('══════════════════════════════════════════════════════════');
    console.log('');
    if (!FLAG_NO_OPEN) {
      const opener =
        process.platform === 'win32'
          ? `start "" "${appUrl}"`
          : process.platform === 'darwin'
            ? `open "${appUrl}"`
            : `xdg-open "${appUrl}"`;
      exec(opener, () => {});
    }
  });
}

process.on('SIGINT', () => {
  saveDb();
  console.log('\nServer lokal dihentikan. Data tersimpan di local-server/data/db.json');
  process.exit(0);
});

getGasContext();
listen(START_PORT);
