// Ficha de la web antigua (ficha_negocio.php?id_negocio=N) → ficha nueva. Si no se conoce el número o la propiedad ya no se publica, al listado de su tipo.
const MAPA = {"1": "/es/propiedad/N000001/", "2": "/es/propiedad/N000002/"};
export function onRequest({ request }) {
  const url = new URL(request.url);
  const destino = MAPA[url.searchParams.get('id_negocio') || ''] || '/es/comprar/negocios/';
  return Response.redirect(new URL(destino, url.origin).toString(), 301);
}
