// Crea el proyecto Android (Trusted Web Activity) de un cliente con Bubblewrap.
// Uso: node tools/apk.mjs <negocio> <host> <urlIconos> <carpetaSalida>
//   host: usuario.github.io   urlIconos: dónde se sirven los íconos mientras se construye (servidor local)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TwaGenerator, TwaManifest, ConsoleLog } from '@bubblewrap/core';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [id, host, iconos, salida] = process.argv.slice(2);
if (!id || !host || !iconos || !salida) throw new Error('Uso: node tools/apk.mjs <negocio> <host> <urlIconos> <carpetaSalida>');
const a = JSON.parse(await fs.readFile(path.join(RAIZ, 'c', id, 'app.json'), 'utf8'));
const base = 'https://' + host + '/c/' + id + '/';

const twa = new TwaManifest({
  packageId: a.paquete,
  host,
  name: a.nombre,
  launcherName: a.corto,
  display: 'standalone',
  orientation: 'portrait',
  themeColor: a.color,
  themeColorDark: a.color,
  navigationColor: '#ffffff',
  navigationColorDark: '#000000',
  backgroundColor: '#ffffff',
  enableNotifications: true,
  startUrl: '/c/' + id + '/?origen=apk',
  iconUrl: iconos + '/c/' + id + '/icon-512.png',
  maskableIconUrl: iconos + '/c/' + id + '/maskable-512.png',
  monochromeIconUrl: iconos + '/c/' + id + '/badge-96.png',
  splashScreenFadeOutDuration: 300,
  signingKey: { path: './llave.p12', alias: 'cuatroever' },
  appVersionCode: a.version,
  appVersion: '1.' + a.version,
  shortcuts: [],
  generatorApp: '4ever-fabrica',
  webManifestUrl: iconos + '/c/' + id + '/manifest.webmanifest',
  fullScopeUrl: base,
  fallbackType: 'customtabs',
  features: {},
  enableSiteSettingsShortcut: false
});
const err = twa.validate();
if (err) throw new Error(err);
await fs.rm(salida, { recursive: true, force: true });
await fs.mkdir(salida, { recursive: true });
await new TwaGenerator().createTwaProject(salida, twa, new ConsoleLog('apk'));
// el proyecto queda apuntando a la dirección pública (no al servidor local de la construcción)
const bg = path.join(salida, 'app', 'build.gradle');
await fs.writeFile(bg, (await fs.readFile(bg, 'utf8')).split(iconos + '/').join('https://' + host + '/'));
await twa.saveToFile(path.join(salida, 'twa-manifest.json'));
console.log('Proyecto Android listo en ' + salida + ' (' + a.paquete + ' v' + a.version + ')');
