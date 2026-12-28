// Antoki · caché de la página. Sube la versión en cada cambio (y el ?v= en index.html).
const CACHE = 'antoki-web-v6';
const ARCHIVOS = [
  './', 'index.html', 'css/app.css?v=6', 'js/app.js?v=6', 'img/logo.svg', 'aviso-de-privacidad.html',
  'fuentes/gabarito.woff2', 'img/app/resta-1.webp', 'img/app/resta-2.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    // Solo borra versiones viejas de esta página; la app (app/) maneja su propia caché
    .then(ks => Promise.all(ks.filter(k => k.startsWith('antoki-web-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Red primero; si no hay conexión, usa la caché
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/app/') && !url.pathname.includes('/img/app/')) return;
  e.respondWith(fetch(e.request).then(r => {
    // Solo guarda respuestas correctas de este mismo sitio
    if (r.ok && r.type === 'basic') {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
    }
    return r;
  }).catch(() => caches.match(e.request)));
});
