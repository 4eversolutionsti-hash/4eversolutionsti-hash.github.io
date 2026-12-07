/* Service worker de la app de Tienda Prueba: guarda la pantalla de inicio y muestra las notificaciones. */
const NEG = "tiendaprueba";
const VERSION = NEG + '-v1';
const CFG = NEG + '-cfg';
const BASICOS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './badge-96.png'];
const API = "https://script.google.com/macros/s/AKfycbyWcDYX36OKN5DXERsYjDs_vTBBHTWNR1egzoUySdFHWT54BWT9UyLvFTrys-eBmo-4/exec?negocio=tiendaprueba" + '&p=notif&s=';

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf(NEG + '-v') === 0 && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Solo los archivos de la cáscara: primero la red, si no hay conexión la copia guardada.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

async function secreto() {
  try { const c = await caches.open(CFG); const r = await c.match('./_cfg'); return r ? (await r.json()).secreto : ''; } catch (_) { return ''; }
}

// El servidor solo «despierta» al celular; aquí se descargan los avisos pendientes.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let items = [];
    const s = await secreto();
    if (s) { try { const r = await fetch(API + encodeURIComponent(s), { cache: 'no-store' }); items = (await r.json()).items || []; } catch (_) { } }
    if (!items.length) items = [{ titulo: "Tienda Prueba", cuerpo: 'Tienes novedades en tu sistema. Toca para abrir.', ruta: '' }];
    for (const n of items) {
      await self.registration.showNotification(n.titulo || "Tienda Prueba", { body: n.cuerpo || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: n.id || (NEG + '-' + Date.now()), data: { ruta: n.ruta || '' }, vibrate: [120, 60, 120] });
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ruta = (e.notification.data && e.notification.data.ruta) || '';
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) { if (c.url.indexOf(self.registration.scope) === 0) { c.postMessage({ t: '4ever-sw', ruta }); return c.focus(); } }
    return self.clients.openWindow('./?ruta=' + encodeURIComponent(ruta));
  })());
});
