// Antoki · caché de la página. Sube la versión en cada cambio (y el ?v= en index.html).
const CACHE = 'antoki-web-v4';
const ARCHIVOS = [
  './', 'index.html', 'css/app.css?v=4', 'js/app.js?v=4', 'img/logo.svg', 'aviso-de-privacidad.html',
  'img/ui/2A-platillo-inicio.webp', 'img/ui/3A-momento-bienvenida.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Red primero; si no hay conexión, usa la caché
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    const copia = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request)));
});
