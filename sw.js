// Service worker: la app abre aunque se corte internet en la oficina.
// Archivos de la app: primero la red (siempre la última versión); sin red, la
// copia guardada. Los datos los maneja Firebase por su cuenta.
const VERSION = 'ruta-v8';
const APP = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/util.js', 'js/store.js', 'js/firebase-config.js', 'js/recorrido.js',
  'js/hoja.js', 'js/acciones.js', 'js/importar.js', 'js/demo.js', 'js/carga-inicial.js', 'js/formato.js', 'js/impresion.js',
  'js/views/hoy.js', 'js/views/hoja.js', 'js/views/pedidos.js',
  'js/views/clientes.js', 'js/views/importar.js', 'js/views/ajustes.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/logo-donasol.jpg'
];
const EXTERNOS = [
  'https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore-compat.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(APP).then(() => Promise.all(EXTERNOS.map((u) => c.add(u).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const propio = url.origin === self.location.origin;
  const libreria = url.href.startsWith('https://www.gstatic.com/firebasejs/') || url.host === 'cdn.sheetjs.com';
  const fuente = url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com';
  if (!propio && !libreria && !fuente) return; // Firestore y Auth van directo
  if (propio && url.pathname.includes('/datos/')) return; // datos locales: nunca se guardan en caché

  if (propio) {
    // Red primero ("no-cache": siempre pregunta si cambió), copia guardada si no hay señal.
    e.respondWith(
      fetch(req.url, { cache: 'no-cache' }).then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
        return r;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
    );
    return;
  }
  // Librerías y tipografías: copia guardada primero
  e.respondWith(
    caches.match(req).then((r) => r || fetch(req).then((resp) => {
      if (resp.ok || resp.type === 'opaque') { const copia = resp.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return resp;
    }))
  );
});
