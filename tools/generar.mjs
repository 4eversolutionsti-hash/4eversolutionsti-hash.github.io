// Genera (o actualiza) la app instalable de un cliente en c/<negocio>/ y el archivo de verificación de Android.
// Uso: node tools/generar.mjs <negocio> [nombre corto]
// Toma nombre, colores y logo del propio sistema: <app>?negocio=<id>&p=marca
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await fs.readFile(path.join(RAIZ, 'config.json'), 'utf8'));
const id = String(process.argv[2] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
if (id.length < 3) throw new Error('Escribe el código del cliente (mínimo 3 letras o números).');

// 1. Marca del cliente
let m;
if (process.env.MARCA_JSON) m = JSON.parse(await fs.readFile(process.env.MARCA_JSON, 'utf8'));
else {
  const r = await fetch(cfg.app + '?negocio=' + id + '&p=marca', { redirect: 'follow' });
  const t = await r.text();
  try { m = JSON.parse(t); } catch (_) { throw new Error('El sistema no devolvió la marca del cliente. ¿Publicaste la versión nueva? Respuesta: ' + t.slice(0, 200)); }
}
if (m.error) throw new Error(m.error);

const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toLowerCase() : d);
const mezcla = (h, t) => { const n = parseInt(h.slice(1), 16), o = t < 0 ? 0 : 255, a = Math.abs(t); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c => ('0' + Math.round(c + (o - c) * a).toString(16)).slice(-2)).join(''); };
const limpio = s => String(s || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').replace(/\s+/g, ' ').trim();
const html = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const nombre = limpio(m.nombre).slice(0, 45) || 'Mi negocio';
const corto = (limpio(process.argv[3]) || limpio(m.corto) || nombre).slice(0, 14).trim();
const color = hex(m.color, '#0b3d91');
const oscuro = mezcla(color, -0.72), oscuro2 = mezcla(color, -0.45);
const appUrl = cfg.app + '?negocio=' + id;
const dir = path.join(RAIZ, 'c', id);
await fs.mkdir(dir, { recursive: true });

// 2. Versión (sube cada vez que se regenera; el APK la usa como versionCode)
let previo = {};
try { previo = JSON.parse(await fs.readFile(path.join(dir, 'app.json'), 'utf8')); } catch (_) { }
const version = (Number(previo.version) || 0) + 1;
const seg = /^[a-z]/.test(id) ? id : 'n' + id;
const paquete = previo.paquete || (cfg.paquete + '.' + seg);

// 3. Íconos: con logo (fondo blanco) o con iniciales (fondo del color de la marca)
const logo = /^data:image\//.test(m.logo || '') ? Buffer.from(m.logo.split(',')[1], 'base64') : null;
const iniciales = nombre.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'A';
function svgIniciales(size, pad, fondo, letra) {
  const fs_ = Math.round(size * (1 - 2 * pad) * (iniciales.length > 1 ? 0.5 : 0.62));
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
    (fondo ? `<rect width="100%" height="100%" fill="${fondo}"/>` : '') +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${fs_}" fill="${letra}">${html(iniciales)}</text></svg>`);
}
async function icono(size, pad, archivo) {
  let buf;
  if (logo) {
    const inner = Math.round(size * (1 - 2 * pad));
    const l = await sharp(logo, { density: 300 }).resize(inner, inner, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer();
    buf = await sharp({ create: { width: size, height: size, channels: 4, background: '#ffffff' } }).composite([{ input: l, gravity: 'center' }]).png().toBuffer();
  } else buf = await sharp(svgIniciales(size, pad, color, '#ffffff')).png().toBuffer();
  await fs.writeFile(path.join(dir, archivo), buf);
}
await icono(512, 0.1, 'icon-512.png');
await icono(192, 0.1, 'icon-192.png');
await icono(180, 0.1, 'apple-touch-icon.png');
await icono(512, 0.2, 'maskable-512.png');
// Ícono pequeño de la barra de notificaciones: una sola tinta (blanco sobre transparente)
await fs.writeFile(path.join(dir, 'badge-96.png'), await sharp(svgIniciales(96, 0.08, '', '#ffffff')).png().toBuffer());

// 4. Página, manifiesto y service worker
const rel = (s, o) => Object.keys(o).reduce((a, k) => a.split(k).join(o[k]), s);
const tpl = await fs.readFile(path.join(RAIZ, 'plantilla', 'index.html'), 'utf8');
await fs.writeFile(path.join(dir, 'index.html'), rel(tpl, {
  __NOMBRE__: html(nombre), __CORTO__: html(corto), __COLOR__: color, __OSCURO2__: oscuro2, __OSCURO__: oscuro,
  __APP__: JSON.stringify(appUrl), __NEG__: JSON.stringify(id)
}));
const sw = await fs.readFile(path.join(RAIZ, 'plantilla', 'sw.js'), 'utf8');
await fs.writeFile(path.join(dir, 'sw.js'), rel(sw, {
  __CORTO_JS__: JSON.stringify(corto), __CORTO__: corto.replace(/\*\//g, ''), __NEG__: JSON.stringify(id), __VERSION__: String(version), __APP__: JSON.stringify(appUrl)
}));
await fs.writeFile(path.join(dir, 'manifest.webmanifest'), JSON.stringify({
  name: nombre, short_name: corto, description: 'Sistema de gestión de ' + nombre,
  id: './', start_url: './?origen=app', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: oscuro, theme_color: color, lang: 'es-CO',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2));
const info = { negocio: id, nombre, corto, color, paquete, version, actualizado: new Date().toISOString() };
await fs.writeFile(path.join(dir, 'app.json'), JSON.stringify(info, null, 2));

// 5. Verificación de Android (abre sin barra de navegador): todas las apps firmadas con la misma llave
let huella = '';
try { huella = (await fs.readFile(path.join(RAIZ, '.firma', 'huella.txt'), 'utf8')).trim(); } catch (_) { }
if (huella) {
  const paquetes = [];
  for (const d of await fs.readdir(path.join(RAIZ, 'c'), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    try { paquetes.push(JSON.parse(await fs.readFile(path.join(RAIZ, 'c', d.name, 'app.json'), 'utf8')).paquete); } catch (_) { }
  }
  const al = paquetes.sort().map(p => ({ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: p, sha256_cert_fingerprints: [huella] } }));
  await fs.writeFile(path.join(RAIZ, '.well-known', 'assetlinks.json'), JSON.stringify(al, null, 2));
}
console.log(JSON.stringify(info));
