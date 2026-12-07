/* DANEST POS service worker: caches the app shell so it opens fast and loads offline.
   Firestore/Auth traffic is never cached, so sales and stock always come live from Firebase. */
const CACHE = 'danest-pos-shell-v14';
const SHELL = ['./', './index.html', './manifest.webmanifest', './pos-icon.svg', './pos-icon-192.png', './pos-icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.searchParams.has('_')) return;   // version checks always go straight to the network
  const sameOrigin = u.origin === location.origin;
  const sdk = (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) || (u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/'));
  if (!sameOrigin && !sdk) return;               // Firestore, Auth, fonts etc. go straight to the network
  if (r.mode === 'navigate') {                   // pages: network first, cached copy when offline
    e.respondWith(fetch(r.url, { cache: 'no-store' }).then(res => { caches.open(CACHE).then(c => c.put('./index.html', res.clone())); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {   // assets: cache first
    if (res.ok) caches.open(CACHE).then(c => c.put(r, res.clone()));
    return res;
  })));
});
