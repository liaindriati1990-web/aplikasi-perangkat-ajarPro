import { getSession, logout, updateGuruPasswordSelf } from '../auth.js';
import { TABLES } from '../config.js';
import { getPwaStatus, subscribePwa, triggerPwaInstall } from '../pwa.js';
import {
  exportBackup,
  getMeta,
  getState,
  getStorageEstimate,
  getStorageInfoSync,
  getStorageUsageBytes,
  getUi,
  importBackup,
  list,
  loadDemo,
  resetAll,
  setMeta,
  setUi,
  update
} from '../store.js';
import {
  authLoginGas,
  authLogoutGas,
  authUpdateGas,
  flushAutoSync,
  GAS_URL_HINT,
  getAutoSyncState,
  getGasUrl,
  isValidGasUrl,
  getSyncSession,
  pingGas,
  syncDownGas,
  syncUpGas
} from '../sync.js';
import { DEFAULT_THEME_ID, THEME_PRESETS, applyTheme, getThemePreset } from '../theme.js';
import {
  closeModal,
  confirmDialog,
  debounce,
  escapeHtml,
  openModal,
  promptDialog,
  toast
} from '../ui.js';
import { validasiNip } from '../validators.js';

let activeTab = 'akun'; // 'akun' | 'tema' | 'sistem' | 'sync'

export function openDeployGuideModal() {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Panduan Deploy Backend Google Apps Script (<code>Kode.gs</code>):</strong>
        Menghubungkan aplikasi dengan <strong>3 tab Google Sheets</strong> ringan (<code>_meta</code>, <code>guru</code> &amp; <code>mapelTambahan</code>) agar login &amp; sinkronisasi super cepat.
      </div>
    </div>
    <ol style="margin:0 0 12px 18px;padding:0;line-height:1.7;font-size:13px;color:var(--text-soft)">
      <li>Buat sebuah file baru di <strong>Google Sheets</strong> (misal: <em>Database PerangkatAjar Pro</em>).</li>
      <li>Klik menu <strong>Extensions (Ekstensi) → Apps Script</strong>.</li>
      <li>Hapus isi bawaan di <code>Code.gs</code>, lalu salin-tempel seluruh isi berkas <strong><code>Kode.gs</code></strong> dari repositori aplikasi ini dan tekan <strong>Save (Ctrl+S)</strong>.</li>
      <li>Klik tombol <strong>Deploy → New deployment (Deployment baru)</strong>.</li>
      <li>Pilih jenis <strong>Web app</strong>:
        <ul style="margin:4px 0 4px 16px">
          <li><em>Execute as:</em> <strong>Me (email Anda)</strong></li>
          <li><em>Who has access:</em> <strong>Anyone (Siapa saja)</strong></li>
        </ul>
      </li>
      <li>Klik <strong>Deploy</strong>, setujui izin akses Google Sheets, lalu salin <strong>Web App URL</strong> (berakhiran <code>/exec</code>).</li>
      <li>Tempel URL tersebut di kolom <strong>URL Web App GAS</strong> pada tab <strong>Sinkronisasi &amp; AI</strong>, klik <strong>Simpan URL</strong> → <strong>Uji Koneksi</strong>, lalu masuk dengan sandi awal <code>guru123</code> dan segera ubah sandi server Anda.</li>
    </ol>
    <div class="alert alert-warn" style="margin-bottom:0;font-size:12.5px">
      <div>
        <strong>Keamanan &amp; Kecepatan:</strong> Sandi disimpan sebagai hash <code>SHA-256 + random salt</code> di <code>PropertiesService</code>, dilengkapi <em>lockout</em> otomatis 15 menit setelah 5 kali salah sandi dan token sesi 6 jam. Database hanya menyimpan tab <code>_meta</code>, <code>guru</code>, dan <code>mapelTambahan</code> (mapel opsional sekolah); mapel bawaan &amp; seluruh perangkat ajar tersimpan lokal di frontend (<strong>IndexedDB</strong> berkapasitas besar).
      </div>
    </div>
  `;

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'btn';
  btnClose.textContent = 'Mengerti';
  btnClose.addEventListener('click', () => closeModal());

  openModal({
    title: 'Panduan Deploy Google Apps Script & Sheets (Mode Cepat: 3 Tab)',
    content: wrap,
    large: true,
    footerButtons: [btnClose]
  });
}

export function openChangeServerPwdModal(onDone) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <form id="gasPwdForm">
      <div class="field">
        <label for="gpOld">Kata Sandi Server Saat Ini <span class="req">*</span></label>
        <input class="input" id="gpOld" type="password" placeholder="Sandi awal bawaan: guru123" autocomplete="current-password" required />
      </div>
      <div class="field">
        <label for="gpNew">Kata Sandi Server Baru (min. 6 karakter) <span class="req">*</span></label>
        <input class="input" id="gpNew" type="password" placeholder="Buat sandi baru untuk server GAS" autocomplete="new-password" required />
      </div>
      <div class="field">
        <label for="gpConfirm">Ulangi Kata Sandi Server Baru <span class="req">*</span></label>
        <input class="input" id="gpConfirm" type="password" placeholder="Ketik ulang sandi baru" autocomplete="new-password" required />
      </div>
    </form>
  `;

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = 'Perbarui Sandi Server';

  const submitPwdChange = async () => {
    const currentPassword = wrap.querySelector('#gpOld').value;
    const newPassword = wrap.querySelector('#gpNew').value;
    const confirmPassword = wrap.querySelector('#gpConfirm').value;
    if (newPassword.length < 6) {
      toast('Kata sandi baru minimal 6 karakter.', 'warn');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('Konfirmasi kata sandi baru tidak cocok.', 'warn');
      return;
    }
    btnSave.disabled = true;
    try {
      await authUpdateGas({ currentPassword, newPassword });
      toast('Kata sandi server Google Apps Script berhasil diperbarui.', 'success');
      closeModal();
      onDone?.();
    } catch (err) {
      toast(err.message || 'Gagal memperbarui kata sandi server.', 'error');
    } finally {
      btnSave.disabled = false;
    }
  };

  wrap.querySelector('#gasPwdForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitPwdChange();
  });
  btnSave.addEventListener('click', submitPwdChange);

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: 'Ubah Kata Sandi Server Sinkronisasi GAS',
    content: wrap,
    footerButtons: [btnCancel, btnSave]
  });
}

function renderThemeCard(preset, activeThemeId) {
  const isSelected = preset.id === activeThemeId;
  const tagText = preset.category === 'gradient' ? (preset.isDark ? 'Gradasi Gelap' : 'Gradasi') : 'Solid';
  return `
    <button
      type="button"
      class="theme-card ${isSelected ? 'selected' : ''}"
      data-pick-theme="${escapeHtml(preset.id)}"
      aria-pressed="${isSelected ? 'true' : 'false'}"
    >
      <div class="theme-swatch" style="background:${escapeHtml(preset.swatch)}">
        <span>${isSelected ? '✓ Aktif' : 'Pilih'}</span>
        <span class="theme-swatch-badge">${tagText}</span>
      </div>
      <div class="theme-card-title">${escapeHtml(preset.name)}</div>
      <div class="theme-card-desc">${escapeHtml(preset.desc)}</div>
    </button>
  `;
}

function renderAkunTab({ ses, guruRow, myMapels }) {
  const isDefault = guruRow ? String(guruRow.isDefaultPwd) === 'true' : false;
  const nipCheck = validasiNip(guruRow?.nip || '');
  return `
    ${
      isDefault
        ? `
          <div class="alert alert-warn">
            <div>
              <strong>Keamanan Akun:</strong> Anda masih memakai kata sandi bawaan (<code>guru123</code>). Segera ganti dengan kata sandi pribadi di bawah ini.
            </div>
          </div>
        `
        : ''
    }
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Profil Guru Pengampu</h3>
            <p class="card-subtitle">Nama dan NIP Anda muncul otomatis di blok Tanda Tangan seluruh perangkat mapel yang diampu.</p>
          </div>
          <span class="badge badge-info">ID/Login: ${escapeHtml(guruRow?.nip || ses?.username || '-')}</span>
        </div>
        ${
          guruRow
            ? `
              <form id="guruProfileForm">
                <div class="field">
                  <label for="gpUsername">Username / NIP / NIK (ID Login Akun)</label>
                  <input class="input" id="gpUsername" value="${escapeHtml(guruRow.username || guruRow.nip || guruRow.id || '')}" readonly style="background:var(--surface-alt);cursor:not-allowed;font-family:monospace;font-weight:600" />
                  <span class="field-hint">Bersifat tetap (hanya baca). Hubungi Admin Sekolah jika terdapat kesalahan penulisan NIP / NIK.</span>
                </div>
                <div class="field">
                  <label for="gpNama">Nama Lengkap (beserta gelar) <span class="req">*</span></label>
                  <input class="input" id="gpNama" value="${escapeHtml(guruRow.nama)}" required />
                </div>
                <div class="grid-2">
                  <div class="field">
                    <label for="gpEmail">Email</label>
                    <input class="input" id="gpEmail" type="email" value="${escapeHtml(guruRow.email || '')}" />
                  </div>
                  <div class="field">
                    <label for="gpTelp">Nomor HP / WA</label>
                    <input class="input" id="gpTelp" value="${escapeHtml(guruRow.telepon || '')}" />
                  </div>
                </div>
                <button type="submit" class="btn btn-sm">💾 Simpan Profil Saya</button>
              </form>
            `
            : '<div class="field-hint">Anda masuk sebagai Admin Sekolah. Kelola akun lengkap melalui menu Pengaturan Sistem Admin.</div>'
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Ubah Kata Sandi Login Saya</h3>
            <p class="card-subtitle">Sandi disimpan aman sebagai hash SHA-256 + salt acak.</p>
          </div>
        </div>
        ${
          guruRow
            ? `
              <form id="guruSelfPwdForm">
                <div class="field">
                  <label for="gsCurPwd">Kata Sandi Saat Ini <span class="req">*</span></label>
                  <input class="input" id="gsCurPwd" type="password" autocomplete="current-password" required />
                </div>
                <div class="field">
                  <label for="gsNewPwd">Kata Sandi Baru (min. 6 karakter) <span class="req">*</span></label>
                  <input class="input" id="gsNewPwd" type="password" autocomplete="new-password" required />
                </div>
                <div class="field">
                  <label for="gsConfirmPwd">Ulangi Kata Sandi Baru <span class="req">*</span></label>
                  <input class="input" id="gsConfirmPwd" type="password" autocomplete="new-password" required />
                </div>
                <div class="flex gap-8" style="flex-wrap:wrap">
                  <button type="submit" class="btn btn-sm">🔐 Perbarui Kata Sandi</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" id="btnGuruLogoutCard">🚪 Keluar Sesi</button>
                </div>
              </form>
            `
            : '<button type="button" class="btn btn-danger-outline btn-sm" id="btnGuruLogoutCard">🚪 Keluar Sesi</button>'
        }
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Mata Pelajaran yang Ditugaskan (${myMapels.length})</h3>
          <p class="card-subtitle">Daftar mata pelajaran yang menjadi hak akses Anda (diatur oleh Admin Sekolah).</p>
        </div>
        <button type="button" class="btn btn-light btn-sm" id="btnExportJsonGuru">⬇ Unduh Cadangan JSON</button>
      </div>
      ${
        myMapels.length
          ? `<div class="chip-group">${myMapels
              .map(
                (m) =>
                  `<span class="chip selected">${escapeHtml(m.kodeMapel)} · ${escapeHtml(m.namaMapel)} (Kls ${escapeHtml(m.kelas)})</span>`
              )
              .join('')}</div>`
          : '<div class="field-hint">Belum ada mata pelajaran yang ditugaskan ke akun Anda. Hubungi Admin Sekolah.</div>'
      }
    </div>
  `;
}

function renderThemeTab() {
  const ui = getUi() || {};
  const activeThemeId = ui.themeId || DEFAULT_THEME_ID;
  const activePreset = getThemePreset(activeThemeId);
  const density = ui.uiDensity === 'kompak' ? 'kompak' : 'nyaman';
  const solidThemes = THEME_PRESETS.filter((t) => t.category === 'solid');
  const gradientThemes = THEME_PRESETS.filter((t) => t.category === 'gradient');

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Warna Tema Elegan — Solid Profesional</h3>
          <p class="card-subtitle">Palet solid bersih dengan kontras nyaman untuk penyusunan perangkat ajar harian.</p>
        </div>
        <span class="badge badge-info">Aktif: ${escapeHtml(activePreset.name)}</span>
      </div>
      <div class="theme-grid">
        ${solidThemes.map((t) => renderThemeCard(t, activeThemeId)).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Warna Tema Elegan — Gradasi Modern &amp; Mode Malam</h3>
          <p class="card-subtitle">Gradasi berkelas untuk topbar, tombol aksi, dan kartu ringkasan; kertas cetak tetap putih resmi.</p>
        </div>
        <button type="button" class="btn btn-light btn-xs" id="btnResetTheme">↺ Kembalikan Bawaan</button>
      </div>
      <div class="theme-grid">
        ${gradientThemes.map((t) => renderThemeCard(t, activeThemeId)).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Preferensi Tata Letak Sistem</h3>
          <p class="card-subtitle">Sesuaikan kepadatan ruang kerja dan perilaku menu samping agar paling nyaman di layar Anda.</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="fUiDensity">Kepadatan Tampilan Antarmuka</label>
          <select class="select" id="fUiDensity">
            <option value="nyaman" ${density === 'nyaman' ? 'selected' : ''}>Nyaman / Lega (Standar)</option>
            <option value="kompak" ${density === 'kompak' ? 'selected' : ''}>Kompak (Lebih Banyak Konten di Laptop 14")</option>
          </select>
        </div>
        <div class="field" style="justify-content:center">
          <span class="field-hint">
            Tip: Anda juga dapat mengaktifkan mode <strong>⚡ Auto</strong> pada header menu kiri agar bilah navigasi otomatis sembunyi saat tidak disentuh dan tampil saat kursor diarahkan ke tepi kiri.
          </span>
        </div>
      </div>
      <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
        <span class="field-hint">Klik simpan untuk mengunci pilihan tema dan kepadatan antarmuka.</span>
        <button type="button" class="btn btn-sm" id="btnSaveThemeGuru">💾 Simpan Tema &amp; Tampilan</button>
      </div>
    </div>
  `;
}

function renderSistemTab({ bytes, kb, pct, totalAktif }) {
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Cadangan &amp; Pemulihan Data (JSON)</h3>
            <p class="card-subtitle">Simpan seluruh data ke berkas komputer agar aman jika cache peramban dibersihkan.</p>
          </div>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <button type="button" class="btn" id="btnExportJson">⬇ Ekspor Cadangan JSON</button>
          <button type="button" class="btn btn-light" id="btnImportJson">⬆ Impor Cadangan JSON</button>
          <input type="file" id="fileImportJson" accept=".json,application/json" style="display:none" />
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Kapasitas Penyimpanan Lokal</h3>
            <p class="card-subtitle">Data perangkat ajar tersimpan offline-first di peramban dengan dukungan <strong>IndexedDB</strong> berkapasitas besar.</p>
          </div>
        </div>
        <div class="stat-box">
          <div class="flex-between">
            <span class="stat-label">Pemakaian Saat Ini</span>
            <span class="badge badge-info">${totalAktif} entri aktif</span>
          </div>
          <div class="stat-value">${kb} KB <span style="font-size:12.5px;font-weight:500" class="muted" id="guruStorageQuotaText">(memeriksa kuota browser...)</span></div>
          <div style="height:7px;background:var(--border);border-radius:999px;overflow:hidden;margin-top:8px">
            <div id="guruStorageBar" style="height:100%;width:${Math.max(2, pct)}%;background:var(--primary)"></div>
          </div>
          <div class="field-hint" style="margin-top:6px">Engine: <code>${escapeHtml(getStorageInfoSync().engine)}</code></div>
        </div>
      </div>
    </div>

    <div class="card" style="border-color:#fecaca">
      <div class="card-header">
        <div>
          <h3 class="card-title" style="color:var(--danger)">Data Contoh &amp; Penyetelan Ulang Sistem</h3>
          <p class="card-subtitle">Muat ulang contoh SMAN 1 Sukamaju (PAIBP Kepka BKPDM 020/2026 &amp; Pendidikan Pancasila BSKAP 046/2025) atau kosongkan seluruh data untuk memulai dari awal.</p>
        </div>
      </div>
      <div class="flex gap-8" style="flex-wrap:wrap">
        <button type="button" class="btn btn-soft" id="btnLoadDemo">↺ Muat Ulang Data Contoh</button>
        <button type="button" class="btn btn-danger-outline" id="btnResetAll">🗑 Reset / Kosongkan Semua Data</button>
      </div>
    </div>
  `;
}

function renderSyncAiTab({ meta, syncSession }) {
  const auto = getAutoSyncState();
  const lastTxt = auto.lastSyncedAt ? new Date(auto.lastSyncedAt).toLocaleString('id-ID') : 'Belum pernah';
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Sinkronisasi Database Sekolah (Mode Cepat: <code>_meta</code>, <code>guru</code> &amp; <code>mapelTambahan</code>)</h3>
          <p class="card-subtitle">Database cloud menyinkronkan profil/akun guru, identitas sekolah, dan mapel tambahan opsional agar cepat &amp; ringan. Mapel bawaan &amp; perangkat ajar tersimpan lokal di browser (IndexedDB).</p>
        </div>
        ${
          syncSession
            ? `<span class="badge badge-ok">Auto-Sync Aktif</span>`
            : `<span class="badge badge-muted">Belum Terhubung Sesi</span>`
        }
      </div>
      <div class="alert ${auto.status === 'synced' ? 'alert-info' : auto.status === 'error' ? 'alert-danger' : 'alert-warn'}" style="margin-bottom:12px">
        <div>
          Status Database: <strong>${escapeHtml(auto.status.toUpperCase())}</strong> · Terakhir tersinkron: <strong>${escapeHtml(lastTxt)}</strong>
          ${auto.pending ? ' · <em>Perubahan lokal menunggu terkirim</em>' : ''}
        </div>
      </div>

      <div class="field">
        <label for="fGasUrl">URL Web App Google Apps Script (<code>/exec</code>)</label>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <input class="input" id="fGasUrl" type="url" style="flex:1;min-width:240px" value="${escapeHtml(meta.gasUrl || getGasUrl())}" placeholder="https://script.google.com/macros/s/....../exec" />
          <button type="button" class="btn btn-sm" id="btnSaveGasUrlGuru">💾 Simpan URL</button>
          <button type="button" class="btn btn-light btn-sm" id="btnGasPing">🔄 Uji Koneksi (Ping)</button>
        </div>
        <span class="field-hint" id="gasPingStatus">Tempel URL hasil deploy <code>Kode.gs</code>, klik Simpan URL, lalu Uji Koneksi.</span>
      </div>

      ${
        syncSession
          ? `
            ${
              syncSession.isDefaultPassword
                ? `<div class="alert alert-warn">
                    <div>Server masih memakai sandi awal <code>guru123</code>. Demi keamanan data sekolah, segera ubah kata sandi server Anda.</div>
                    <button type="button" class="btn btn-soft btn-xs" id="btnWarnChangeGasPwd">Ubah Sandi</button>
                  </div>`
                : ''
            }
            <div class="flex-between" style="gap:8px;flex-wrap:wrap;margin-top:10px">
              <div class="flex gap-8" style="flex-wrap:wrap">
                <button type="button" class="btn btn-sm" id="btnSyncUp">☁ Sinkronkan &amp; Merge (Sync Up)</button>
                <button type="button" class="btn btn-soft btn-sm" id="btnSyncDown">⬇ Tarik dari Cloud (Sync Down)</button>
              </div>
              <div class="flex gap-8" style="flex-wrap:wrap">
                <button type="button" class="btn btn-light btn-sm" id="btnGasChangePwd">🔑 Ubah Sandi Server</button>
                <button type="button" class="btn btn-danger-outline btn-sm" id="btnGasLogout">Putuskan Sesi</button>
              </div>
            </div>
          `
          : `
            <form id="gasAuthForm" class="mt-12" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:8px;padding:12px">
              <div class="grid-2" style="align-items:end">
                <div class="field" style="margin:0">
                  <label for="fGasPwd">Kata Sandi Server GAS (bawaan awal: <code>guru123</code>)</label>
                  <input class="input input-sm" id="fGasPwd" type="password" placeholder="Masukkan kata sandi server Kode.gs" autocomplete="current-password" />
                </div>
                <div class="flex gap-8">
                  <button type="submit" class="btn btn-sm">🔐 Buka Sesi Sinkronisasi (6 Jam)</button>
                </div>
              </div>
            </form>
          `
      }
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Asisten AI Opsional (API Key Pribadi)</h3>
          <p class="card-subtitle">Disimpan hanya di peramban lokal (tidak dikirim ke server spreadsheet). Aktif di tombol 🤖 pada Modul Ajar, LKPD, dan Bank Soal HOTS.</p>
        </div>
      </div>
      <form id="aiKeyForm">
        <div class="grid-2">
          <div class="field">
            <label for="fAiProvider">Penyedia Layanan AI</label>
            <select class="select" id="fAiProvider">
              <option value="gemini" ${meta.aiProvider === 'gemini' ? 'selected' : ''}>Google Gemini</option>
              <option value="openai" ${meta.aiProvider === 'openai' ? 'selected' : ''}>OpenAI</option>
              <option value="groq" ${meta.aiProvider === 'groq' ? 'selected' : ''}>Groq</option>
            </select>
          </div>
          <div class="field">
            <label for="fAiKey">
              <span>API Key Opsional</span>
              <button type="button" class="btn btn-xs btn-light" id="btnToggleKey">Tampilkan</button>
            </label>
            <input type="text" value="local-ai-key" autocomplete="username" style="display:none" readonly aria-hidden="true" />
            <input class="input" id="fAiKey" type="password" value="${escapeHtml(meta.aiApiKey)}" placeholder="Kosongkan jika memakai Mode Template Pintar gratis" autocomplete="new-password" />
          </div>
        </div>
        <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
          <span class="field-hint">API Key disimpan lokal di peramban ini dan tidak dikirim ke server sekolah.</span>
          <button type="submit" class="btn btn-sm" id="btnSaveAiGuru">💾 Simpan Pengaturan AI</button>
        </div>
      </form>
    </div>
  `;
}

export default {
  id: 'pengaturan',
  title: 'Profil',
  renderDoc: null,
  emptyPreviewTitle: 'Profil & Keamanan',
  emptyPreviewText: 'Kelola biodata guru, lihat username login (NIP/NIK), dan ubah kata sandi.',

  render(container, { rerender }) {
    const meta = getMeta();
    const state = getState();
    const ses = getSession();
    const isGuruRole = ses?.role === 'guru';
    const guruRow = isGuruRole ? list('guru').find((g) => g.id === ses.guruId) || null : null;
    const myMapels = list('mapel');
    const bytes = getStorageUsageBytes();
    const kb = (bytes / 1024).toFixed(1);
    const pct = Math.min(100, Math.round((bytes / (5 * 1024 * 1024)) * 100));
    const syncSession = getSyncSession();
    const pwa = getPwaStatus();

    const allowedTabs = isGuruRole ? ['akun', 'tema', 'sync'] : ['akun', 'tema', 'sistem', 'sync'];
    if (!allowedTabs.includes(activeTab)) activeTab = 'akun';

    const totalAktif = TABLES.reduce(
      (acc, t) => acc + (state[t] || []).filter((r) => !r.isDeleted).length,
      0
    );

    const tabContentHtml =
      activeTab === 'akun'
        ? renderAkunTab({ ses, guruRow, myMapels })
        : activeTab === 'tema'
          ? renderThemeTab()
          : activeTab === 'sistem' && !isGuruRole
            ? renderSistemTab({ bytes, kb, pct, totalAktif })
            : renderSyncAiTab({ meta, syncSession });

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">${isGuruRole ? 'Profil' : 'Pengaturan'}</h1>
          <p class="workspace-subtitle">${isGuruRole ? 'Biodata guru, kata sandi, tampilan, dan sinkronisasi.' : 'Profil penandatangan, kata sandi, tampilan, dan sinkronisasi.'}</p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          ${
            pwa.canInstall
              ? `<button type="button" class="btn btn-sm" id="btnPwaInstallCard">📲 Install Aplikasi (PWA)</button>`
              : ''
          }
          <button type="button" class="btn btn-soft btn-sm" id="btnDeployGuide">📘 Panduan Deploy Kode.gs</button>
        </div>
      </div>

      <div class="alert alert-info">
        <div>
          <strong>Mode Aplikasi Mandiri (PWA 100% Offline):</strong>
          ${
            pwa.isStandalone
              ? 'Aplikasi sedang berjalan sebagai aplikasi mandiri terpasang.'
              : pwa.swReady
                ? 'Service Worker aktif — seluruh modul, katalog 205 paket SD–SMK, dan pratinjau cetak siap dibuka tanpa koneksi internet.'
                : 'Aset aplikasi disimpan otomatis di peramban agar tetap berjalan lancar meskipun tanpa sinyal internet.'
          }
        </div>
        <span class="badge ${pwa.online ? 'badge-ok' : 'badge-warn'}">${pwa.online ? 'Daring' : 'Luring'}</span>
      </div>

      <div class="tabs mb-12" role="tablist" aria-label="Kategori Pengaturan">
        <button type="button" class="tab-btn ${activeTab === 'akun' ? 'active' : ''}" data-set-tab="akun" role="tab" aria-selected="${activeTab === 'akun'}">${isGuruRole ? 'Biodata &amp; Sandi' : 'Akun'}</button>
        <button type="button" class="tab-btn ${activeTab === 'tema' ? 'active' : ''}" data-set-tab="tema" role="tab" aria-selected="${activeTab === 'tema'}">Tampilan</button>
        ${!isGuruRole ? `<button type="button" class="tab-btn ${activeTab === 'sistem' ? 'active' : ''}" data-set-tab="sistem" role="tab" aria-selected="${activeTab === 'sistem'}">Cadangan</button>` : ''}
        <button type="button" class="tab-btn ${activeTab === 'sync' ? 'active' : ''}" data-set-tab="sync" role="tab" aria-selected="${activeTab === 'sync'}">Sinkronisasi &amp; AI</button>
      </div>

      ${tabContentHtml}
    `;

    container.querySelectorAll('[data-set-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.setTab;
        rerender();
      });
    });

    container.querySelector('#btnDeployGuide')?.addEventListener('click', openDeployGuideModal);
    container.querySelector('#btnPwaInstallCard')?.addEventListener('click', async () => {
      const ok = await triggerPwaInstall();
      if (ok) rerender();
    });

    // Bind Tab Akun Guru
    container.querySelector('#guruProfileForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!guruRow) return;
      const btn = e.currentTarget.querySelector('button[type="submit"]');
      const nama = container.querySelector('#gpNama').value.trim();
      const nip = container.querySelector('#gpNip')?.value.trim() || guruRow.nip || '';
      const email = container.querySelector('#gpEmail').value.trim();
      const telepon = container.querySelector('#gpTelp').value.trim();
      if (!nama) {
        toast('Nama lengkap wajib diisi.', 'warn');
        return;
      }
      const nipCheck = validasiNip(nip);
      if (!nipCheck.valid) {
        toast(nipCheck.message, 'warn');
        return;
      }
      if (btn) btn.disabled = true;
      update('guru', guruRow.id, { nama, email, telepon });
      const synced = getAutoSyncState().connected ? await flushAutoSync() : null;
      toast(
        synced ? 'Profil guru disimpan & disinkronkan ke database.' : 'Profil guru berhasil diperbarui.',
        'success'
      );
      if (container.isConnected) rerender();
    });

    container.querySelector('#guruSelfPwdForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!guruRow) return;
      const currentPassword = container.querySelector('#gsCurPwd').value;
      const newPassword = container.querySelector('#gsNewPwd').value;
      const confirmPassword = container.querySelector('#gsConfirmPwd').value;
      if (newPassword !== confirmPassword) {
        toast('Konfirmasi kata sandi baru tidak cocok.', 'warn');
        return;
      }
      try {
        updateGuruPasswordSelf({ guruId: guruRow.id, currentPassword, newPassword });
        toast('Kata sandi login Anda berhasil diperbarui.', 'success');
        rerender();
      } catch (err) {
        toast(err.message || 'Gagal memperbarui kata sandi.', 'error');
      }
    });

    container.querySelector('#btnExportJsonGuru')?.addEventListener('click', () => {
      const name = exportBackup();
      toast(`Cadangan berhasil diunduh: ${name}`, 'success');
    });

    container.querySelector('#btnGuruLogoutCard')?.addEventListener('click', async () => {
      await logout();
      toast('Anda telah keluar dari sesi.', 'info');
    });

    // Bind Tab Tema
    container.querySelectorAll('[data-pick-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const themeId = btn.dataset.pickTheme;
        const ui = getUi() || {};
        const preset = applyTheme(themeId, { density: ui.uiDensity || 'nyaman' });
        setUi({ themeId: preset.id });
        toast(`Tema "${preset.name}" diterapkan.`, 'success', 2400);
        rerender();
      });
    });

    container.querySelector('#btnResetTheme')?.addEventListener('click', () => {
      const preset = applyTheme(DEFAULT_THEME_ID, { density: 'nyaman' });
      setUi({ themeId: preset.id, uiDensity: 'nyaman' });
      toast('Warna tema dikembalikan ke bawaan (Biru Akademik).', 'info');
      rerender();
    });

    container.querySelector('#fUiDensity')?.addEventListener('change', (e) => {
      const density = e.target.value;
      const ui = getUi() || {};
      applyTheme(ui.themeId || DEFAULT_THEME_ID, { density });
      setUi({ uiDensity: density });
      toast(`Kepadatan tampilan diubah ke mode ${density}.`, 'success', 2200);
    });

    container.querySelector('#btnSaveThemeGuru')?.addEventListener('click', () => {
      const ui = getUi() || {};
      const density = container.querySelector('#fUiDensity')?.value || ui.uiDensity || 'nyaman';
      const preset = applyTheme(ui.themeId || DEFAULT_THEME_ID, { density });
      setUi({ themeId: preset.id, uiDensity: density });
      toast(`Tema "${preset.name}" & kepadatan "${density}" berhasil disimpan.`, 'success');
    });

    // Bind Tab Sistem & Cadangan
    container.querySelector('#btnExportJson')?.addEventListener('click', () => {
      const name = exportBackup();
      toast(`Cadangan berhasil diunduh: ${name}`, 'success');
    });

    if (activeTab === 'sistem' && !isGuruRole) {
      getStorageEstimate().then((est) => {
        if (!container.isConnected) return;
        const qEl = container.querySelector('#guruStorageQuotaText');
        const bEl = container.querySelector('#guruStorageBar');
        if (est && est.quota > 0) {
          const quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
          const usageMb = (bytes / (1024 * 1024)).toFixed(2);
          const realPct = Math.min(100, Math.max(1, Math.round((bytes / est.quota) * 100)));
          if (qEl) qEl.textContent = `(${usageMb} MB dari ~${quotaMb} MB kuota browser)`;
          if (bEl) bEl.style.width = `${realPct}%`;
        } else if (qEl) {
          qEl.textContent = getStorageInfoSync().indexedDbReady ? '(IndexedDB tersedia, ratusan MB)' : `(${pct}% dari ~5 MB)`;
        }
      });
    }

    const fileInput = container.querySelector('#fileImportJson');
    container.querySelector('#btnImportJson')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const ok = await confirmDialog({
        title: 'Impor Cadangan JSON',
        message: 'Data lokal saat ini akan digantikan dengan isi berkas cadangan. Pastikan Anda sudah mencadangkan data terbaru jika diperlukan.',
        confirmLabel: 'Ya, Impor Sekarang'
      });
      if (!ok) {
        fileInput.value = '';
        return;
      }
      try {
        await importBackup(file);
        toast('Data cadangan berhasil dipulihkan.', 'success');
      } catch (err) {
        toast(err.message || 'Gagal mengimpor berkas.', 'error', 5000);
      }
      fileInput.value = '';
    });

    container.querySelector('#btnLoadDemo')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Muat Ulang Data Contoh',
        message: 'Data saat ini akan digantikan oleh 1 set data contoh SMA Negeri 1 Sukamaju (PAI & Budi Pekerti Fase E–F sesuai Kepka BKPDM 020/2026 serta Pendidikan Pancasila Kelas X, XI, XII sesuai BSKAP 046/H/KR/2025). Lanjutkan?',
        confirmLabel: 'Muat Data Contoh'
      });
      if (!ok) return;
      loadDemo();
      toast('Data contoh berhasil dimuat.', 'success');
    });

    container.querySelector('#btnResetAll')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Kosongkan Semua Data',
        message: 'Tindakan ini akan menghapus seluruh identitas sekolah, mapel, APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul Ajar, LKPD, dan Asesmen dari peramban ini.',
        confirmLabel: 'Lanjutkan',
        danger: true
      });
      if (!ok) return;

      const kode = await promptDialog({
        title: 'Konfirmasi Akhir Penghapusan',
        label: 'Ketik kata HAPUS (huruf besar) untuk mengonfirmasi',
        hint: 'Disarankan mengekspor cadangan JSON terlebih dahulu sebelum mengosongkan data.',
        confirmLabel: 'Kosongkan Sekarang'
      });
      if (kode !== 'HAPUS') {
        toast('Penghapusan dibatalkan karena kata konfirmasi tidak cocok.', 'info');
        return;
      }

      resetAll();
      toast('Seluruh data telah dikosongkan.', 'info');
    });

    // Bind Tab Sinkronisasi & AI
    const gasInput = container.querySelector('#fGasUrl');
    gasInput?.addEventListener(
      'input',
      debounce(() => {
        setMeta({ gasUrl: gasInput.value.trim() });
      }, 250)
    );

    container.querySelector('#btnGasPing')?.addEventListener('click', async () => {
      const url = gasInput?.value.trim() || '';
      setMeta({ gasUrl: url });
      const statusEl = container.querySelector('#gasPingStatus');
      const btn = container.querySelector('#btnGasPing');
      btn.disabled = true;
      if (statusEl) statusEl.textContent = 'Menghubungi server Google Apps Script...';
      try {
        const res = await pingGas(url);
        const msg = `Terhubung ke "${res.spreadsheetName}" (${res.version}) · ${res.tabsReady?.length || 3} skema tab siap (_meta, guru & mapelTambahan).`;
        if (statusEl) statusEl.textContent = `✓ ${msg}`;
        toast(msg, 'success');
      } catch (err) {
        if (statusEl) statusEl.textContent = `✕ ${err.message}`;
        toast(err.message, 'error', 5000);
      } finally {
        btn.disabled = false;
      }
    });

    container.querySelector('#gasAuthForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
      const url = gasInput?.value.trim() || '';
      const pwd = container.querySelector('#fGasPwd')?.value || '';
      setMeta({ gasUrl: url });
      if (submitBtn) submitBtn.disabled = true;
      try {
        await authLoginGas(pwd, url);
        toast('Sesi sinkronisasi server berhasil dibuka (berlaku 6 jam).', 'success');
        rerender();
      } catch (err) {
        toast(err.message, 'error', 5000);
        if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
      }
    });

    container.querySelector('#btnSyncUp')?.addEventListener('click', async () => {
      const btn = container.querySelector('#btnSyncUp');
      btn.disabled = true;
      toast('Menyinkronkan & menggabungkan data (Merge by ID) ke Google Sheets...', 'info', 2500);
      try {
        const res = await syncUpGas();
        toast(`Sinkronisasi selesai (${new Date(res.syncedAt).toLocaleTimeString('id-ID')}). Data lokal & cloud telah digabungkan.`, 'success', 4500);
      } catch (err) {
        toast(err.message, 'error', 5200);
        rerender();
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    });

    container.querySelector('#btnSyncDown')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Tarik Data dari Cloud (Sync Down)',
        message: 'Menarik snapshot penuh dari Google Sheets ke peramban ini. Gunakan "Sinkronkan & Merge (Sync Up)" jika Anda memiliki suntingan lokal baru yang belum diunggah.',
        confirmLabel: 'Tarik Data Cloud'
      });
      if (!ok) return;
      const btn = container.querySelector('#btnSyncDown');
      btn.disabled = true;
      try {
        await syncDownGas();
        toast('Data terbaru dari Google Sheets berhasil dimuat.', 'success');
      } catch (err) {
        toast(err.message, 'error', 5200);
        rerender();
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    });

    container.querySelector('#btnGasChangePwd')?.addEventListener('click', () => openChangeServerPwdModal(rerender));
    container.querySelector('#btnWarnChangeGasPwd')?.addEventListener('click', () => openChangeServerPwdModal(rerender));

    container.querySelector('#btnGasLogout')?.addEventListener('click', async () => {
      try {
        await authLogoutGas();
      } finally {
        toast('Sesi sinkronisasi server diputuskan.', 'info');
        rerender();
      }
    });

    const aiProvider = container.querySelector('#fAiProvider');
    aiProvider?.addEventListener('change', () => {
      setMeta({ aiProvider: aiProvider.value });
      toast('Penyedia AI disimpan.', 'success');
    });

    const aiKey = container.querySelector('#fAiKey');
    aiKey?.addEventListener(
      'input',
      debounce(() => {
        setMeta({ aiApiKey: aiKey.value.trim() });
      }, 250)
    );

    container.querySelector('#btnSaveGasUrlGuru')?.addEventListener('click', () => {
      const url = container.querySelector('#fGasUrl')?.value.trim() || '';
      if (url && !isValidGasUrl(url)) {
        toast(GAS_URL_HINT, 'warn');
        return;
      }
      setMeta({ gasUrl: url });
      toast(url ? 'URL Database berhasil disimpan.' : 'URL Database dikosongkan.', 'success');
      rerender();
    });

    container.querySelector('#aiKeyForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const providerVal = container.querySelector('#fAiProvider')?.value || 'gemini';
      const keyVal = container.querySelector('#fAiKey')?.value.trim() || '';
      setMeta({ aiProvider: providerVal, aiApiKey: keyVal });
      toast('Pengaturan Asisten AI berhasil disimpan di peramban ini.', 'success');
    });

    const btnToggleKey = container.querySelector('#btnToggleKey');
    btnToggleKey?.addEventListener('click', () => {
      if (!aiKey) return;
      const hidden = aiKey.type === 'password';
      aiKey.type = hidden ? 'text' : 'password';
      btnToggleKey.textContent = hidden ? 'Sembunyikan' : 'Tampilkan';
    });

    return subscribePwa(() => {
      if (container.isConnected) rerender();
    });
  }
};
