/* Escrito Está — service worker de la versión web.
   Guarda toda la app la primera vez para que funcione sin conexión.
   `npm run web` reemplaza VERSION y FILES al compilar dist-web/. */
const VERSION = '2b8b3697bb66';
const FILES = ["./","css/app.css","data/biblia.json","data/lecciones.json","fonts/LICENSE-Lora.txt","fonts/LICENSE-Nunito.txt","fonts/lora-latin-400-italic.woff2","fonts/lora-latin-400-normal.woff2","fonts/lora-latin-600-normal.woff2","fonts/lora-latin-700-normal.woff2","fonts/nunito-latin-400-normal.woff2","fonts/nunito-latin-600-normal.woff2","fonts/nunito-latin-700-normal.woff2","fonts/nunito-latin-800-normal.woff2","img/bienvenida.jpg","img/certificado.jpg","img/icon-192.png","img/icon-512.png","img/icon.svg","img/lecciones/01.jpg","img/lecciones/02.jpg","img/lecciones/03.jpg","img/lecciones/04.jpg","img/lecciones/05.jpg","img/lecciones/06.jpg","img/lecciones/07.jpg","img/lecciones/08.jpg","img/lecciones/09.jpg","img/lecciones/10.jpg","img/lecciones/11.jpg","img/lecciones/12.jpg","img/lecciones/13.jpg","img/lecciones/14.jpg","img/lecciones/15.jpg","img/lecciones/16.jpg","img/lecciones/17.jpg","img/lecciones/18.jpg","img/lecciones/19.jpg","img/lecciones/20.jpg","img/lecciones/21.jpg","img/lecciones/22.jpg","img/lecciones/23.jpg","img/lecciones/24.jpg","img/lecciones/25.jpg","img/lecciones/26.jpg","img/lecciones/27.jpg","img/lecciones/28.jpg","img/medallas/m1.png","img/medallas/m2.png","img/medallas/m3.png","img/medallas/m4.png","img/medallas/m5.png","img/medallas/m6.png","img/portada-compartir.jpg","img/unidades/u1.jpg","img/unidades/u2.jpg","img/unidades/u3.jpg","img/unidades/u4.jpg","img/unidades/u5.jpg","img/unidades/u6.jpg","index.html","js/app.js","js/guide.js","manifest.webmanifest"];
const CACHE = 'escrito-esta-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('escrito-esta-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
