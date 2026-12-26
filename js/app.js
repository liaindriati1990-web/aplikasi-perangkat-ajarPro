import {
  getDefaultRouteForSession,
  getSession,
  logout,
  renderLoginScreen
} from './auth.js';
import { APP, NAV_ADMIN, NAV_GURU, NAV_PERANGKAT } from './config.js';
import {
  getActiveMapelId,
  getState,
  getUi,
  hydrateFromIndexedDb,
  list,
  load,
  setActiveMapelId,
  setStoreHandlers,
  setUi,
  subscribe
} from './store.js';
import {
  captureServerUrlFromQuery,
  flushAutoSync,
  getAutoSyncState,
  initAutoSync,
  markDirtyAndScheduleSync,
  pullLatestFromDb,
  subscribeSyncStatus
} from './sync.js';
import { initPwa } from './pwa.js';
import { renderPreview, refreshCurrentPreviewScale } from './preview.js';
import { applyTheme } from './theme.js';
import { escapeHtml, flushAllDebounces, toast } from './ui.js';
import { hitungProgres } from './validators.js';

import adminDashboardMod from './modules/adminDashboard.js';
import adminGuruMod from './modules/adminGuru.js';
import adminMapelMod from './modules/adminMapel.js';
import adminPerangkatMod, {
  getSelectedAdminGuruId,
  setSelectedAdminGuruId
} from './modules/adminPerangkat.js';
import adminPengaturanMod from './modules/adminPengaturan.js';
import dashboardMod from './modules/dashboard.js';
import guruMapelMod from './modules/guruMapel.js';
import guruPerangkatMod from './modules/guruPerangkat.js';
import { openPresetPackageModal } from './modules/identitas.js';
import apeMod from './modules/ape.js';
import cpTpAtpMod from './modules/cpTpAtp.js';
import protaMod from './modules/prota.js';
import promesMod from './modules/promes.js';
import kktpMod from './modules/kktp.js';
import modulAjarMod from './modules/modulAjar.js';
import lkpdMod from './modules/lkpd.js';
import asesmenMod from './modules/asesmen.js';
import supervisiMod from './modules/supervisi.js';
import pengaturanMod from './modules/pengaturan.js';

const MODULES = {
  'admin-dashboard': adminDashboardMod,
  'admin-mapel': adminMapelMod,
  'admin-guru': adminGuruMod,
  'admin-perangkat': adminPerangkatMod,
  'admin-pengaturan': adminPengaturanMod,
  dashboard: dashboardMod,
  'guru-mapel': guruMapelMod,
  'guru-perangkat': guruPerangkatMod,
  ape: apeMod,
  cptpatp: cpTpAtpMod,
  prota: protaMod,
  promes: promesMod,
  kktp: kktpMod,
  modul: modulAjarMod,
  lkpd: lkpdMod,
  asesmen: asesmenMod,
  supervisi: supervisiMod,
  pengaturan: pengaturanMod
};

const ADMIN_ROUTES = new Set(['admin-dashboard', 'admin-mapel', 'admin-guru', 'admin-perangkat', 'admin-pengaturan']);
const GURU_DEVICE_ROUTES = new Set(['ape', 'cptpatp', 'prota', 'promes', 'kktp', 'modul', 'lkpd', 'asesmen', 'supervisi']);

let currentRoute = 'dashboard';
let autoHideLeaveTimer = null;
let currentCleanup = null;

function parseRoute(ses = getSession()) {
  const hash = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0];
  if (ses?.role === 'admin') {
    if (hash === 'identitas') return 'admin-mapel';
    if (hash === 'pengaturan') return 'admin-pengaturan';
    if (hash === 'dashboard' || !hash) return 'admin-dashboard';
    if (ADMIN_ROUTES.has(hash) || GURU_DEVICE_ROUTES.has(hash)) return hash;
    return 'admin-dashboard';
  }
  if (!hash || ADMIN_ROUTES.has(hash) || hash === 'identitas') {
    return 'dashboard';
  }
  if (MODULES[hash]) return hash;
  return 'dashboard';
}

function setPreviewVisibility(visible) {
  const app = document.getElementById('app');
  const btn = document.getElementById('btnTogglePreview');
  if (!app || !btn) return;
  app.classList.toggle('preview-hidden', !visible);
  btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
  refreshCurrentPreviewScale();
}

function toggleSidebar(open) {
  const app = document.getElementById('app');
  if (!app) return;
  const next = open === undefined ? !app.classList.contains('sidebar-open') : open;
  app.classList.toggle('sidebar-open', next);
}

function setSidebarPeek(peek) {
  const app = document.getElementById('app');
  if (!app) return;
  clearTimeout(autoHideLeaveTimer);
  app.classList.toggle('sidebar-peek', Boolean(peek));
}

function scheduleSidebarHide(delay = 260) {
  clearTimeout(autoHideLeaveTimer);
  autoHideLeaveTimer = setTimeout(() => {
    const app = document.getElementById('app');
    if (app?.classList.contains('sidebar-autohide')) {
      app.classList.remove('sidebar-peek');
    }
  }, delay);
}

function applySidebarMode({ collapsed, autoHide } = {}) {
  const app = document.getElementById('app');
  const topBtn = document.getElementById('btnCollapseSidebar');
  if (!app) return;

  const ui = getUi() || {};
  const isAuto = autoHide !== undefined ? Boolean(autoHide) : Boolean(ui.sidebarAutoHide);
  const isCollapsed = collapsed !== undefined ? Boolean(collapsed) : Boolean(ui.sidebarCollapsed);

  app.classList.toggle('sidebar-autohide', isAuto);
  app.classList.toggle('sidebar-collapsed', !isAuto && isCollapsed);
  if (!isAuto) {
    app.classList.remove('sidebar-peek');
  }

  if (topBtn) {
    const expanded = isAuto ? app.classList.contains('sidebar-peek') : !isCollapsed;
    topBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    topBtn.classList.toggle('is-collapsed', !isAuto && isCollapsed);
    topBtn.title = isAuto
      ? 'Tampilkan / sembunyikan menu sementara (Ctrl+\\)'
      : isCollapsed
        ? 'Bentangkan menu (Ctrl+\\)'
        : 'Lipat menu (Ctrl+\\)';
  }

  refreshCurrentPreviewScale();
  setTimeout(() => refreshCurrentPreviewScale(), 220);
}

function toggleSidebarCollapse() {
  const ui = getUi() || {};
  if (ui.sidebarAutoHide) {
    const app = document.getElementById('app');
    const nextPeek = !app?.classList.contains('sidebar-peek');
    setSidebarPeek(nextPeek);
    return;
  }
  const next = !Boolean(ui.sidebarCollapsed);
  setUi({ sidebarCollapsed: next });
  applySidebarMode({ collapsed: next, autoHide: false });
}

function toggleSidebarAutoHide() {
  const ui = getUi() || {};
  const nextAuto = !Boolean(ui.sidebarAutoHide);
  setUi({ sidebarAutoHide: nextAuto });
  applySidebarMode({ autoHide: nextAuto });
  renderSidebar();
  if (nextAuto) {
    setSidebarPeek(true);
    scheduleSidebarHide(900);
    toast('Mode Menu Otomatis aktif: arahkan kursor ke tepi kiri untuk menampilkan menu.', 'info', 3400);
  } else {
    toast('Mode Menu Otomatis dimatikan (menu tampil tetap).', 'info', 2400);
  }
}

const STATUS_LABEL_ID = {
  kosong: 'Belum Diisi',
  draf: 'Draf / Perlu Perbaikan',
  selesai: 'Lengkap & Valid'
};

function renderSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  const ses = getSession();
  const isAdminRole = ses?.role === 'admin';
  const inDeviceRoute = GURU_DEVICE_ROUTES.has(currentRoute);
  const navItems = isAdminRole
    ? inDeviceRoute
      ? [
          { id: 'admin-perangkat', label: 'Kembali', icon: NAV_ADMIN[3].icon, tahap: 1, isBack: true },
          ...NAV_PERANGKAT
        ]
      : NAV_ADMIN
    : inDeviceRoute
      ? [
          { id: 'guru-perangkat', label: 'Kembali', icon: NAV_GURU[2].icon, tahap: 1, isBack: true },
          ...NAV_PERANGKAT
        ]
      : NAV_GURU;
  const progres = hitungProgres(getState());
  const ui = getUi() || {};
  const isCollapsed = Boolean(ui.sidebarCollapsed);
  const isAuto = Boolean(ui.sidebarAutoHide);

  const itemsHtml = navItems.map((item, idx) => {
    const isLocked = item.tahap > APP.activeTahap;
    const isActive = item.id === currentRoute;
    const status = progres[item.id] || 'kosong';
    const statusText = item.isBack
      ? 'Kembali ke menu Perangkat & Cetak'
      : isLocked
        ? `Tahap ${item.tahap}`
        : STATUS_LABEL_ID[status] || status;
    const tooltip = item.isBack ? item.label : `${idx + 1}. ${item.label} — ${statusText}`;
    return `
      <li>
        <button
          type="button"
          class="nav-item ${isActive ? 'active' : ''} ${isLocked ? 'locked' : ''}"
          data-route="${item.id}"
          data-tahap="${item.tahap}"
          title="${escapeHtml(tooltip)}"
          aria-label="${escapeHtml(tooltip)}"
        >
          <span class="nav-num">${item.isBack ? '↩' : idx + 1}</span>
          <span class="nav-icon" aria-hidden="true">${item.icon}</span>
          <span class="nav-label">${escapeHtml(item.label)}</span>
          ${
            item.isBack
              ? ''
              : isLocked
                ? `<span class="nav-stage-tag">Tahap ${item.tahap}</span>`
                : `<span class="nav-status ${status}" title="Status: ${escapeHtml(statusText)}"></span>`
          }
        </button>
      </li>
    `;
  }).join('');

  sidebar.innerHTML = `
    <div class="sidebar-head">
      <div class="sidebar-section-title">${inDeviceRoute ? 'Perangkat Ajar' : isAdminRole ? 'Panel Admin' : 'Menu Guru'}</div>
      <div class="sidebar-head-actions hide-mobile">
        <button
          type="button"
          class="sidebar-auto-btn ${isAuto ? 'is-active' : ''}"
          id="btnSidebarAutoHide"
          title="${isAuto ? 'Matikan otomatis sembunyi/tampil menu' : 'Aktifkan otomatis sembunyi/tampil menu saat kursor di tepi kiri'}"
          aria-pressed="${isAuto ? 'true' : 'false'}"
        >
          ⚡ ${isAuto ? 'Auto ON' : 'Auto'}
        </button>
      </div>
    </div>
    <ul class="nav-list">${itemsHtml}</ul>
    <div class="sidebar-legend">
      <div class="legend-row"><span class="nav-status kosong"></span> Belum Diisi</div>
      <div class="legend-row"><span class="nav-status draf"></span> Draf</div>
      <div class="legend-row"><span class="nav-status selesai"></span> Lengkap</div>
    </div>
  `;

  sidebar.querySelector('#btnSidebarAutoHide')?.addEventListener('click', () => {
    toggleSidebarAutoHide();
  });

  sidebar.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = btn.dataset.route;
      const tahap = Number(btn.dataset.tahap);
      if (tahap > APP.activeTahap) {
        toast(`Modul ini dibangun pada Tahap ${tahap}.`, 'info');
        return;
      }
      toggleSidebar(false);
      if (getUi()?.sidebarAutoHide) {
        setSidebarPeek(false);
      }
      navigate(route);
    });
  });
}

function renderMapelSelector() {
  const select = document.getElementById('mapelAktif');
  if (!select) return;
  const allMapels = list('mapel');
  const activeOnly = allMapels.filter((m) => m.status !== 'Arsip');
  const mapels = activeOnly.length ? activeOnly : allMapels;
  const activeId = getActiveMapelId();

  if (!mapels.length) {
    select.innerHTML = '<option value="">Belum ada mata pelajaran</option>';
    select.disabled = true;
    return;
  }

  select.disabled = false;
  select.innerHTML = mapels
    .map((m) => {
      const label = `${m.namaMapel} — Kelas ${m.kelas} (${m.jpPerMinggu || 0} JP)`;
      return `<option value="${escapeHtml(m.id)}" ${m.id === activeId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    })
    .join('');
}

function refreshPreviewOnly() {
  const mod = MODULES[currentRoute];
  if (!mod) return;
  const docHtml = typeof mod.renderDoc === 'function' ? mod.renderDoc(getState()) : null;
  renderPreview({
    moduleId: mod.id,
    docHtml,
    rawPaper: Boolean(mod.rawPaper),
    defaultOrientasi: mod.orientasi || '',
    emptyTitle: mod.emptyPreviewTitle || 'Pratinjau Dokumen',
    emptyText: mod.emptyPreviewText || 'Isi data pada panel formulir atau pilih modul dokumen untuk melihat hasil cetak.'
  });
}

export function navigate(route) {
  const ses = getSession();
  let targetRoute = route;
  if (targetRoute === 'identitas') {
    targetRoute = ses?.role === 'admin' ? 'admin-mapel' : 'dashboard';
  }
  if (!MODULES[targetRoute]) {
    toast('Modul belum tersedia pada tahap ini.', 'info');
    return;
  }
  if (window.location.hash !== `#/${targetRoute}`) {
    window.location.hash = `#/${targetRoute}`;
  } else {
    renderRoute();
  }
}

function showRuntimeError(err) {
  const workspace = document.getElementById('workspace');
  if (!workspace) return;
  const msg = err?.stack || err?.message || String(err || 'Kesalahan tidak diketahui');
  workspace.innerHTML = `
    <div class="card" style="max-width:680px;margin:24px auto">
      <div class="card-header">
        <div>
          <h2 class="card-title">Gagal Menampilkan Halaman</h2>
          <p class="card-subtitle">Terjadi gangguan saat merender modul aktif. Anda dapat mencoba muat ulang atau mereset data lokal.</p>
        </div>
      </div>
      <div class="card-body">
        <pre style="white-space:pre-wrap;font-size:12px;background:#fef2f2;border:1px solid #fecaca;padding:12px;border-radius:8px;color:#991b1b;overflow:auto">${escapeHtml(msg)}</pre>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" id="btnErrReload">Muat Ulang</button>
          <button type="button" class="btn btn-light" id="btnErrReset">Reset Data Lokal &amp; Muat Ulang</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btnErrReload')?.addEventListener('click', () => window.location.reload());
  document.getElementById('btnErrReset')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(APP.storageKey);
    } catch {}
    window.location.reload();
  });
}

function updateTopbarForSession(ses) {
  const addBtn = document.getElementById('btnQuickAddMapel');
  const backAdminBtn = document.getElementById('btnAdminBack');
  const userBadge = document.getElementById('userRoleBadge');
  const mapelSwitch = document.querySelector('.mapel-switch');

  if (!ses) return;

  const isAdminRole = ses.role === 'admin';
  const inspectingDevice = isAdminRole && GURU_DEVICE_ROUTES.has(currentRoute);

  if (addBtn) {
    addBtn.hidden = !isAdminRole;
  }
  if (backAdminBtn) {
    backAdminBtn.hidden = !inspectingDevice;
  }
  if (mapelSwitch) {
    // Saat Admin di panel menu Admin (bukan sedang pantau perangkat mapel), sembunyikan pemilih mapel agar ringkas
    mapelSwitch.hidden = isAdminRole && !inspectingDevice;
  }
  if (userBadge) {
    userBadge.textContent = isAdminRole
      ? `🛡 ${ses.nama || 'Admin'}`
      : `👩‍🏫 ${ses.nama || ses.username}`;
    userBadge.title = isAdminRole
      ? `Masuk sebagai Administrator (${ses.username})`
      : `Masuk sebagai Guru (${ses.username})`;
  }
}

function renderShellForSession() {
  const appEl = document.getElementById('app');
  const loginRoot = document.getElementById('loginRoot');
  const ses = getSession();

  if (!ses) {
    flushAllDebounces();
    if (typeof currentCleanup === 'function') {
      try {
        currentCleanup();
      } catch {}
      currentCleanup = null;
    }
    if (appEl) appEl.hidden = true;
    if (loginRoot) {
      loginRoot.hidden = false;
      renderLoginScreen(loginRoot, {
        onSuccess: (nextSes) => {
          const defRoute = getDefaultRouteForSession(nextSes);
          window.location.hash = `#/${defRoute}`;
        }
      });
    }
    return false;
  }

  if (loginRoot) {
    loginRoot.hidden = true;
    loginRoot.innerHTML = '';
  }
  if (appEl) {
    appEl.hidden = false;
  }
  return true;
}

function renderRoute() {
  if (!renderShellForSession()) return;

  // Simpan terlebih dahulu perubahan input yang masih tertunda SEBELUM DOM modul lama dibersihkan
  flushAllDebounces();
  if (typeof currentCleanup === 'function') {
    try {
      currentCleanup();
    } catch {
      // Abaikan error pembersihan modul
    }
    currentCleanup = null;
  }

  const ses = getSession();
  const prevRoute = currentRoute;
  currentRoute = parseRoute(ses);
  const expectedPrefix = `#/${currentRoute}`;
  const rawHash = window.location.hash || '';
  if (!rawHash.startsWith(expectedPrefix)) {
    window.history.replaceState(null, '', expectedPrefix);
  }

  const mod = MODULES[currentRoute];
  const workspace = document.getElementById('workspace');
  if (!workspace || !mod) return;
  if (prevRoute !== currentRoute) {
    workspace.scrollTop = 0;
  }

  try {
    updateTopbarForSession(ses);
    renderMapelSelector();
    renderSidebar();
    workspace.innerHTML = '';

    let renderTarget = workspace;
    if (ses?.role === 'admin' && GURU_DEVICE_ROUTES.has(currentRoute)) {
      const gurus = list('guru').filter((g) => g.status !== 'Nonaktif');
      const allMapels = list('mapel', { unscoped: true }).filter((m) => m.status !== 'Arsip');
      let curMapelId = getActiveMapelId();
      let curGuruId = getSelectedAdminGuruId();
      const curMapelObj = allMapels.find((m) => m.id === curMapelId) || null;
      if (!curGuruId && curMapelObj?.guruId) {
        curGuruId = curMapelObj.guruId;
        setSelectedAdminGuruId(curGuruId);
      }
      if (!curGuruId && gurus.length) {
        curGuruId = gurus[0].id;
        setSelectedAdminGuruId(curGuruId);
      }
      const guruMapels = allMapels.filter((m) => String(m.guruId || '') === String(curGuruId));
      if (guruMapels.length && !guruMapels.some((m) => m.id === curMapelId)) {
        curMapelId = guruMapels[0].id;
        setActiveMapelId(curMapelId);
      }

      const pickerBar = document.createElement('div');
      pickerBar.id = 'adminDevicePickerBar';
      pickerBar.className = 'card';
      pickerBar.style.cssText = 'padding:10px 14px;margin-bottom:12px;background:var(--surface-alt);border:1px solid var(--primary-200, var(--border))';
      pickerBar.innerHTML = `
        <div class="flex gap-8" style="flex-wrap:wrap;align-items:center">
          <button type="button" class="btn btn-light btn-xs" id="adpBackList">← Daftar</button>
          <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:210px">
            <label for="adpGuruSel" style="font-size:12px;font-weight:700;white-space:nowrap;color:var(--heading)">Guru:</label>
            <select class="select input-sm" id="adpGuruSel" style="flex:1">
              ${gurus.map((g) => `<option value="${escapeHtml(g.id)}" ${g.id === curGuruId ? 'selected' : ''}>${escapeHtml(g.nama)} (${escapeHtml(g.nip || g.id)})</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:220px">
            <label for="adpMapelSel" style="font-size:12px;font-weight:700;white-space:nowrap;color:var(--heading)">Mapel:</label>
            <select class="select input-sm" id="adpMapelSel" style="flex:1" ${guruMapels.length ? '' : 'disabled'}>
              ${
                guruMapels.length
                  ? guruMapels.map((m) => `<option value="${escapeHtml(m.id)}" ${m.id === curMapelId ? 'selected' : ''}>${escapeHtml(m.namaMapel)} — Kls ${escapeHtml(m.kelas)} (${escapeHtml(m.jpPerMinggu)} JP)</option>`).join('')
                  : '<option value="">Guru ini belum memiliki mapel</option>'
              }
            </select>
          </div>
        </div>
      `;
      pickerBar.querySelector('#adpBackList')?.addEventListener('click', () => navigate('admin-perangkat'));
      pickerBar.querySelector('#adpGuruSel')?.addEventListener('change', (e) => {
        const nextGuru = e.target.value;
        setSelectedAdminGuruId(nextGuru);
        const nextMapels = allMapels.filter((m) => String(m.guruId || '') === String(nextGuru));
        if (nextMapels.length) {
          setActiveMapelId(nextMapels[0].id);
        } else {
          renderRoute();
        }
      });
      pickerBar.querySelector('#adpMapelSel')?.addEventListener('change', (e) => {
        if (e.target.value) setActiveMapelId(e.target.value);
      });

      const inner = document.createElement('div');
      inner.id = 'adminDeviceModuleBody';
      workspace.appendChild(pickerBar);
      workspace.appendChild(inner);
      renderTarget = inner;
    } else if (ses?.role === 'guru' && GURU_DEVICE_ROUTES.has(currentRoute)) {
      const myMapels = list('mapel').filter((m) => m.status !== 'Arsip');
      let curMapelId = getActiveMapelId();
      if (myMapels.length && !myMapels.some((m) => m.id === curMapelId)) {
        curMapelId = myMapels[0].id;
        setActiveMapelId(curMapelId);
      }
      const guruBar = document.createElement('div');
      guruBar.id = 'guruDevicePickerBar';
      guruBar.className = 'card';
      guruBar.style.cssText = 'padding:10px 14px;margin-bottom:12px;background:var(--surface-alt);border:1px solid var(--primary-200, var(--border))';
      guruBar.innerHTML = `
        <div class="flex gap-8" style="flex-wrap:wrap;align-items:center">
          <button type="button" class="btn btn-light btn-xs" id="gdpBackList">← Daftar</button>
          <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:240px">
            <label for="gdpMapelSel" style="font-size:12px;font-weight:700;white-space:nowrap;color:var(--heading)">Kelas / Mapel:</label>
            <select class="select input-sm" id="gdpMapelSel" style="flex:1" ${myMapels.length ? '' : 'disabled'}>
              ${
                myMapels.length
                  ? myMapels.map((m) => `<option value="${escapeHtml(m.id)}" ${m.id === curMapelId ? 'selected' : ''}>${escapeHtml(m.namaMapel)} — Fase ${escapeHtml(m.fase)} · Kelas ${escapeHtml(m.kelas)} (${escapeHtml(m.jpPerMinggu)} JP)</option>`).join('')
                  : '<option value="">Belum ada mapel ditugaskan</option>'
              }
            </select>
          </div>
        </div>
      `;
      guruBar.querySelector('#gdpBackList')?.addEventListener('click', () => navigate('guru-perangkat'));
      guruBar.querySelector('#gdpMapelSel')?.addEventListener('change', (e) => {
        if (e.target.value) setActiveMapelId(e.target.value);
      });
      const inner = document.createElement('div');
      inner.id = 'guruDeviceModuleBody';
      workspace.appendChild(guruBar);
      workspace.appendChild(inner);
      renderTarget = inner;
    }

    const cleanup = mod.render(renderTarget, {
      navigate,
      refreshPreview: refreshPreviewOnly,
      rerender: () => renderRoute()
    });
    if (typeof cleanup === 'function') {
      currentCleanup = cleanup;
    }
    refreshPreviewOnly();
  } catch (err) {
    console.error('Gagal merender modul:', err);
    showRuntimeError(err);
  }
}

function renderSaveIndicator(saveIndicator, localState = 'saved') {
  if (!saveIndicator) return;
  const syncSnap = getAutoSyncState();
  saveIndicator.classList.remove('saving', 'error', 'offline', 'synced');

  if (localState === 'error') {
    saveIndicator.textContent = 'Gagal simpan';
    saveIndicator.classList.add('error');
    saveIndicator.title = 'Penyimpanan lokal bermasalah atau penuh.';
    return;
  }
  if (localState === 'saving') {
    saveIndicator.textContent = 'Menyimpan...';
    saveIndicator.classList.add('saving');
    return;
  }

  if (syncSnap.status === 'syncing') {
    saveIndicator.textContent = '⟳ Menyimpan ke DB...';
    saveIndicator.classList.add('saving');
    saveIndicator.title = 'Sedang mengirim/menarik data ke database Google Sheets.';
  } else if (syncSnap.status === 'pending') {
    saveIndicator.textContent = '⏳ Menunggu sync DB';
    saveIndicator.classList.add('saving');
    saveIndicator.title = 'Perubahan siap dikirim otomatis ke database. Klik untuk kirim sekarang.';
  } else if (syncSnap.status === 'offline' && syncSnap.pending) {
    saveIndicator.textContent = '⏳ Antrean offline';
    saveIndicator.classList.add('offline');
    saveIndicator.title = 'Sedang luring — perubahan tersimpan lokal dan otomatis dikirim saat online.';
  } else if (syncSnap.status === 'error') {
    saveIndicator.textContent = '⚠ Gagal sync DB';
    saveIndicator.classList.add('error');
    saveIndicator.title = `${syncSnap.lastError || 'Gagal menghubungi database.'} Klik untuk mencoba ulang.`;
  } else if (syncSnap.status === 'synced') {
    saveIndicator.textContent = '☁ Tersinkron DB';
    saveIndicator.classList.add('synced');
    const when = syncSnap.lastSyncedAt
      ? new Date(syncSnap.lastSyncedAt).toLocaleTimeString('id-ID')
      : '';
    saveIndicator.title = when
      ? `Seluruh data tersimpan di database sekolah (terakhir: ${when}). Klik untuk sinkronkan ulang.`
      : 'Seluruh data tersinkron ke database sekolah.';
  } else if (syncSnap.status === 'auth_needed') {
    saveIndicator.textContent = '○ Sesi lokal';
    saveIndicator.title = 'Database terhubung, tetapi sesi cloud perlu login ulang (masuk lewat halaman login atau Pengaturan).';
  } else {
    saveIndicator.textContent = 'Tersimpan lokal';
    saveIndicator.title = 'Mode lokal — hubungkan URL Database GAS di Pengaturan Sistem agar tersinkron lintas perangkat.';
  }
}

async function init() {
  try {
    let lastLocalSaveState = 'saved';
    const saveIndicator = document.getElementById('saveIndicator');
    setStoreHandlers({
      onSaveStatus: (status) => {
        lastLocalSaveState = status;
        renderSaveIndicator(saveIndicator, lastLocalSaveState);
      },
      onQuotaError: (msg) => toast(msg, 'error', 6000)
    });

    if (saveIndicator) {
      saveIndicator.style.cursor = 'pointer';
      saveIndicator.addEventListener('click', async () => {
        const snap = getAutoSyncState();
        if (!snap.gasUrl) {
          toast('Database belum dihubungkan. Admin dapat mengatur URL Google Apps Script di Pengaturan Sistem.', 'info', 4000);
          return;
        }
        if (!snap.connected) {
          toast('Masuk dengan koneksi database atau buka Pengaturan → Sinkronisasi untuk menghubungkan sesi.', 'info', 4000);
          return;
        }
        if (snap.pending || snap.status === 'error') {
          toast('Mengirim perubahan tertunda ke database...', 'info', 2200);
          await flushAutoSync();
        } else {
          toast('Menyegarkan data terbaru dari database...', 'info', 2200);
          await pullLatestFromDb({ silent: true, force: true });
        }
      });
    }

    load();
    await hydrateFromIndexedDb();
    captureServerUrlFromQuery();
    subscribeSyncStatus(() => {
      renderSaveIndicator(saveIndicator, lastLocalSaveState);
    });
    const uiInit = getUi() || {};
    applyTheme(uiInit.themeId || 'biru-akademik', { density: uiInit.uiDensity || 'nyaman' });
    applySidebarMode({
      collapsed: Boolean(uiInit.sidebarCollapsed),
      autoHide: Boolean(uiInit.sidebarAutoHide)
    });
    initPwa();
    initAutoSync();

    // Di layar sempit <= 1100px, pratinjau default tertutup agar fokus form
    if (window.innerWidth <= 1100) {
      setPreviewVisibility(false);
    }

    document.getElementById('btnCollapseSidebar')?.addEventListener('click', () => {
      toggleSidebarCollapse();
    });

    const sidebarEl = document.getElementById('sidebar');
    const edgeEl = document.getElementById('sidebarEdgeTrigger');
    edgeEl?.addEventListener('mouseenter', () => {
      if (getUi()?.sidebarAutoHide) setSidebarPeek(true);
    });
    edgeEl?.addEventListener('click', () => {
      if (getUi()?.sidebarAutoHide) setSidebarPeek(true);
    });
    sidebarEl?.addEventListener('mouseenter', () => {
      if (getUi()?.sidebarAutoHide) setSidebarPeek(true);
    });
    sidebarEl?.addEventListener('mouseleave', () => {
      if (getUi()?.sidebarAutoHide) scheduleSidebarHide(260);
    });
    edgeEl?.addEventListener('mouseleave', () => {
      if (getUi()?.sidebarAutoHide) scheduleSidebarHide(260);
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebarCollapse();
      }
    });

    document.getElementById('mapelAktif')?.addEventListener('change', (e) => {
      setActiveMapelId(e.target.value);
    });

    document.getElementById('btnQuickAddMapel')?.addEventListener('click', () => {
      openPresetPackageModal({ showGuruPicker: true, onSaved: () => renderRoute() });
    });

    document.getElementById('btnAdminBack')?.addEventListener('click', () => {
      navigate('admin-perangkat');
    });

    document.getElementById('btnLogout')?.addEventListener('click', async () => {
      flushAllDebounces();
      await logout();
      toast('Anda telah keluar dari sesi.', 'info', 2500);
    });

    document.getElementById('btnTogglePreview')?.addEventListener('click', () => {
      const app = document.getElementById('app');
      const hidden = app?.classList.contains('preview-hidden');
      setPreviewVisibility(Boolean(hidden));
    });

    document.getElementById('btnMenu')?.addEventListener('click', () => toggleSidebar());
    document.getElementById('sidebarBackdrop')?.addEventListener('click', () => toggleSidebar(false));

    window.addEventListener('hashchange', () => renderRoute());

    subscribe((_state, reason) => {
      if (reason === 'auth') {
        const ses = getSession();
        if (ses) {
          const defRoute = getDefaultRouteForSession(ses);
          if (window.location.hash !== `#/${defRoute}`) {
            window.location.hash = `#/${defRoute}`;
          }
        }
        renderRoute();
        return;
      }
      if (!getSession()) return;
      if (reason === 'ui') {
        refreshPreviewOnly();
        return;
      }
      if (reason === 'sync') {
        renderMapelSelector();
        renderSidebar();
        refreshPreviewOnly();
        // Jangan merender ulang form jika pengguna sedang mengetik di dalam input/textarea
        const activeEl = document.activeElement;
        const isTyping =
          activeEl &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
        const safeLiveRoutes = new Set(['dashboard', 'guru-mapel', 'guru-perangkat', 'admin-dashboard', 'admin-guru', 'admin-mapel', 'admin-perangkat']);
        if (!isTyping && safeLiveRoutes.has(currentRoute)) {
          renderRoute();
        }
        return;
      }

      // Hanya perubahan _meta, akun guru, dan mapelTambahan opsional yang disinkronkan ke database backend
      if (reason === 'meta' || reason === 'guru' || reason === 'mapelTambahan') {
        markDirtyAndScheduleSync();
      }

      const structuralReasons = ['activeMapel', 'import', 'reset', 'demo', 'cloneMapel', 'guru', 'mapelTambahan', 'hydrate'];
      if (structuralReasons.includes(reason)) {
        renderMapelSelector();
        const curUi = getUi() || {};
        applyTheme(curUi.themeId || 'biru-akademik', { density: curUi.uiDensity || 'nyaman' });
        renderRoute();
        return;
      }
      renderSidebar();
      if (reason === 'mapel') {
        renderMapelSelector();
      }
      refreshPreviewOnly();
    });

    renderRoute();
    window.__PERANGKATAJAR_BOOTED__ = true;
  } catch (err) {
    console.error('Gagal inisialisasi aplikasi:', err);
    showRuntimeError(err);
    window.__PERANGKATAJAR_BOOTED__ = true;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
