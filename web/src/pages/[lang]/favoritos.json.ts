// Datos justos de cada propiedad para la lista de favoritos y la comparación (Rafa, 28/12/2026). Se piden solo al abrirla.
import type { APIRoute } from 'astro';
import type { Lang, Propiedad } from '../../lib/types';
import { getContenido, enVenta } from '../../lib/cms';
import { hrefProp, lugar, ml, nombreCar, precioDe, tipoDe } from '../../lib/i18n';

// Solo en español hasta que Rafa diga lo de los idiomas.
export function getStaticPaths() { return [{ params: { lang: 'es' } }]; }
const letra = (p: Propiedad) => (p.energia?.letraConsumo ? p.energia.letraConsumo : p.energia?.estado === 'tramite' ? 'En trámite' : p.energia?.estado === 'exento' ? 'Exento' : null);
export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang as Lang;
  const c = await getContenido();
  return new Response(JSON.stringify(enVenta(c).map((p) => ({
    ref: p.ref, url: hrefProp(lang, p), foto: p.fotos[0]?.src ?? null, titulo: ml(p.gancho, lang) || ml(p.titulo, lang),
    precio: p.precio, precioTxt: precioDe(p, lang), tipo: tipoDe(p, lang), solar: p.tipo === 'solar', zona: lugar(p), estado: p.estado,
    m2: p.superficie, parcela: p.superficieParcela ?? null, dorm: p.dormitorios, banos: p.banos, ano: p.anoConstruccion ?? null,
    cee: letra(p), car: [...new Set(p.caracteristicas.map((k) => nombreCar(p, k, lang)))],
  }))), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
