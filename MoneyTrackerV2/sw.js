// Service worker Kasku: aplikasi bisa dibuka tanpa internet.
// Semua isi aplikasi ada di index.html (tanpa CDN), jadi cukup dibuka sekali saat online.
// Halaman utama memakai "jaringan dulu" agar pembaruan langsung terpasang; bila offline, dipakai salinan tersimpan.
// Jika Anda mengubah berkas aplikasi, naikkan versi (v1 -> v2) agar HP memuat yang terbaru.
const V = 'kasku-v1';
const u = p => new URL(p, self.registration.scope).href;
const INDEX = u('index.html');
const CORE = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].map(u);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(url =>
    fetch(url, { cache: 'reload' }).then(r => (r.ok ? c.put(url, r) : null)).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const wait = ms => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin) return;           // kurs dari internet dll. tidak disentuh
  const nav = r.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isDoc = nav || url.pathname.endsWith('/manifest.json');
  if (isDoc) {
    e.respondWith((async () => {
      const key = nav ? INDEX : r.url;
      const cache = await caches.open(V);
      try {
        const res = await Promise.race([fetch(nav ? INDEX : r.url, { cache: 'no-cache' }), wait(3500)]);
        if (res && res.ok) cache.put(key, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(key)) || (await cache.match(INDEX)) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
    return res;
  })));
});
