# Web de Inmobiliaria Zenit

Sitio nuevo de inmobiliariazenit.com con panel de administración para que la oficina actualice propiedades, blog, seguros y datos de contacto sin tocar código.

```
zenit-web/
├─ web/      La web (Astro). Se genera como páginas estáticas en 5 idiomas: rápida, segura y buena para Google.
├─ studio/   El panel de administración (Sanity Studio), en español.
├─ scripts/  Importación inicial del contenido (las 29 propiedades con sus fotos, el blog, los seguros).
└─ netlify.toml  Configuración antigua de Netlify (ya no se usa: desde el 17/12/2026 la web está en Cloudflare Pages).
```

## Cómo funciona

1. Tu padre entra en el panel (`https://zenit-panel.<cuenta>.workers.dev/inmuebles`; se publica con `node publicar-panel.mjs` dentro de `studio/`), añade o edita una propiedad, sube las fotos y pulsa **Publicar**.
2. Sanity avisa a Cloudflare Pages (webhook) y Cloudflare vuelve a generar la web entera en 1–2 minutos.
3. La web que ve el público son páginas estáticas: no hay base de datos expuesta, nada que hackear, nada que mantener.

Sin panel configurado, la web se construye con los datos semilla de `web/src/data/seed` (la cartera actual), así que se puede ver y desplegar desde el primer día.

## Probar en local

```powershell
cd web
npm install
npm run dev
```

Abre http://localhost:4321/es/ . Para ver la versión final: `npm run build` y `npm run preview`.

## Poner en marcha el panel (una sola vez)

1. Crea una cuenta gratuita en https://www.sanity.io (con Google va rápido) y un proyecto nuevo: "Inmobiliaria Zenit", dataset `production`, público.
   Apunta el **Project ID** (sanity.io/manage).
2. Crea un token de escritura: sanity.io/manage → el proyecto → API → Tokens → "Add API token", permiso **Editor**.
3. Importa el contenido actual:
   ```powershell
   cd scripts
   npm install
   copy .env.example .env     # y rellena SANITY_PROJECT_ID y SANITY_WRITE_TOKEN
   npm run importar           # sube 29 propiedades, 669 fotos, 3 artículos, 6 seguros y los ajustes (tarda unos minutos)
   ```
4. Arranca el panel en local para comprobarlo:
   ```powershell
   cd studio
   npm install
   copy .env.example .env     # y rellena SANITY_STUDIO_PROJECT_ID
   npm run dev                # http://localhost:3333
   ```
5. Publica el panel en internet (gratis, alojado por Sanity): `npm run deploy` dentro de `studio`. Te pedirá iniciar sesión y el nombre del panel.
6. Invita a tu padre: sanity.io/manage → el proyecto → Members → Invite (con su email, rol Editor). Entrará con Google o con un enlace al correo, sin contraseña que recordar.

## Cambio sin riesgo: las dos webs a la vez

La web antigua no se toca hasta que la nueva esté probada. El plan:

1. **Web nueva en dirección de prueba.** Cloudflare Pages la publica gratis en `https://zenit-inmobiliaria.pages.dev` con la variable `MODO_PRUEBAS=true`: lleva una franja naranja «Versión de pruebas» y Google no la indexa. La antigua sigue igual en inmobiliariazenit.com, con ClickViviendas y el mismo correo.
2. **Tu padre la usa en paralelo** unas semanas: sube propiedades en el panel nuevo y comprueba que todo va bien.
3. **Día del cambio:** solo se cambia en IONOS el registro de la web (A/CNAME de `www` y la raíz) para que apunte a Cloudflare Pages (dominio personalizado del proyecto), y se quita `MODO_PRUEBAS`. El correo (MX) no se toca: info@ sigue funcionando igual.
4. **Marcha atrás en minutos:** si algo falla, se vuelve a poner el registro anterior y aparece de nuevo la web de ClickViviendas.
5. **ClickViviendas se mantiene pagado 1 o 2 meses** después del cambio, como red de seguridad. Solo entonces se da de baja.

No hace falta comprar otro dominio para probar: la dirección `pages.dev` es gratis y no compite con el dominio real en Google. Si se quiere una dirección más presentable, vale un subdominio del actual (`nueva.inmobiliariazenit.com`). Comprar `inmobiliariazenit.es` sí merece la pena, pero como protección de marca, no como web de pruebas.

## Publicar la web (Cloudflare Pages, gratis)

Desde el 17/12/2026 la web está en Cloudflare Pages (en Netlify se agotaron los créditos gratuitos). Proyecto `zenit-inmobiliaria`, conectado a este repositorio (solo este):
- Directorio raíz `web`, comando `npm run build`, salida `dist`.
- Variables: `SANITY_PROJECT_ID`, `SANITY_DATASET`, `MODO_PRUEBAS=true` (quitar el día del cambio), `NODE_VERSION=22`.
- Cada push a `main` publica. **Norma: subir solo la versión definitiva de cada tanda**, revisada antes en local.
- Webhook de Sanity → «enlace de implementación» del proyecto (Configuración → Compilaciones).
- Redirecciones en `web/public/_redirects`; las fichas antiguas con `?id_…` las resuelve `web/functions/`.
- Formularios (contacto, vender, visita y aviso de alquiler anual): se envían a `/api/contacto`, que los pasa al Worker `zenit-contactos` (carpeta `contactos/`). Primero guarda el mensaje (base de datos en la UE, se borra a los 12 meses) y después avisa por email a la oficina. Pruebas: `node --test` en esa carpeta.
- Dominio: en el proyecto → Dominios personalizados → `inmobiliariazenit.com` y `www`.

## Idiomas y textos

- La interfaz está en 5 idiomas (ES, EN, FR, DE, NL) en `web/src/data/ui.json`.
- El contenido (propiedades, blog) se escribe en español en el panel; las traducciones son opcionales (pestaña "Traducciones"). Si falta una traducción, la web muestra el español.
- Las traducciones actuales de la cartera se generaron automáticamente y conviene que las revise alguien.
- Se puede añadir más adelante traducción automática (DeepL) al publicar; está previsto en el código (`cms.ts` lee cualquier idioma que exista en el documento).

## Reservar visita y calendario

El botón "Reservar visita" de cada ficha envía la petición por formulario (se guarda y avisa por email) o por WhatsApp, y ofrece al visitante guardar la cita en su calendario. Para que la cita entre sola en la agenda de la oficina, el siguiente paso es enlazar con una herramienta de citas (Google Calendar "Citas" o Cal.com, gratuitos) y poner su enlace en Ajustes; está previsto.

## Costes

Sanity (plan gratuito) + Cloudflare Pages (plan gratuito, sin límite de tráfico) = 0 €/mes. Solo se paga el dominio, como ahora.
