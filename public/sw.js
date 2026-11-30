/**
 * Service worker Gym World (PWA). Sengaja ditulis tangan, tanpa plugin, supaya aturannya jelas:
 * - Halaman (navigasi): jaringan dulu, supaya versi baru langsung terpakai; cadangan dari cache saat offline.
 * - /assets/* (berhash) dan /ikon/*: cache dulu; namanya berubah tiap build, jadi tidak pernah basi.
 * - Huruf Google: pakai cache sambil memperbarui di belakang.
 * - Selain itu (Supabase, server ruang, WebSocket): tidak disentuh. Data akun dan multiplayer selalu langsung ke server.
 */
const VERSI = 'gw-2';
const HALAMAN = `${VERSI}-halaman`, ASET = `${VERSI}-aset`, HURUF = `${VERSI}-huruf`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(HALAMAN).then((c) => c.addAll(['/', '/manifest.webmanifest', '/ikon/ikon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !k.startsWith(VERSI)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Hanya halaman game ('/') yang disimpan untuk offline; halaman lain (misalnya kebijakan privasi) langsung dari jaringan.
  if (req.mode === 'navigate' && url.origin === location.origin && url.pathname === '/') {
    e.respondWith(fetch(req).then((r) => { const salin = r.clone(); caches.open(HALAMAN).then((c) => c.put('/', salin)); return r; })
      .catch(() => caches.match('/').then((r) => r || Response.error())));
    return;
  }
  if (url.origin === location.origin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/ikon/'))) {
    e.respondWith(caches.open(ASET).then((c) => c.match(req).then((ada) => ada || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(HURUF).then((c) => c.match(req).then((ada) => {
      const baru = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => ada);
      return ada || baru;
    })));
  }
});
