/* Service Worker — PerangkatAjar Pro (100% Offline-First PWA) */
const CACHE_VERSION = 'perangkatajar-pro-v2.1.3';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/login-hero.jpg',
  './css/base.css',
  './css/components.css',
  './css/paper.css',
  './js/app.js',
  './js/auth.js',
  './js/crypto.js',
  './js/idbStorage.js',
  './js/pwa.js',
  './js/config.js',
  './js/store.js',
  './js/ui.js',
  './js/validators.js',
  './js/preview.js',
  './js/theme.js',
  './js/richText.js',
  './js/kktpAnalyzer.js',
  './js/exporter.js',
  './js/sync.js',
  './js/aiHelper.js',
  './js/cpReferensi.js',
  './js/demoData.js',
  './js/presetBuilder.js',
  './js/tahap2Builder.js',
  './js/tahap3Builder.js',
  './js/cp/shared.js',
  './js/cp/agama.js',
  './js/cp/wajibUmum.js',
  './js/cp/mipa.js',
  './js/cp/ipsHumaniora.js',
  './js/cp/bahasaTeknologiSeni.js',
  './js/cp/sd.js',
  './js/cp/smp.js',
  './js/cp/smk.js',
  './js/modules/adminDashboard.js',
  './js/modules/adminGuru.js',
  './js/modules/adminMapel.js',
  './js/modules/adminPerangkat.js',
  './js/modules/adminPengaturan.js',
  './js/modules/dashboard.js',
  './js/modules/guruMapel.js',
  './js/modules/guruPerangkat.js',
  './js/modules/identitas.js',
  './js/modules/ape.js',
  './js/modules/cpTpAtp.js',
  './js/modules/prota.js',
  './js/modules/promes.js',
  './js/modules/kktp.js',
  './js/modules/modulAjar.js',
  './js/modules/lkpd.js',
  './js/modules/asesmen.js',
  './js/modules/supervisi.js',
  './js/modules/pengaturan.js'
];

// Pustaka ekspor DOCX & XLSX via CDN (di-cache oportunistik agar ekspor tetap berjalan saat offline)
const OPTIONAL_CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/docx@9.5.1/dist/index.iife.js',
  'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'
];

const BYPASS_HOSTS = [
  'script.google.com',
  'script.googleusercontent.com',
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'api.groq.com'
];

const IMMUTABLE_CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'cdn.sheetjs.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await cache.addAll(APP_SHELL_ASSETS);
      // Warm-cache pustaka ekspor tanpa menggagalkan instalasi saat koneksi lambat/terputus
      await Promise.allSettled(
        OPTIONAL_CDN_ASSETS.map(async (url) => {
          const res = await fetch(url, { mode: 'cors' });
          if (res && res.ok) {
            await cache.put(url, res);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('perangkatajar-pro-') && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) return;

  // Navigasi dokumen utama: Network-First dengan fallback cache instan saat offline
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            cache.put('./index.html', fresh.clone());
          }
          return fresh;
        } catch {
          return (
            (await cache.match(request)) ||
            (await cache.match('./index.html')) ||
            (await cache.match('./'))
          );
        }
      })()
    );
    return;
  }

  // Pustaka CDN versi tetap & berkas font: Cache-First agar hemat kuota & cepat
  if (IMMUTABLE_CDN_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        const cached = await cache.match(request);
        if (cached) return cached;
        const fresh = await fetch(request);
        if (fresh && (fresh.ok || fresh.type === 'opaque')) {
          cache.put(request, fresh.clone());
        }
        return fresh;
      })()
    );
    return;
  }

  // Seluruh aset aplikasi lokal & stylesheet font: Stale-While-Revalidate
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request, { ignoreSearch: url.origin === self.location.origin });
      const networkFetch = fetch(request)
        .then((fresh) => {
          if (fresh && (fresh.ok || fresh.type === 'opaque')) {
            cache.put(request, fresh.clone());
          }
          return fresh;
        })
        .catch(() => null);

      if (cached) {
        return cached;
      }
      const fresh = await networkFetch;
      if (fresh) return fresh;
      return new Response('Sumber daya luring tidak ditemukan.', {
        status: 503,
        statusText: 'Offline'
      });
    })()
  );
});
