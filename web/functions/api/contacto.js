// Envíos de los formularios: los pasa al Worker «zenit-contactos» (carpeta contactos/) por un enlace interno.
export function onRequest({ request, env }) {
  if (!env.CONTACTOS) return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
  return env.CONTACTOS.fetch(request);
}
