// 有網路就拿最新版，沒網路就用上次存的畫面。帳目不經過這裡。
// 一律向伺服器確認（no-cache），index.html 裡的 ?v= 每次改版要一起加一，新舊檔案才不會混用。
const V = 'ledger-shell-3', FILES = ['./', 'style.css', 'core.js', 'app.js', 'xlsx.js', 'outfit.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ledger-shell-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = async (q, r) => { const c = await caches.open(V); await c.delete(q, { ignoreSearch: true }); await c.put(q, r); };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) e.waitUntil(keep(e.request.url, r.clone())); return r; }).catch(() => caches.match(e.request.url, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
