import { toast } from './ui.js';

let deferredInstallPrompt = null;
let swRegistration = null;
let swReady = false;
let initialized = false;
const pwaListeners = new Set();

function notifyPwaChange() {
  const snapshot = getPwaStatus();
  for (const fn of pwaListeners) {
    try {
      fn(snapshot);
    } catch {
      // Abaikan listener error
    }
  }
}

export function getPwaStatus() {
  const isStandalone =
    (typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' && navigator.standalone === true);

  return {
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    swSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    swReady,
    canInstall: Boolean(deferredInstallPrompt) && !isStandalone,
    isStandalone
  };
}

export function subscribePwa(fn) {
  pwaListeners.add(fn);
  return () => pwaListeners.delete(fn);
}

export async function triggerPwaInstall() {
  if (!deferredInstallPrompt) return false;
  try {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updateTopbarPwaControls();
    notifyPwaChange();
    if (choice && choice.outcome === 'accepted') {
      toast('PerangkatAjar Pro berhasil dipasang ke perangkat Anda.', 'success');
      return true;
    }
  } catch {
    deferredInstallPrompt = null;
    updateTopbarPwaControls();
    notifyPwaChange();
  }
  return false;
}

function updateTopbarPwaControls() {
  const netBadge = document.getElementById('netStatusBadge');
  const installBtn = document.getElementById('btnInstallPwa');
  const status = getPwaStatus();

  if (netBadge) {
    if (!status.online) {
      netBadge.textContent = '⚡ Luring (Offline)';
      netBadge.className = 'net-badge offline';
      netBadge.title = 'Koneksi internet terputus — Aplikasi tetap berjalan 100% offline dan data tersimpan lokal.';
    } else if (status.swReady) {
      netBadge.textContent = '✓ Siap Offline';
      netBadge.className = 'net-badge ready';
      netBadge.title = 'Service Worker PWA aktif — Aplikasi siap dibuka kapan saja tanpa sinyal internet.';
    } else {
      netBadge.textContent = '● Daring';
      netBadge.className = 'net-badge online';
      netBadge.title = 'Terhubung ke jaringan.';
    }
  }

  if (installBtn) {
    installBtn.hidden = !status.canInstall;
  }
}

export function initPwa() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  const installBtn = document.getElementById('btnInstallPwa');
  if (installBtn) {
    installBtn.addEventListener('click', () => {
      triggerPwaInstall();
    });
  }

  window.addEventListener('online', () => {
    updateTopbarPwaControls();
    notifyPwaChange();
    toast('Koneksi internet kembali aktif. Anda dapat menyinkronkan ke Google Sheets.', 'info', 3500);
  });

  window.addEventListener('offline', () => {
    updateTopbarPwaControls();
    notifyPwaChange();
    toast('Mode Luring (Offline) aktif — Penyusunan perangkat tetap berjalan normal.', 'info', 4000);
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateTopbarPwaControls();
    notifyPwaChange();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateTopbarPwaControls();
    notifyPwaChange();
  });

  updateTopbarPwaControls();

  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  // Mode uji lokal (localhost): matikan Service Worker & hapus cache lama agar perubahan kode selalu langsung terlihat.
  const isLocalDev = /^(?:localhost|127\.0\.0\.1)$/i.test(window.location.hostname || '');
  if (isLocalDev && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .then(() => (typeof caches !== 'undefined' ? caches.keys() : []))
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('perangkatajar-pro-')).map((k) => caches.delete(k))))
      .catch(() => {});
    return;
  }
  if ('serviceWorker' in navigator && isHttp) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let updateNotified = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !updateNotified) {
        updateNotified = true;
        toast('Pembaruan aplikasi berhasil dipasang. Muat ulang halaman bila perlu melihat versi terbaru.', 'info', 5500);
      }
    });

    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        swRegistration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        reg.addEventListener('updatefound', () => {
          const nextWorker = reg.installing;
          if (!nextWorker) return;
          nextWorker.addEventListener('statechange', () => {
            if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
              nextWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
        if (reg.active) {
          swReady = true;
          updateTopbarPwaControls();
          notifyPwaChange();
        }
        navigator.serviceWorker.ready
          .then(() => {
            swReady = true;
            updateTopbarPwaControls();
            notifyPwaChange();
          })
          .catch(() => {});
      })
      .catch((err) => {
        console.warn('Pendaftaran Service Worker dilewati:', err);
      });
  }
}
