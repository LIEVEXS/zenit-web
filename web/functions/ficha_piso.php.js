// Ficha de la web antigua (ficha_piso.php?id_piso=N) → ficha nueva. Si no se conoce el número o la propiedad ya no se publica, al listado de su tipo.
const MAPA = {"158": "/es/propiedad/P000158/", "329": "/es/propiedad/P000329/", "333": "/es/propiedad/P000333/", "337": "/es/propiedad/P000337/", "338": "/es/propiedad/P000338/", "341": "/es/propiedad/P000341/", "346": "/es/propiedad/P000346/"};
export function onRequest({ request }) {
  const url = new URL(request.url);
  const destino = MAPA[url.searchParams.get('id_piso') || ''] || '/es/comprar/pisos/';
  return Response.redirect(new URL(destino, url.origin).toString(), 301);
}
