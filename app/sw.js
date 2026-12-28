// Antoki app · caché para que abra rápido y funcione sin señal.
// En cada cambio: sube la versión aquí (antoki-app-v6) y el ?v= en index.html.
const CACHE = 'antoki-app-v6';
const ARCHIVOS = [
  './', 'index.html', 'css/app.css?v=6', 'js/tema.js?v=6', 'js/config.js?v=6', 'js/datos-demo.js?v=6', 'js/mapa-base.js?v=6', 'js/api.js?v=6', 'js/app.js?v=6',
  'vendor/supabase.js?v=6', 'vendor/leaflet/leaflet.js?v=6', 'vendor/leaflet/leaflet.css',
  'fuentes/gabarito.woff2', 'fuentes/inter.woff2', 'img/logo.svg', 'manifest.webmanifest'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => (k.startsWith('antoki-app-') || k === 'antoki-mapa') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return; // Supabase y demás: siempre directo a internet
  // Archivos de la app: red primero; si no hay conexión, la copia guardada.
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && r.type === 'basic') { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
