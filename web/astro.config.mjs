// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Sitio estático: cada publicación en el panel (Sanity) lanza una reconstrucción en Cloudflare Pages y la web se regenera entera.
export default defineConfig({
  site: 'https://www.inmobiliariazenit.com',
  output: 'static',
  trailingSlash: 'always',
  i18n: {
    locales: ['es', 'en', 'fr', 'de', 'nl'],
    defaultLocale: 'es',
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    // Las alternativas hreflang van en cada página; el sitemap solo lista las URLs públicas.
    sitemap({
      filter: (page) => !page.includes('/aviso-legal/') && !page.includes('/gracias/') && !page.includes('/servicios/') && page !== 'https://www.inmobiliariazenit.com/',
    }),
  ],
  compressHTML: true,
});
