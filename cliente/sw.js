// Deja la app del cliente disponible sin internet. Sus archivos: primero la red (así toma la última versión) y, si no hay,
// la copia. Las librerías de Firebase llevan su versión en la dirección: basta la copia.
const C = 'pcc-1', BASE = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('pcc-') && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const keep = (x) => { if (x.ok) { const y = x.clone(); caches.open(C).then((c) => c.put(r, y)); } return x; };
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true }).then((x) => x || caches.match('./'))));
  else if (u.href.startsWith('https://www.gstatic.com/firebasejs/')) e.respondWith(caches.match(r).then((x) => x || fetch(r).then(keep)));
});
