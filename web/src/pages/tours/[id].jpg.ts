// Las fotos 360 se sirven desde la propia web: el visor necesita leer sus píxeles y Sanity solo se lo deja a las webs dadas de alta.
import type { APIRoute } from 'astro';
import { getContenido } from '../../lib/cms';

export async function getStaticPaths() {
  const { propiedades } = await getContenido();
  const fotos = new Map(propiedades.flatMap((p) => p.tours ?? []).flatMap((v) => (v.tipo === 'foto' ? [[v.url, v.origen] as const] : [])));
  return [...fotos].map(([url, origen]) => ({ params: { id: url.slice('/tours/'.length, -'.jpg'.length) }, props: { origen } }));
}
export const GET: APIRoute = async ({ props }) => {
  const r = await fetch(props.origen);
  if (!r.ok) throw new Error(`No se ha podido copiar la foto 360 (${r.status}): ${props.origen}`);
  return new Response(await r.arrayBuffer(), { headers: { 'Content-Type': 'image/jpeg' } });
};
