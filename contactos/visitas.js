// Visitas a los inmuebles (27/12/2026): qué huecos se ofrecen en la web y qué hace la oficina con cada petición.
// Una visita es un contacto más (tabla «contactos», formulario «visita»): su estado va dentro de «datos», con el día y la hora.
// Estados: pedida (o vacío) · confirmada · cambiada (confirmada en otro día u hora) · anulada. Solo ocupan hueco las confirmadas y las cambiadas.
// Nada de esto escribe al cliente: la oficina le llama.
// El horario se ajusta en el panel (documento público «ajustes», campo «visitas»); los datos del cliente nunca pasan por ahí.

const SANITY = 'l4lwtyrz', API = 'v2026-07-01';
const HORA = 60 * 60e3;

/** Horario de EJEMPLO, hasta que la oficina guarde el suyo. dia: 1 = lunes … 7 = domingo. */
export const EJEMPLO = {
  ejemplo: true, duracion: 60, antelacion: 24, dias: 21, cerrados: ['2027-01-01', '2027-01-06'],
  semana: [1, 2, 3, 4, 5].map((dia) => ({ dia, horas: ['10:00', '11:00', '12:00', '17:00', '18:00'] })),
};

export const fechaOk = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().slice(0, 10) === f;
export const horaOk = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || '');
const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const entre = (v, min, max, si) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : si);

/** Lo guardado en el panel, saneado. Sin nada guardado, el ejemplo. */
export function horario(v) {
  if (!v || !Array.isArray(v.semana)) return EJEMPLO;
  return {
    ejemplo: v.ejemplo === true,
    duracion: entre(v.duracion, 15, 240, 60), antelacion: entre(v.antelacion, 0, 168, 24), dias: entre(v.dias, 1, 60, 21),
    cerrados: (v.cerrados || []).filter(fechaOk),
    semana: v.semana.filter((s) => s?.dia >= 1 && s.dia <= 7).map((s) => ({ dia: s.dia, horas: [...new Set((s.horas || []).filter(horaOk))].sort() })),
  };
}

/** Fecha y hora de Sanxenxo, como «2026-12-28T10:00». */
export const enMadrid = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(ms).replace(' ', 'T');
const sumarDias = (f, n) => new Date(Date.parse(f) + n * 24 * HORA).toISOString().slice(0, 10);

/** Días y horas que se pueden pedir. ocupadas: [{fecha, hora}] ya confirmadas (la oficina hace una visita a la vez). */
export function huecos(h, ocupadas, ahora = Date.now()) {
  const hoy = enMadrid(ahora).slice(0, 10), desde = enMadrid(ahora + h.antelacion * HORA), dias = [];
  for (let i = 0; i <= h.dias; i++) {
    const fecha = sumarDias(hoy, i);
    if (h.cerrados.includes(fecha)) continue;
    const suyas = ocupadas.filter((o) => o.fecha === fecha && horaOk(o.hora)).map((o) => minutos(o.hora));
    const horas = h.semana.filter((s) => s.dia === (new Date(fecha).getUTCDay() || 7)).flatMap((s) => s.horas)
      .filter((x) => `${fecha}T${x}` >= desde && !suyas.some((o) => Math.abs(o - minutos(x)) < h.duracion));
    if (horas.length) dias.push({ fecha, horas });
  }
  return dias;
}

export async function leerHorario(pedir = fetch) {
  const r = await pedir(`https://${SANITY}.apicdn.sanity.io/${API}/data/query/production?query=${encodeURIComponent('*[_id=="ajustes"][0].visitas')}`, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('horario ' + r.status);
  return horario((await r.json()).result);
}

const D = (campo) => `json_extract(datos,'$.${campo}')`;
const MIN = (x) => `(CAST(substr(${x},1,2) AS INTEGER)*60+CAST(substr(${x},4,2) AS INTEGER))`;
const OCUPA = `formulario='visita' AND spam=0 AND ${D('estado')} IN ('confirmada','cambiada')`;
/** Condición SQL (fecha, hora, duración, id propio): nadie más tiene ese rato. Va dentro de la misma orden que escribe,
 *  y la base hace las escrituras de una en una: dos a la vez no pueden quedarse el mismo hueco. */
export const LIBRE = `NOT EXISTS (SELECT 1 FROM contactos WHERE ${OCUPA} AND ${D('fecha')}=? AND abs(${MIN(D('hora'))}-${MIN('?')})<? AND id<>?)`;
export const paramsLibre = (fecha, hora, duracion, id) => [fecha, hora, hora, duracion, id];

export const ocupadas = async (env, desde) =>
  (await env.DB.prepare(`SELECT ${D('fecha')} AS fecha, ${D('hora')} AS hora FROM contactos WHERE ${OCUPA} AND ${D('fecha')}>=?`).bind(desde).all()).results;

const json = (cuerpo, status = 200) => Response.json(cuerpo, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
export const esPrueba = (sitio) => sitio.endsWith('.pages.dev') || sitio.startsWith('localhost') || sitio.startsWith('127.');

export async function libres(env, sitio, ahora = Date.now()) {
  const h = await leerHorario(env.PEDIR);
  // En la web oficial no se ofrece un horario que nadie de la oficina ha dado por bueno.
  if (h.ejemplo && !esPrueba(sitio)) return { h, dias: [] };
  return { h, dias: huecos(h, await ocupadas(env, enMadrid(ahora).slice(0, 10)), ahora) };
}

/** GET /api/visitas: lo que ve el visitante. Solo días y horas libres, nunca quién ha pedido las demás. */
export async function publicarHuecos(req, env) {
  if (req.method !== 'GET') return new Response('Método no permitido', { status: 405, headers: { allow: 'GET' } });
  const { h, dias } = await libres(env, new URL(req.url).host);
  return json({ dias, duracion: h.duracion });
}

/** ¿Quien llama tiene la sesión del panel abierta? Lo dice Sanity; la sesión no se guarda ni se apunta en ningún sitio. */
async function deLaOficina(req, pedir = fetch) {
  const pase = req.headers.get('authorization') || '';
  if (!/^Bearer [\w.-]{20,}$/.test(pase)) return false;
  const r = await pedir(`https://${SANITY}.api.sanity.io/${API}/users/me`, { headers: { authorization: pase }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return false;
  const u = await r.json();
  return Boolean(u?.id && u.roles?.some((x) => ['administrator', 'editor', 'developer'].includes(x.name)));
}

const fila = (f) => {
  const d = JSON.parse(f.datos);
  return { id: f.id, creado: f.creado, nombre: f.nombre, telefono: f.telefono, email: f.email, mensaje: f.mensaje, idioma: f.idioma, estado: d.estado || 'pedida', fecha: d.fecha || '', hora: d.hora || '', antes: d.antes || '', referencia: d.referencia || '', propiedad: d.propiedad || '' };
};

/** /api/panel/visitas: la lista de la oficina (GET) y sus cambios (POST {id, accion, fecha, hora}). */
export async function panel(req, env) {
  if (!(await deLaOficina(req, env.PEDIR))) return json({ error: 'Tu sesión ha caducado. Sal del panel y vuelve a entrar.' }, 401);
  if (req.method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT * FROM contactos WHERE formulario='visita' AND spam=0 ORDER BY ${D('fecha')} DESC, ${D('hora')} DESC LIMIT 300`).all();
    return json({ visitas: results.map(fila) });
  }
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405, headers: { allow: 'GET, POST' } });
  const p = await req.json().catch(() => null);
  if (!/^[\w-]{16,64}$/.test(p?.id || '')) return json({ error: 'No encuentro esa visita.' }, 400);
  const v = await env.DB.prepare("SELECT * FROM contactos WHERE id=? AND formulario='visita'").bind(p.id).first();
  if (!v) return json({ error: 'Esa visita ya no existe.' }, 404);
  const d = JSON.parse(v.datos);

  if (p.accion === 'anular' || p.accion === 'reabrir') {
    await env.DB.prepare("UPDATE contactos SET datos=json_set(datos,'$.estado',?) WHERE id=?").bind(p.accion === 'anular' ? 'anulada' : 'pedida', p.id).run();
  } else if (p.accion === 'confirmar' || p.accion === 'cambiar') {
    const cambia = p.accion === 'cambiar', fecha = cambia ? p.fecha : d.fecha, hora = cambia ? p.hora : d.hora;
    if (!fechaOk(fecha) || !horaOk(hora)) return json({ error: 'Elige el día y la hora.' }, 400);
    if (`${fecha}T${hora}` < enMadrid(Date.now())) return json({ error: 'Ese día y hora ya han pasado. Elige otros.' }, 400);
    const { duracion } = await leerHorario(env.PEDIR);
    const antes = cambia ? [d.fecha, d.hora].filter(Boolean).join(' ') : d.antes || '';
    const r = await env.DB.prepare(`UPDATE contactos SET datos=json_set(datos,'$.estado',?,'$.fecha',?,'$.hora',?,'$.antes',?) WHERE id=? AND ${LIBRE}`)
      .bind(cambia ? 'cambiada' : 'confirmada', fecha, hora, antes, p.id, ...paramsLibre(fecha, hora, duracion, p.id)).run();
    if (!r.meta.changes) return json({ error: 'Ya tienes otra visita confirmada a esa hora. Elige otro hueco.' }, 409);
  } else return json({ error: 'No entiendo esa orden.' }, 400);
  return json({ visita: fila(await env.DB.prepare('SELECT * FROM contactos WHERE id=?').bind(p.id).first()) });
}
