# Fábrica de apps · 4EVER SOLUTIONS TI

Cada cliente del sistema obtiene su app con **su logo, su nombre y sus colores**:
- **Página instalable** (Android y iPhone): `https://<usuario>.github.io/c/<codigo>/`
- **APK de Android** firmado: `https://github.com/<usuario>/<usuario>.github.io/releases/download/app-<codigo>/<codigo>.apk`

## Una sola vez
1. Este repositorio se llama **`<usuario>.github.io`** y es **público** (GitHub Pages gratis).
2. *Settings › Pages*: Source = **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. *Settings › Secrets and variables › Actions › New repository secret*: `FIRMA_CLAVE` = una clave larga (mínimo 20 caracteres). **Guárdala también en un lugar seguro**: sin ella no se pueden actualizar las apps ya instaladas.
4. *Actions* › **1 · Crear llave de firma (una sola vez)** › *Run workflow*.
5. En el panel de clientes (`?admin=1`) › *Precios y datos de cobro* escribe tu **usuario de GitHub**.

## Por cada cliente (unos 4 minutos)
1. El cliente sube su logo y colores en el sistema (*Configuración › Mi marca*).
2. *Actions* › **2 · App de un cliente** › *Run workflow* › escribe el código del cliente.
3. En el panel, botón 📱 del cliente › marca **Ya tiene app** › *Enviar por WhatsApp*.

Si el cliente cambia su logo, se corre otra vez el paso 2: el APK nuevo se instala encima del anterior.

## Cómo funciona
- `tools/generar.mjs` pide la marca al sistema (`?negocio=<codigo>&p=marca`) y arma `c/<codigo>/` (página, manifiesto, service worker para notificaciones e íconos).
- `tools/apk.mjs` crea el proyecto Android (Trusted Web Activity con Bubblewrap); el flujo lo compila y lo firma.
- `.well-known/assetlinks.json` lista todas las apps firmadas con tu llave: así abren a pantalla completa, sin barra del navegador.
- La llave vive cifrada en `.firma/llave.p12.enc` (AES-256, se abre solo con `FIRMA_CLAVE`).
