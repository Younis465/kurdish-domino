// Keeps a copy of the game's files so it opens fast and can be installed.
// Fresh files always win when there is a connection, so updates arrive at once.
const C = 'kd-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/css/app.css', '/js/app.js', '/js/art.js', '/js/i18n.js', '/js/layout.js', '/js/damaboard.js', '/js/konkan.js', '/js/konkantable.js', '/js/net.js', '/js/prices.js', '/js/sound.js', '/js/throw.js', '/js/phrases.js', '/js/voice.js', '/js/adpcm.js', '/js/mic.js', '/fonts/vazirmatn-arabic-wght-normal.woff2', '/fonts/aref-ruqaa-arabic-700-normal.woff2']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/ws' || u.pathname.startsWith('/audio/') || u.pathname.endsWith('.apk')) return;
  const key = e.request.mode === 'navigate' ? '/' : e.request;
  if (u.pathname.startsWith('/fonts/')) return e.respondWith(caches.match(key).then(r => r || fetch(e.request)));
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});
