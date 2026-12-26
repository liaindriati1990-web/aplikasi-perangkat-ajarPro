import { updateAdminAccount } from '../auth.js';
import { PAPER_SIZES, TABLES } from '../config.js';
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
  setUi
} from '../store.js';
import {
  authLoginGas,
  authLogoutGas,
  buildSchoolLoginUrl,
  flushAutoSync,
  GAS_URL_HINT,
  getAutoSyncState,
  getGasUrl,
  getSyncSession,
  isValidGasUrl,
  pingGas,
  subscribeSyncStatus,
  syncDownGas,
  syncUpGas
} from '../sync.js';
import { DEFAULT_THEME_ID, THEME_PRESETS, applyTheme, getThemePreset } from '../theme.js';
import {
  compressImageToDataUrl,
  confirmDialog,
  debounce,
  escapeHtml,
  promptDialog,
  toast
} from '../ui.js';
import { validasiNip, validasiNpsn } from '../validators.js';
import { openResetGuruPasswordModal } from './adminGuru.js';
import identitasMod from './identitas.js';
import { openChangeServerPwdModal, openDeployGuideModal } from './pengaturan.js';

let activeAdminTab = 'identitas'; // 'identitas' | 'keamanan' | 'backup' | 'tema'

function parseTabFromHash() {
  const hash = window.location.hash || '';
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const tab = params.get('tab');
  return ['identitas', 'keamanan', 'backup', 'tema'].includes(tab) ? tab : null;
}

function renderIdentitasTab(meta) {
  const npsnCheck = validasiNpsn(meta.npsn);
  const nipKepsekCheck = validasiNip(meta.nipKepsek);

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Identitas Satuan Pendidikan &amp; Kop Surat</h3>
          <p class="card-subtitle">Berlaku otomatis untuk seluruh dokumen Guru dan Admin. Buka panel Pratinjau untuk melihat hasil kop surat secara langsung.</p>
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="admInstansi">Instansi / Dinas Naungan</label>
          <input class="input" id="admInstansi" data-adm-meta="instansi" value="${escapeHtml(meta.instansi)}" placeholder="Contoh: DINAS PENDIDIKAN PROVINSI..." />
        </div>
        <div class="field">
          <label for="admSekolah">Nama Sekolah <span class="req">*</span></label>
          <input class="input" id="admSekolah" data-adm-meta="namaSekolah" value="${escapeHtml(meta.namaSekolah)}" placeholder="Contoh: SMA NEGERI 1 SUKAMAJU" />
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="admNpsn">NPSN (8 digit)</label>
          <input class="input ${npsnCheck.valid ? '' : 'is-invalid'}" id="admNpsn" data-adm-meta="npsn" value="${escapeHtml(meta.npsn)}" placeholder="20212345" />
          <span class="field-error">${escapeHtml(npsnCheck.message)}</span>
        </div>
        <div class="field">
          <label for="admTelepon">Telepon Sekolah</label>
          <input class="input" id="admTelepon" data-adm-meta="telepon" value="${escapeHtml(meta.telepon)}" placeholder="(021) 555-0142" />
        </div>
      </div>

      <div class="field">
        <label for="admAlamat">Alamat Lengkap</label>
        <input class="input" id="admAlamat" data-adm-meta="alamat" value="${escapeHtml(meta.alamat)}" placeholder="Jl. Pendidikan No. 12..." />
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="admEmail">Email Sekolah</label>
          <input class="input" id="admEmail" data-adm-meta="email" value="${escapeHtml(meta.email)}" placeholder="info@sekolah.sch.id" />
        </div>
        <div class="field">
          <label for="admWebsite">Website</label>
          <input class="input" id="admWebsite" data-adm-meta="website" value="${escapeHtml(meta.website)}" placeholder="https://sekolah.sch.id" />
        </div>
      </div>

      <div class="grid-2 mt-12">
        <div class="field">
          <label>Upload Logo Instansi / Dinas (Kiri Kop)</label>
          <div class="logo-box">
            <div class="logo-thumb">
              ${String(meta.logoInstansi || '').startsWith('data:image/') ? `<img src="${escapeHtml(meta.logoInstansi)}" alt="Logo Instansi" />` : 'Kosong'}
            </div>
            <div style="flex:1">
              <input type="file" id="admUploadLogoInstansi" accept="image/*" style="display:none" />
              <div class="flex gap-8" style="flex-wrap:wrap">
                <button type="button" class="btn btn-soft btn-sm" id="admBtnUploadInstansi">Unggah Logo Instansi</button>
                ${meta.logoInstansi ? `<button type="button" class="btn btn-danger-outline btn-sm" id="admBtnHapusInstansi">Hapus</button>` : ''}
              </div>
              <div class="field-hint" style="margin-top:4px">Otomatis dikompres maks. 300px &amp; sinkron cloud.</div>
            </div>
          </div>
        </div>

        <div class="field">
          <label>Upload Logo Sekolah (Kanan Kop)</label>
          <div class="logo-box">
            <div class="logo-thumb">
              ${String(meta.logoSekolah || '').startsWith('data:image/') ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo Sekolah" />` : 'Kosong'}
            </div>
            <div style="flex:1">
              <input type="file" id="admUploadLogoSekolah" accept="image/*" style="display:none" />
              <div class="flex gap-8" style="flex-wrap:wrap">
                <button type="button" class="btn btn-soft btn-sm" id="admBtnUploadSekolah">Unggah Logo Sekolah</button>
                ${meta.logoSekolah ? `<button type="button" class="btn btn-danger-outline btn-sm" id="admBtnHapusSekolah">Hapus</button>` : ''}
              </div>
              <div class="field-hint" style="margin-top:4px">Format PNG transparan, JPG, atau SVG.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
        <span class="field-hint" id="admIdentitasStatus">Perubahan identitas &amp; logo tersimpan ke lokal dan otomatis disinkronkan ke database.</span>
        <button type="button" class="btn btn-sm" id="admBtnSaveIdentitas">💾 Simpan Identitas &amp; Logo</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Kepala Sekolah, Tahun Ajaran &amp; Kertas Bawaan</h3>
          <p class="card-subtitle">Nama &amp; NIP Kepala Sekolah muncul otomatis pada blok pengesahan seluruh perangkat guru.</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="admKepsek">Nama Kepala Sekolah <span class="req">*</span></label>
          <input class="input" id="admKepsek" data-adm-meta="namaKepsek" value="${escapeHtml(meta.namaKepsek)}" placeholder="Nama lengkap beserta gelar" />
        </div>
        <div class="field">
          <label for="admNipKepsek">NIP Kepala Sekolah</label>
          <input class="input ${nipKepsekCheck.valid ? '' : 'is-invalid'}" id="admNipKepsek" data-adm-meta="nipKepsek" value="${escapeHtml(meta.nipKepsek)}" placeholder="18 digit tanpa spasi" />
          <span class="field-error">${escapeHtml(nipKepsekCheck.message)}</span>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="admKota">Kota / Kabupaten Tanda Tangan</label>
          <input class="input" id="admKota" data-adm-meta="kotaTtd" value="${escapeHtml(meta.kotaTtd)}" placeholder="Contoh: Sukamaju" />
        </div>
        <div class="field">
          <label for="admTa">Tahun Ajaran Aktif <span class="req">*</span></label>
          <input class="input" id="admTa" data-adm-meta="tahunAjaran" value="${escapeHtml(meta.tahunAjaran)}" placeholder="2025/2026" />
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="admPaper">Ukuran Kertas Default</label>
          <select class="select" id="admPaper">
            ${Object.entries(PAPER_SIZES)
              .map(([k, v]) => `<option value="${k}" ${meta.ukuranKertas === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="admOrientasi">Orientasi Default</label>
          <select class="select" id="admOrientasi">
            <option value="portrait" ${meta.orientasi === 'portrait' ? 'selected' : ''}>Portrait (Tegak)</option>
            <option value="landscape" ${meta.orientasi === 'landscape' ? 'selected' : ''}>Landscape (Mendatar)</option>
          </select>
        </div>
      </div>

      <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
        <span class="field-hint">Klik simpan untuk langsung menerapkan &amp; mengirim ke database.</span>
        <button type="button" class="btn btn-sm" id="admBtnSaveKepsek">💾 Simpan Pengaturan Kepsek &amp; Cetak</button>
      </div>
    </div>
  `;
}

function renderKeamananTab({ meta, gurus, syncSession }) {
  const defaultPwdGurus = gurus.filter((g) => String(g.isDefaultPwd) === 'true');
  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Akun Administrator Sekolah</h3>
          <p class="card-subtitle">Semua kata sandi disimpan dalam hash SHA-256 + salt acak (tidak disimpan sebagai teks biasa).</p>
        </div>
        ${
          meta.adminIsDefaultPwd === 'true'
            ? '<span class="badge badge-warn">Masih Sandi Bawaan</span>'
            : '<span class="badge badge-ok">Sandi Sudah Diperbarui</span>'
        }
      </div>

      <form id="admSecurityForm">
        <div class="grid-2">
          <div class="field">
            <label for="secAdminUser">Username Admin <span class="req">*</span></label>
            <input class="input" id="secAdminUser" value="${escapeHtml(meta.adminUsername || 'admin')}" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="secAdminNama">Nama Tampilan Admin</label>
            <input class="input" id="secAdminNama" value="${escapeHtml(meta.adminNama || 'Administrator Sekolah')}" />
          </div>
        </div>
        <div class="field">
          <label for="secAdminCurPwd">Kata Sandi Admin Saat Ini (wajib untuk menyimpan perubahan) <span class="req">*</span></label>
          <input class="input" id="secAdminCurPwd" type="password" placeholder="Masukkan kata sandi Admin saat ini" autocomplete="current-password" required />
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="secAdminNewPwd">Kata Sandi Admin Baru (opsional, min. 6 karakter)</label>
            <input class="input" id="secAdminNewPwd" type="password" placeholder="Kosongkan jika hanya ubah username/nama" autocomplete="new-password" />
          </div>
          <div class="field">
            <label for="secAdminConfirmPwd">Ulangi Kata Sandi Admin Baru</label>
            <input class="input" id="secAdminConfirmPwd" type="password" placeholder="Ketik ulang kata sandi baru" autocomplete="new-password" />
          </div>
        </div>
        <button type="submit" class="btn btn-sm">💾 Simpan Perubahan Akun Admin</button>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Kontak Admin (Pengembang) &amp; Layanan Helpdesk</h3>
          <p class="card-subtitle">Ditampilkan pada popup <strong>Helpdesk</strong> di halaman login. Terpisah dari <strong>Email Sekolah</strong> dan <strong>Telepon Sekolah</strong> pada tab Identitas (kop surat).</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="secAdminHelpEmail">Email Admin (Pengembang)</label>
          <input class="input" id="secAdminHelpEmail" type="email" value="${escapeHtml(meta.adminEmail || '')}" placeholder="Contoh: pengembang@domain.com" autocomplete="email" />
        </div>
        <div class="field">
          <label for="secAdminHelpWa">WhatsApp Pengembang</label>
          <input class="input" id="secAdminHelpWa" type="tel" value="${escapeHtml(meta.adminWa || '')}" placeholder="Contoh: 081234567890" autocomplete="tel" />
        </div>
      </div>
      <p class="text-xs text-muted mt-8">Email dan WhatsApp di atas tidak mengubah identitas resmi sekolah pada kop surat maupun dokumen cetak.</p>
      <div class="mt-12">
        <button type="button" class="btn btn-sm" id="admBtnSaveHelpdesk">💾 Simpan Kontak Helpdesk</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Audit &amp; Reset Kata Sandi Akun Guru</h3>
          <p class="card-subtitle">${defaultPwdGurus.length ? `${defaultPwdGurus.length} akun guru masih memakai kata sandi bawaan.` : 'Seluruh akun guru sudah menggunakan kata sandi masing-masing.'}</p>
        </div>
      </div>
      ${
        gurus.length
          ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Nama Guru</th>
                    <th>Username</th>
                    <th>Keamanan Sandi</th>
                    <th class="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${gurus
                    .map((g) => {
                      const isDef = String(g.isDefaultPwd) === 'true';
                      return `
                        <tr>
                          <td><strong>${escapeHtml(g.nama)}</strong></td>
                          <td><code>${escapeHtml(g.username)}</code></td>
                          <td>
                            <span class="badge ${isDef ? 'badge-warn' : 'badge-ok'}">
                              ${isDef ? 'Sandi Bawaan (guru123)' : 'Sandi Khusus'}
                            </span>
                          </td>
                          <td class="text-right">
                            <button type="button" class="btn btn-soft btn-xs" data-sec-reset-guru="${escapeHtml(g.id)}">Reset Sandi</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          : '<div class="field-hint">Belum ada akun guru terdaftar.</div>'
      }
    </div>

    ${
      syncSession
        ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Keamanan Server Google Apps Script</h3>
                <p class="card-subtitle">Kelola kata sandi induk Web App Google Apps Script sekolah.</p>
              </div>
              <button type="button" class="btn btn-light btn-sm" id="admBtnGasPwd">🔑 Ubah Sandi Server GAS</button>
            </div>
          </div>
        `
        : ''
    }
  `;
}

function renderBackupTab({ kb, pct, totalAktif }) {
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Backup &amp; Restore Penuh (JSON Offline)</h3>
            <p class="card-subtitle">Mencadangkan seluruh identitas, logo, akun guru, semua mapel, dan perangkat pembelajaran sekolah.</p>
          </div>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <button type="button" class="btn" id="admExportJson">⬇ Ekspor Backup (.json)</button>
          <button type="button" class="btn btn-soft" id="admImportJson">⬆ Restore dari JSON</button>
          <input type="file" id="admFileImportJson" accept=".json,application/json" style="display:none" />
        </div>
        <p class="field-hint mt-12">Berkas cadangan tetap aman karena API Key AI lokal otomatis dikecualikan dari ekspor.</p>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Kapasitas Penyimpanan Lokal</h3>
            <p class="card-subtitle">Data perangkat ajar tersimpan lokal di browser dengan dukungan <strong>IndexedDB</strong> berkapasitas besar (ratusan MB – GB).</p>
          </div>
        </div>
        <div class="stat-box">
          <div class="flex-between">
            <span class="stat-label">Pemakaian Saat Ini</span>
            <span class="badge badge-info">${totalAktif} entri aktif</span>
          </div>
          <div class="stat-value">${kb} KB <span style="font-size:12.5px;font-weight:500" class="muted" id="admStorageQuotaText">(memeriksa kuota browser...)</span></div>
          <div style="height:7px;background:var(--border);border-radius:999px;overflow:hidden;margin-top:8px">
            <div id="admStorageBar" style="height:100%;width:${Math.max(2, pct)}%;background:var(--primary)"></div>
          </div>
          <div class="field-hint" style="margin-top:6px" id="admStorageEngineText">Engine: <code>${escapeHtml(getStorageInfoSync().engine)}</code> · Mendukung backup JSON penuh kapan saja.</div>
        </div>
      </div>
    </div>

    <div class="card" style="border-color:#fecaca">
      <div class="card-header">
        <div>
          <h3 class="card-title" style="color:var(--danger)">Data Contoh &amp; Penyetelan Ulang Sistem</h3>
          <p class="card-subtitle">Muat ulang data contoh SMAN 1 Sukamaju atau kosongkan seluruh data untuk memulai dari awal.</p>
        </div>
      </div>
      <div class="flex gap-8" style="flex-wrap:wrap">
        <button type="button" class="btn btn-soft" id="admLoadDemo">↺ Muat Ulang Data Contoh</button>
        <button type="button" class="btn btn-danger-outline" id="admResetAll">🗑 Reset / Kosongkan Semua Data</button>
      </div>
    </div>
  `;
}

function renderTemaCloudTab({ meta, syncSession }) {
  const ui = getUi() || {};
  const activeThemeId = getThemePreset(ui.themeId).id;
  const activeDensity = ui.uiDensity === 'kompak' ? 'kompak' : 'nyaman';
  const solids = THEME_PRESETS.filter((t) => t.category === 'solid');
  const gradients = THEME_PRESETS.filter((t) => t.category === 'gradient');

  const renderCard = (t) => `
    <button type="button" class="theme-card ${activeThemeId === t.id ? 'selected' : ''}" data-adm-theme="${escapeHtml(t.id)}">
      <div class="theme-swatch" style="background:${t.swatch}">
        <span>${t.isDark ? '🌙 Mode Gelap' : t.category === 'gradient' ? '✨ Gradasi' : '🎨 Solid'}</span>
        ${activeThemeId === t.id ? '<span class="theme-swatch-badge">✓ Aktif</span>' : ''}
      </div>
      <div class="theme-card-title">${escapeHtml(t.name)}</div>
      <div class="theme-card-desc">${escapeHtml(t.desc)}</div>
    </button>
  `;

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Warna Tema &amp; Kepadatan Tampilan</h3>
          <p class="card-subtitle">Kertas cetak pratinjau/PDF tetap putih bersih dalam mode apa pun.</p>
        </div>
        <button type="button" class="btn btn-light btn-xs" id="admResetTheme">↺ Bawaan</button>
      </div>
      <div class="field" style="max-width:340px;margin-bottom:14px">
        <label for="admDensity">Kepadatan Tata Letak</label>
        <select class="select input-sm" id="admDensity">
          <option value="nyaman" ${activeDensity === 'nyaman' ? 'selected' : ''}>Nyaman (Standar)</option>
          <option value="kompak" ${activeDensity === 'kompak' ? 'selected' : ''}>Kompak (Muat lebih banyak konten)</option>
        </select>
      </div>
      <div class="theme-grid mb-12">${solids.map(renderCard).join('')}</div>
      <div class="theme-grid">${gradients.map(renderCard).join('')}</div>
      <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
        <span class="field-hint">Tema langsung terlihat; klik simpan untuk mengunci preferensi tampilan.</span>
        <button type="button" class="btn btn-sm" id="admBtnSaveTema">💾 Simpan Tema &amp; Tampilan</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Database Backend &amp; Auto-Sync (Mode Cepat: <code>_meta</code>, <code>guru</code> &amp; <code>mapelTambahan</code>)</h3>
          <p class="card-subtitle">Database cloud menyinkronkan identitas sekolah/logo (<code>_meta</code>), akun guru (<code>guru</code>), dan mapel tambahan opsional (<code>mapelTambahan</code>). Mapel bawaan (205 preset SD–SMK) dan seluruh perangkat ajar tersimpan lokal di browser (IndexedDB).</p>
        </div>
        ${syncSession ? '<span class="badge badge-ok">Auto-Sync Aktif</span>' : '<span class="badge badge-muted">Belum Terhubung Sesi</span>'}
      </div>
      ${(() => {
        const auto = getAutoSyncState();
        const lastTxt = auto.lastSyncedAt ? new Date(auto.lastSyncedAt).toLocaleString('id-ID') : 'Belum pernah';
        const shareUrl = buildSchoolLoginUrl(getGasUrl());
        return `
          <div class="alert ${auto.status === 'synced' ? 'alert-info' : auto.status === 'error' ? 'alert-danger' : 'alert-warn'}" style="margin-bottom:12px">
            <div>
              <strong>Status Database Real-Time:</strong> <span id="admLiveSyncText">${escapeHtml(auto.status.toUpperCase())}</span>
              · Terakhir tersinkron: <strong id="admLastSyncText">${escapeHtml(lastTxt)}</strong>
              ${auto.pending ? ' · <em>Ada perubahan lokal menunggu terkirim</em>' : ''}
            </div>
          </div>
          ${
            shareUrl
              ? `
                <div class="field mb-12" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:8px;padding:10px 12px">
                  <label for="admShareLoginUrl">🔗 Link Login Sekolah untuk Dibagikan ke Guru</label>
                  <div class="flex gap-8" style="flex-wrap:wrap">
                    <input class="input input-sm" id="admShareLoginUrl" type="text" readonly value="${escapeHtml(shareUrl)}" style="flex:1;min-width:220px" />
                    <button type="button" class="btn btn-soft btn-sm" id="admCopyShareUrl">📋 Salin Link</button>
                  </div>
                  <span class="field-hint">Guru yang membuka link ini otomatis terhubung ke database sekolah (cukup ketik username &amp; sandi). Opsional: isi juga <code>APP.defaultGasUrl</code> di <code>js/config.js</code> untuk koneksi permanen.</span>
                </div>
              `
              : ''
          }
        `;
      })()}
      <div class="field">
        <label for="admGasUrl">URL Web App Google Apps Script (<code>/exec</code>)</label>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <input class="input" id="admGasUrl" type="url" style="flex:1;min-width:240px" value="${escapeHtml(meta.gasUrl || getGasUrl())}" placeholder="https://script.google.com/macros/s/....../exec" />
          <button type="button" class="btn btn-sm" id="admBtnSaveGasUrl">💾 Simpan URL</button>
          <button type="button" class="btn btn-light btn-sm" id="admGasPing">🔄 Uji Koneksi</button>
        </div>
        <span class="field-hint" id="admGasPingStatus">Tempel URL hasil deploy <code>Kode.gs</code>, klik Simpan URL, lalu Uji Koneksi.</span>
      </div>
      ${
        syncSession
          ? `
            <div class="flex gap-8" style="flex-wrap:wrap;margin-top:10px">
              <button type="button" class="btn btn-sm" id="admSyncUp">☁ Sinkronkan &amp; Merge (Sync Up)</button>
              <button type="button" class="btn btn-soft btn-sm" id="admSyncDown">⬇ Tarik dari Cloud (Sync Down)</button>
              <button type="button" class="btn btn-danger-outline btn-sm" id="admGasLogout">Putuskan Sesi</button>
            </div>
          `
          : `
            <form id="admGasAuthForm" class="mt-12" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:8px;padding:12px">
              <div class="grid-2" style="align-items:end">
                <div class="field" style="margin:0">
                  <label for="admGasPwd">Kata Sandi Server GAS (bawaan awal: <code>guru123</code>)</label>
                  <input class="input input-sm" id="admGasPwd" type="password" placeholder="Masukkan kata sandi server Kode.gs" autocomplete="current-password" />
                </div>
                <button type="submit" class="btn btn-sm">🔐 Buka Sesi Sinkronisasi</button>
              </div>
            </form>
          `
      }
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Asisten AI Opsional (API Key Lokal)</h3>
          <p class="card-subtitle">Disimpan lokal di peramban (tidak dikirim ke spreadsheet).</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label for="admAiProvider">Penyedia Layanan AI</label>
          <select class="select" id="admAiProvider">
            <option value="gemini" ${meta.aiProvider === 'gemini' ? 'selected' : ''}>Google Gemini</option>
            <option value="openai" ${meta.aiProvider === 'openai' ? 'selected' : ''}>OpenAI</option>
            <option value="groq" ${meta.aiProvider === 'groq' ? 'selected' : ''}>Groq</option>
          </select>
        </div>
        <div class="field">
          <label for="admAiKey">
            <span>API Key Opsional</span>
            <button type="button" class="btn btn-xs btn-light" id="admToggleAiKey">Tampilkan</button>
          </label>
          <input class="input" id="admAiKey" type="password" value="${escapeHtml(meta.aiApiKey)}" placeholder="Kosongkan jika memakai Template Pintar offline" autocomplete="new-password" />
        </div>
      </div>
      <div class="wizard-footer" style="margin-top:14px;padding-top:12px">
        <span class="field-hint">API Key disimpan aman hanya di peramban ini.</span>
        <button type="button" class="btn btn-sm" id="admBtnSaveAi">💾 Simpan Pengaturan AI</button>
      </div>
    </div>
  `;
}

export default {
  id: 'admin-pengaturan',
  title: 'Pengaturan',
  orientasi: 'portrait',

  render(container, { rerender }) {
    const hashTab = parseTabFromHash();
    if (hashTab) activeAdminTab = hashTab;

    const meta = getMeta();
    const state = getState();
    const gurus = list('guru');
    const syncSession = getSyncSession();
    const pwa = getPwaStatus();
    const bytes = getStorageUsageBytes();
    const kb = (bytes / 1024).toFixed(1);
    const pct = Math.min(100, Math.round((bytes / (5 * 1024 * 1024)) * 100));
    const totalAktif = TABLES.reduce((acc, t) => acc + (state[t] || []).filter((r) => !r.isDeleted).length, 0);

    let tabBody = '';
    if (activeAdminTab === 'identitas') tabBody = renderIdentitasTab(meta);
    else if (activeAdminTab === 'keamanan') tabBody = renderKeamananTab({ meta, gurus, syncSession });
    else if (activeAdminTab === 'backup') tabBody = renderBackupTab({ kb, pct, totalAktif });
    else tabBody = renderTemaCloudTab({ meta, syncSession });

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Pengaturan</h1>
          <p class="workspace-subtitle">Identitas sekolah, keamanan akun, cadangan data, tampilan, dan sinkronisasi.</p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          ${pwa.canInstall ? '<button type="button" class="btn btn-sm" id="admPwaInstall">📲 Pasang PWA</button>' : ''}
          <button type="button" class="btn btn-soft btn-sm" id="admDeployGuide">Panduan Kode.gs</button>
        </div>
      </div>

      <div class="tabs mb-12" role="tablist" aria-label="Kategori Pengaturan" style="flex-wrap:wrap">
        <button type="button" class="tab-btn ${activeAdminTab === 'identitas' ? 'active' : ''}" data-adm-tab="identitas">Identitas &amp; Logo</button>
        <button type="button" class="tab-btn ${activeAdminTab === 'keamanan' ? 'active' : ''}" data-adm-tab="keamanan">Keamanan</button>
        <button type="button" class="tab-btn ${activeAdminTab === 'backup' ? 'active' : ''}" data-adm-tab="backup">Cadangan</button>
        <button type="button" class="tab-btn ${activeAdminTab === 'tema' ? 'active' : ''}" data-adm-tab="tema">Tema &amp; Cloud</button>
      </div>

      ${tabBody}
    `;

    container.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeAdminTab = btn.dataset.admTab;
        if (window.location.hash.includes('admin-pengaturan')) {
          window.history.replaceState(null, '', `#/admin-pengaturan?tab=${activeAdminTab}`);
        }
        rerender();
      });
    });

    container.querySelector('#admDeployGuide')?.addEventListener('click', openDeployGuideModal);
    container.querySelector('#admPwaInstall')?.addEventListener('click', async () => {
      const ok = await triggerPwaInstall();
      if (ok) rerender();
    });

    // Tab Identitas & Logo
    container.querySelectorAll('[data-adm-meta]').forEach((input) => {
      const key = input.dataset.admMeta;
      const validator = key === 'npsn' ? validasiNpsn : key === 'nipKepsek' ? validasiNip : null;
      const errEl = input.parentElement?.querySelector('.field-error');
      const saveLive = debounce(() => {
        if (validator) {
          const res = validator(input.value);
          input.classList.toggle('is-invalid', !res.valid);
          if (errEl) errEl.textContent = res.valid ? '' : res.message;
        }
        setMeta({ [key]: input.value });
      }, 250);
      input.addEventListener('input', saveLive);
    });

    const bindLogo = (btnId, fileId, delId, metaKey) => {
      const fileEl = container.querySelector(`#${fileId}`);
      container.querySelector(`#${btnId}`)?.addEventListener('click', () => fileEl?.click());
      fileEl?.addEventListener('change', async () => {
        const f = fileEl.files?.[0];
        if (!f) return;
        try {
          const url = await compressImageToDataUrl(f, 300);
          setMeta({ [metaKey]: url });
          toast('Logo berhasil diperbarui.', 'success');
          rerender();
        } catch (err) {
          toast(err.message || 'Gagal mengunggah logo.', 'error');
        }
      });
      container.querySelector(`#${delId}`)?.addEventListener('click', () => {
        setMeta({ [metaKey]: '' });
        toast('Logo dihapus.', 'info');
        rerender();
      });
    };
    bindLogo('admBtnUploadInstansi', 'admUploadLogoInstansi', 'admBtnHapusInstansi', 'logoInstansi');
    bindLogo('admBtnUploadSekolah', 'admUploadLogoSekolah', 'admBtnHapusSekolah', 'logoSekolah');

    container.querySelector('#admPaper')?.addEventListener('change', (e) => {
      setMeta({ ukuranKertas: e.target.value });
      toast(`Kertas default diatur ke ${e.target.value}.`, 'success');
    });
    container.querySelector('#admOrientasi')?.addEventListener('change', (e) => {
      setMeta({ orientasi: e.target.value });
      toast('Orientasi default diperbarui.', 'success');
    });

    container.querySelector('#admBtnSaveIdentitas')?.addEventListener('click', async () => {
      const btn = container.querySelector('#admBtnSaveIdentitas');
      const instansi = container.querySelector('#admInstansi')?.value.trim() || '';
      const namaSekolah = container.querySelector('#admSekolah')?.value.trim() || '';
      const npsn = container.querySelector('#admNpsn')?.value.trim() || '';
      const telepon = container.querySelector('#admTelepon')?.value.trim() || '';
      const alamat = container.querySelector('#admAlamat')?.value.trim() || '';
      const email = container.querySelector('#admEmail')?.value.trim() || '';
      const website = container.querySelector('#admWebsite')?.value.trim() || '';
      if (!namaSekolah) {
        toast('Nama Sekolah wajib diisi.', 'warn');
        container.querySelector('#admSekolah')?.focus();
        return;
      }
      const npsnCheck = validasiNpsn(npsn);
      if (!npsnCheck.valid) {
        toast(npsnCheck.message, 'warn');
        container.querySelector('#admNpsn')?.focus();
        return;
      }
      if (btn) btn.disabled = true;
      setMeta({ instansi, namaSekolah, npsn, telepon, alamat, email, website });
      const synced = getAutoSyncState().connected ? await flushAutoSync() : null;
      toast(
        synced
          ? 'Identitas & logo sekolah berhasil disimpan dan disinkronkan ke database.'
          : 'Identitas & logo sekolah berhasil disimpan.',
        'success'
      );
      if (btn && btn.isConnected) btn.disabled = false;
    });

    container.querySelector('#admBtnSaveKepsek')?.addEventListener('click', async () => {
      const btn = container.querySelector('#admBtnSaveKepsek');
      const namaKepsek = container.querySelector('#admKepsek')?.value.trim() || '';
      const nipKepsek = container.querySelector('#admNipKepsek')?.value.trim() || '';
      const kotaTtd = container.querySelector('#admKota')?.value.trim() || '';
      const tahunAjaran = container.querySelector('#admTa')?.value.trim() || '';
      const ukuranKertas = container.querySelector('#admPaper')?.value || 'A4';
      const orientasi = container.querySelector('#admOrientasi')?.value || 'portrait';
      if (!namaKepsek || !tahunAjaran) {
        toast('Nama Kepala Sekolah dan Tahun Ajaran wajib diisi.', 'warn');
        return;
      }
      const nipCheck = validasiNip(nipKepsek);
      if (!nipCheck.valid) {
        toast(nipCheck.message, 'warn');
        container.querySelector('#admNipKepsek')?.focus();
        return;
      }
      if (btn) btn.disabled = true;
      setMeta({ namaKepsek, nipKepsek, kotaTtd, tahunAjaran, ukuranKertas, orientasi });
      const synced = getAutoSyncState().connected ? await flushAutoSync() : null;
      toast(
        synced
          ? 'Pengaturan Kepala Sekolah & cetak disimpan dan disinkronkan ke database.'
          : 'Pengaturan Kepala Sekolah & cetak berhasil disimpan.',
        'success'
      );
      if (btn && btn.isConnected) btn.disabled = false;
    });

    // Tab Keamanan Akun
    container.querySelector('#admSecurityForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const newUsername = container.querySelector('#secAdminUser').value.trim();
      const newNama = container.querySelector('#secAdminNama').value.trim();
      const currentPassword = container.querySelector('#secAdminCurPwd').value;
      const newPassword = container.querySelector('#secAdminNewPwd').value;
      const confirmPwd = container.querySelector('#secAdminConfirmPwd').value;
      if (newPassword && newPassword !== confirmPwd) {
        toast('Konfirmasi kata sandi Admin baru tidak cocok.', 'warn');
        return;
      }
      try {
        updateAdminAccount({ currentPassword, newUsername, newNama, newPassword });
        toast('Akun Administrator berhasil diperbarui.', 'success');
        rerender();
      } catch (err) {
        toast(err.message || 'Gagal memperbarui akun Admin.', 'error', 4500);
      }
    });

    container.querySelector('#admBtnSaveHelpdesk')?.addEventListener('click', async () => {
      const btn = container.querySelector('#admBtnSaveHelpdesk');
      const adminEmail = container.querySelector('#secAdminHelpEmail')?.value.trim() || '';
      const adminWa = container.querySelector('#secAdminHelpWa')?.value.trim() || '';
      if (adminEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(adminEmail)) {
        toast('Format Email Admin (Pengembang) belum valid.', 'warn');
        container.querySelector('#secAdminHelpEmail')?.focus();
        return;
      }
      if (adminWa) {
        const digits = adminWa.replace(/\D+/g, '');
        if (digits.length < 8 || digits.length > 16) {
          toast('Nomor WhatsApp Pengembang harus berisi 8–16 digit angka.', 'warn');
          container.querySelector('#secAdminHelpWa')?.focus();
          return;
        }
      }
      if (btn) btn.disabled = true;
      setMeta({ adminEmail, adminWa });
      const synced = getAutoSyncState().connected ? await flushAutoSync() : null;
      toast(
        synced
          ? 'Kontak Helpdesk (Email & WhatsApp Pengembang) disimpan dan disinkronkan ke database.'
          : 'Kontak Helpdesk (Email & WhatsApp Pengembang) berhasil disimpan.',
        'success'
      );
      if (btn && btn.isConnected) btn.disabled = false;
    });

    container.querySelectorAll('[data-sec-reset-guru]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = gurus.find((x) => x.id === btn.dataset.secResetGuru);
        if (g) openResetGuruPasswordModal(g, rerender);
      });
    });

    container.querySelector('#admBtnGasPwd')?.addEventListener('click', () => openChangeServerPwdModal(rerender));

    // Tab Backup & Restore
    container.querySelector('#admExportJson')?.addEventListener('click', () => {
      const name = exportBackup();
      toast(`Cadangan berhasil diunduh: ${name}`, 'success');
    });

    if (activeAdminTab === 'backup') {
      getStorageEstimate().then((est) => {
        if (!container.isConnected) return;
        const qEl = container.querySelector('#admStorageQuotaText');
        const eEl = container.querySelector('#admStorageEngineText');
        const bEl = container.querySelector('#admStorageBar');
        if (est && est.quota > 0) {
          const quotaMb = (est.quota / (1024 * 1024)).toFixed(0);
          const usageMb = (bytes / (1024 * 1024)).toFixed(2);
          const realPct = Math.min(100, Math.max(1, Math.round((bytes / est.quota) * 100)));
          if (qEl) qEl.textContent = `(${usageMb} MB dari ~${quotaMb} MB kuota browser${est.persistent ? ', persisten' : ''})`;
          if (bEl) bEl.style.width = `${realPct}%`;
          if (eEl) eEl.innerHTML = `Engine: <code>${escapeHtml(getStorageInfoSync().engine)}</code> · Penyimpanan IndexedDB aktif (kapasitas jauh melampaui batas 5 MB localStorage).`;
        } else if (qEl) {
          qEl.textContent = getStorageInfoSync().indexedDbReady ? '(IndexedDB tersedia, ratusan MB)' : `(${pct}% dari ~5 MB)`;
        }
      });
    }

    const restoreInput = container.querySelector('#admFileImportJson');
    container.querySelector('#admImportJson')?.addEventListener('click', () => restoreInput?.click());
    restoreInput?.addEventListener('change', async () => {
      const file = restoreInput.files?.[0];
      if (!file) return;
      const ok = await confirmDialog({
        title: 'Restore Cadangan JSON',
        message: 'Seluruh data sekolah saat ini akan digantikan oleh isi berkas cadangan JSON. Lanjutkan?',
        confirmLabel: 'Ya, Restore Sekarang'
      });
      if (!ok) {
        restoreInput.value = '';
        return;
      }
      try {
        await importBackup(file);
        toast('Data cadangan berhasil dipulihkan.', 'success');
      } catch (err) {
        toast(err.message || 'Gagal mengimpor berkas.', 'error', 5000);
      }
      restoreInput.value = '';
    });

    container.querySelector('#admLoadDemo')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Muat Ulang Data Contoh',
        message: 'Data saat ini akan diganti dengan data contoh SMAN 1 Sukamaju (2 akun guru & 6 mapel SMA). Sandi Admin kustom Anda tetap dipertahankan. Lanjutkan?',
        confirmLabel: 'Muat Data Contoh'
      });
      if (!ok) return;
      loadDemo();
      toast('Data contoh berhasil dimuat.', 'success');
    });

    container.querySelector('#admResetAll')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Kosongkan Semua Data Sekolah',
        message: 'Menghapus seluruh identitas, guru, mapel, dan perangkat pembelajaran dari peramban ini. Akun Admin tetap dipertahankan agar Anda tidak terkunci.',
        confirmLabel: 'Lanjutkan',
        danger: true
      });
      if (!ok) return;
      const kode = await promptDialog({
        title: 'Konfirmasi Penghapusan',
        label: 'Ketik kata HAPUS (huruf besar) untuk mengonfirmasi',
        confirmLabel: 'Kosongkan Sekarang'
      });
      if (kode !== 'HAPUS') {
        toast('Penghapusan dibatalkan.', 'info');
        return;
      }
      resetAll();
      toast('Seluruh data berhasil dikosongkan.', 'info');
    });

    // Tab Tema & Cloud
    container.querySelectorAll('[data-adm-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const curUi = getUi() || {};
        const preset = applyTheme(btn.dataset.admTheme, { density: curUi.uiDensity || 'nyaman' });
        setUi({ themeId: preset.id });
        toast(`Tema "${preset.name}" diterapkan.`, 'success', 2200);
        rerender();
      });
    });

    container.querySelector('#admResetTheme')?.addEventListener('click', () => {
      const preset = applyTheme(DEFAULT_THEME_ID, { density: 'nyaman' });
      setUi({ themeId: preset.id, uiDensity: 'nyaman' });
      rerender();
    });

    container.querySelector('#admDensity')?.addEventListener('change', (e) => {
      const density = e.target.value;
      const curUi = getUi() || {};
      applyTheme(curUi.themeId || DEFAULT_THEME_ID, { density });
      setUi({ uiDensity: density });
      rerender();
    });

    container.querySelector('#admBtnSaveTema')?.addEventListener('click', () => {
      const curUi = getUi() || {};
      const density = container.querySelector('#admDensity')?.value || curUi.uiDensity || 'nyaman';
      const preset = applyTheme(curUi.themeId || DEFAULT_THEME_ID, { density });
      setUi({ themeId: preset.id, uiDensity: density });
      toast(`Tema "${preset.name}" & kepadatan "${density}" berhasil disimpan.`, 'success');
    });

    container.querySelector('#admBtnSaveGasUrl')?.addEventListener('click', () => {
      const url = container.querySelector('#admGasUrl')?.value.trim() || '';
      if (url && !isValidGasUrl(url)) {
        toast(GAS_URL_HINT, 'warn');
        return;
      }
      setMeta({ gasUrl: url });
      toast(url ? 'URL Database Sekolah berhasil disimpan.' : 'URL Database dikosongkan (mode lokal).', 'success');
      rerender();
    });

    container.querySelector('#admBtnSaveAi')?.addEventListener('click', () => {
      const aiProvider = container.querySelector('#admAiProvider')?.value || 'gemini';
      const aiApiKey = container.querySelector('#admAiKey')?.value.trim() || '';
      setMeta({ aiProvider, aiApiKey });
      toast('Pengaturan Asisten AI berhasil disimpan di peramban ini.', 'success');
    });

    container.querySelector('#admCopyShareUrl')?.addEventListener('click', async () => {
      const shareIn = container.querySelector('#admShareLoginUrl');
      const val = shareIn?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        toast('Link Login Sekolah disalin! Bagikan ke guru agar otomatis terhubung ke database.', 'success', 3800);
      } catch {
        shareIn?.select?.();
        toast('Pilih & salin tautan pada kotak Link Login Sekolah.', 'info');
      }
    });

    const gasInput = container.querySelector('#admGasUrl');
    gasInput?.addEventListener(
      'input',
      debounce(() => setMeta({ gasUrl: gasInput.value.trim() }), 250)
    );

    container.querySelector('#admGasPing')?.addEventListener('click', async () => {
      const url = gasInput?.value.trim() || '';
      setMeta({ gasUrl: url });
      const statusEl = container.querySelector('#admGasPingStatus');
      const btn = container.querySelector('#admGasPing');
      btn.disabled = true;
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

    container.querySelector('#admGasAuthForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.currentTarget.querySelector('button[type="submit"]');
      const url = gasInput?.value.trim() || '';
      const pwd = container.querySelector('#admGasPwd')?.value || '';
      setMeta({ gasUrl: url });
      if (btn) btn.disabled = true;
      try {
        await authLoginGas(pwd, url);
        toast('Sesi sinkronisasi server berhasil dibuka.', 'success');
        rerender();
      } catch (err) {
        toast(err.message, 'error', 5000);
        if (btn && btn.isConnected) btn.disabled = false;
      }
    });

    container.querySelector('#admSyncUp')?.addEventListener('click', async () => {
      const btn = container.querySelector('#admSyncUp');
      btn.disabled = true;
      try {
        const res = await syncUpGas();
        toast(`Sinkronisasi selesai (${new Date(res.syncedAt).toLocaleTimeString('id-ID')}).`, 'success');
      } catch (err) {
        toast(err.message, 'error', 5000);
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    });

    container.querySelector('#admSyncDown')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Tarik Data dari Cloud',
        message: 'Tarik snapshot terbaru dari Google Sheets ke peramban ini?',
        confirmLabel: 'Tarik Data Cloud'
      });
      if (!ok) return;
      const btn = container.querySelector('#admSyncDown');
      btn.disabled = true;
      try {
        await syncDownGas();
        toast('Data cloud berhasil dimuat.', 'success');
      } catch (err) {
        toast(err.message, 'error', 5000);
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    });

    container.querySelector('#admGasLogout')?.addEventListener('click', async () => {
      try {
        await authLogoutGas();
      } finally {
        toast('Sesi server GAS diputuskan.', 'info');
        rerender();
      }
    });

    container.querySelector('#admAiProvider')?.addEventListener('change', (e) => {
      setMeta({ aiProvider: e.target.value });
      toast('Penyedia AI disimpan.', 'success');
    });

    const aiKey = container.querySelector('#admAiKey');
    aiKey?.addEventListener(
      'input',
      debounce(() => setMeta({ aiApiKey: aiKey.value.trim() }), 250)
    );
    container.querySelector('#admToggleAiKey')?.addEventListener('click', (e) => {
      if (!aiKey) return;
      const hidden = aiKey.type === 'password';
      aiKey.type = hidden ? 'text' : 'password';
      e.currentTarget.textContent = hidden ? 'Sembunyikan' : 'Tampilkan';
    });

    const unsubPwa = subscribePwa(() => {
      if (container.isConnected) rerender();
    });
    const unsubSync = subscribeSyncStatus((snap) => {
      const statusEl = container.querySelector('#admLiveSyncText');
      const lastEl = container.querySelector('#admLastSyncText');
      if (statusEl) statusEl.textContent = snap.status.toUpperCase();
      if (lastEl && snap.lastSyncedAt) {
        lastEl.textContent = new Date(snap.lastSyncedAt).toLocaleString('id-ID');
      }
    });
    return () => {
      unsubPwa();
      unsubSync();
    };
  },

  renderDoc(state) {
    return identitasMod.renderDoc(state);
  }
};
