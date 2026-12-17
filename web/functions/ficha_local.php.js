// Ficha de la web antigua (ficha_local.php?id_local=N) → ficha nueva. Si no se conoce el número, al listado.
const MAPA = {"13": "/es/propiedad/L000013/", "15": "/es/propiedad/L000015/", "16": "/es/propiedad/L000016/"};
export function onRequest({ request }) {
  const url = new URL(request.url);
  const destino = MAPA[url.searchParams.get('id_local') || ''] || '/es/comprar/';
  return Response.redirect(new URL(destino, url.origin).toString(), 301);
}
