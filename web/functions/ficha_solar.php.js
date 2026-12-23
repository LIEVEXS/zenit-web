// Ficha de la web antigua (ficha_solar.php?id_solar=N) → ficha nueva. Si no se conoce el número o la propiedad ya no se publica, al listado de su tipo.
const MAPA = {"13": "/es/propiedad/S000013/", "15": "/es/propiedad/S000015/", "16": "/es/propiedad/S000016/", "17": "/es/propiedad/S000017/", "18": "/es/propiedad/S000018/", "19": "/es/propiedad/S000019/", "8": "/es/propiedad/S000008/"};
export function onRequest({ request }) {
  const url = new URL(request.url);
  const destino = MAPA[url.searchParams.get('id_solar') || ''] || '/es/comprar/solares/';
  return Response.redirect(new URL(destino, url.origin).toString(), 301);
}
