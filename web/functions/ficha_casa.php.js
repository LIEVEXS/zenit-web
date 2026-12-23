// Ficha de la web antigua (ficha_casa.php?id_casa=N) → ficha nueva. Si no se conoce el número o la propiedad ya no se publica, al listado de su tipo.
const MAPA = {"38": "/es/propiedad/C000038/", "41": "/es/propiedad/C000041/", "59": "/es/propiedad/C000059/", "60": "/es/propiedad/C000060/", "64": "/es/propiedad/C000064/", "65": "/es/propiedad/C000065/", "66": "/es/propiedad/C000066/", "67": "/es/propiedad/C000067/"};
export function onRequest({ request }) {
  const url = new URL(request.url);
  const destino = MAPA[url.searchParams.get('id_casa') || ''] || '/es/comprar/casas/';
  return Response.redirect(new URL(destino, url.origin).toString(), 301);
}
