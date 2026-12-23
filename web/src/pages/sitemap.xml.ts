// /sitemap.xml (24/12/2026): la dirección que buscan por defecto Google y los programas de revisión.
// Apunta al mapa del sitio que genera @astrojs/sitemap.
import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() ?? 'https://www.inmobiliariazenit.com/').replace(/\/$/, '');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${base}/sitemap-0.xml</loc></sitemap></sitemapindex>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
