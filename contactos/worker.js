// Receptor de los formularios de la web de Inmobiliaria Zenit (24/12/2026).
// La web (Cloudflare Pages) le pasa cada envío por un enlace interno: no tiene dirección pública.
// 1) comprueba los datos y frena robots, 2) guarda el contacto, 3) avisa por email a la oficina.
// Si el aviso a la oficina falla, va a la dirección de respaldo; si también falla, se reintenta cada media hora (clase Repaso).
// Vale con JavaScript (responde JSON) y sin él (lleva a la página de gracias).

import { LIBRE, esPrueba, libres, panel, paramsLibre, publicarHuecos } from './visitas.js';

const IDIOMAS = { es: 'español', en: 'inglés', fr: 'francés', de: 'alemán', nl: 'neerlandés' };
const FORMULARIOS = { contacto: 'Contacto', vender: 'Quiere vender o alquilar', visita: 'Pide una visita', alquiler: 'Quiere aviso de alquiler anual' };
const DATOS = ['referencia', 'propiedad', 'fecha', 'hora', 'localidad', 'tipo', 'operacion'];
const MAX_ENVIO = 20000;
const MESES = 12;
const MAX_INTENTOS = 100; // unas 48 horas de reintentos

const ERRORES = {
  datos: { es: 'Revisa el nombre y deja un teléfono o un correo correctos.', en: 'Please check your name and leave a valid phone number or email.', fr: 'Vérifiez votre nom et indiquez un téléphone ou un e-mail valide.', de: 'Bitte prüfen Sie Ihren Namen und geben Sie eine gültige Telefonnummer oder E-Mail-Adresse an.', nl: 'Controleer uw naam en vul een geldig telefoonnummer of e-mailadres in.' },
  acepto: { es: 'Falta aceptar el aviso legal y la política de privacidad.', en: 'Please accept the legal notice and privacy policy.', fr: 'Veuillez accepter les mentions légales et la politique de confidentialité.', de: 'Bitte akzeptieren Sie das Impressum und die Datenschutzerklärung.', nl: 'Ga akkoord met de juridische informatie en het privacybeleid.' },
  muchos: { es: 'Demasiados envíos seguidos. Espera un minuto o llámanos.', en: 'Too many messages in a row. Wait a minute or call us.', fr: 'Trop d’envois à la suite. Patientez une minute ou appelez-nous.', de: 'Zu viele Nachrichten hintereinander. Warten Sie eine Minute oder rufen Sie uns an.', nl: 'Te veel berichten achter elkaar. Wacht een minuut of bel ons.' },
  // Las visitas piden las tres cosas (Rafa, 27/12/2026). En los demás idiomas lo exige el propio formulario.
  visita: { es: 'Para pedir la visita necesitamos tu nombre, tu teléfono y tu correo electrónico.' },
  // Solo en español: el calendario de visitas aún no está traducido.
  ocupado: { es: 'Ese hueco se acaba de ocupar. Elige otro, por favor.' },
  fallo: { es: 'No hemos podido guardar tu mensaje. Escríbenos por WhatsApp o llámanos al 644 340 223.', en: 'We could not save your message. Please use WhatsApp or call us on +34 644 340 223.', fr: 'Nous n’avons pas pu enregistrer votre message. Écrivez-nous sur WhatsApp ou appelez le +34 644 340 223.', de: 'Ihre Nachricht konnte nicht gespeichert werden. Schreiben Sie uns per WhatsApp oder rufen Sie +34 644 340 223 an.', nl: 'We konden uw bericht niet opslaan. Stuur een WhatsApp-bericht of bel +34 644 340 223.' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Una línea, sin caracteres de control y con tope de longitud. */
export const linea = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);
/** Varias líneas (el mensaje). */
export const texto = (v, max) => (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const telOk = (t) => { const n = t.replace(/\D/g, '').length; return n >= 8 && n <= 15; };
const mailOk = (m) => /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(m);
export const waCliente = (tel) => { let t = tel.replace(/[^\d+]/g, ''); if (t.startsWith('00')) t = '+' + t.slice(2); return !t ? '' : 'https://wa.me/' + (t.startsWith('+') ? t.slice(1) : t.length === 9 ? '34' + t : t); };
const fechaES = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) ? f.split('-').reverse().join('/') : f;

function responder(req, idioma, estado, clave) {
  const ok = estado === 200;
  if ((req.headers.get('accept') || '').includes('application/json'))
    return Response.json(ok ? { ok: true } : { ok: false, error: (ERRORES[clave][idioma] || ERRORES[clave].es) }, { status: estado, headers: { 'cache-control': 'no-store' } });
  if (ok) return new Response(null, { status: 303, headers: { location: `/${idioma}/gracias/`, 'cache-control': 'no-store' } });
  const volver = { es: 'Volver', en: 'Go back', fr: 'Retour', de: 'Zurück', nl: 'Terug' }[idioma];
  return new Response(`<!doctype html><html lang="${idioma}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Inmobiliaria Zenit</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.2rem;color:#1F1A15"><p>${esc((ERRORES[clave][idioma] || ERRORES[clave].es))}</p><p><a href="/${idioma}/contacto/" style="color:#C23700">${volver}</a></p></body></html>`,
    { status: estado, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

async function recibir(req, env, ctx) {
  const sitio = new URL(req.url).host;
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405, headers: { allow: 'POST' } });
  // Solo desde la propia web
  const origen = req.headers.get('origin');
  if (req.headers.get('sec-fetch-site') === 'cross-site' || (origen && origen !== 'null' && new URL(origen).host !== sitio)) return new Response('No permitido', { status: 403 });
  if (Number(req.headers.get('content-length') || 0) > MAX_ENVIO) return responder(req, 'es', 413, 'datos');

  let d;
  try { d = await req.formData(); } catch { return responder(req, 'es', 400, 'datos'); }
  const idioma = Object.hasOwn(IDIOMAS, d.get('idioma')) ? d.get('idioma') : 'es';
  const formulario = d.get('formulario');
  if (!Object.hasOwn(FORMULARIOS, formulario)) return responder(req, idioma, 400, 'datos');

  // Si el freno falla, se deja pasar: es peor perder a un cliente que recibir un envío de más.
  const freno = await vigilante(env).fetch('https://vigilante/freno', { headers: { ip: req.headers.get('cf-connecting-ip') || 'sin-ip' } }).catch(() => null);
  if (freno?.status === 429) return responder(req, idioma, 429, 'muchos');

  const c = {
    id: /^[\w-]{16,64}$/.test(d.get('envio') || '') ? d.get('envio') : crypto.randomUUID(),
    nombre: linea(d.get('nombre'), 80), telefono: linea(d.get('telefono'), 30), email: linea(d.get('email'), 120).toLowerCase(),
    mensaje: texto(d.get('mensaje'), 4000), formulario, idioma, sitio,
    datos: Object.fromEntries(DATOS.map((k) => [k, linea(d.get(k), 160)]).filter(([, v]) => v)),
    spam: linea(d.get('web'), 200) ? 1 : 0,
  };
  // Pedida por WhatsApp (Rafa, 28/12/2026): sin nombre ni teléfono, que ya están en el chat. Solo desde el calendario y sin correo a la oficina.
  const porWa = formulario === 'visita' && d.get('via') === 'whatsapp' && d.get('calendario') === '1';
  if (porWa) {
    if (!/^[A-Z]\d{6}$/.test(c.datos.referencia || '') || !/^\d{4}-\d\d-\d\d$/.test(c.datos.fecha || '') || !/^\d\d:\d\d$/.test(c.datos.hora || '')) return responder(req, idioma, 400, 'datos');
    Object.assign(c, { nombre: 'Cliente de WhatsApp', telefono: '', email: '', mensaje: '' });
  } else if (!c.nombre || (c.telefono && !telOk(c.telefono)) || (c.email && !mailOk(c.email)) || (!c.telefono && !c.email)) return responder(req, idioma, 400, 'datos');
  if (!porWa && formulario === 'visita' && idioma === 'es' && !(c.telefono && c.email)) return responder(req, idioma, 400, 'visita');
  if (formulario !== 'visita' && !d.get('acepto')) return responder(req, idioma, 400, 'acepto');

  // Pedida desde el calendario: el hueco tiene que ser uno de los que se ofrecen. Sin calendario (otros idiomas o sin
  // JavaScript) es una petición libre, como hasta ahora: la oficina decide.
  if (formulario === 'visita') c.datos.estado = 'pedida';
  let cond = '1', extra = [];
  if (formulario === 'visita' && d.get('calendario') === '1') {
    const { h, dias } = await libres(env, sitio).catch((e) => { console.error('huecos', e?.message); return {}; });
    if (dias && !dias.some((x) => x.fecha === c.datos.fecha && x.horas.includes(c.datos.hora))) {
      // Si es el mismo envío repetido, ya está guardado: se da por bueno.
      const ya = await env.DB.prepare('SELECT 1 AS si FROM contactos WHERE id=?').bind(c.id).first();
      return ya ? responder(req, idioma, 200) : responder(req, idioma, 409, 'ocupado');
    }
    if (dias) { cond = LIBRE; extra = paramsLibre(c.datos.fecha, c.datos.hora, h.duracion, c.id); }
  }

  try {
    // Mismo «envio» dos veces (doble pulsación o reintento): se queda el primero y no se avisa otra vez.
    const r = await env.DB.prepare('INSERT INTO contactos (id,formulario,idioma,nombre,telefono,email,mensaje,datos,sitio,spam) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ' + cond + ' ON CONFLICT(id) DO NOTHING')
      .bind(c.id, formulario, idioma, c.nombre, c.telefono, c.email, c.mensaje, JSON.stringify(c.datos), sitio, c.spam, ...extra).run();
    // Confirmada para otra persona en este mismo instante
    if (!r.meta.changes && extra.length && !(await env.DB.prepare('SELECT 1 AS si FROM contactos WHERE id=?').bind(c.id).first())) return responder(req, idioma, 409, 'ocupado');
    if (r.meta.changes) ctx.waitUntil(Promise.allSettled([despertar(env), c.spam ? null : porWa ? env.DB.prepare("UPDATE contactos SET avisado=datetime('now'), avisado_a='whatsapp' WHERE id=?").bind(c.id).run() : avisar(env, c)]));
  } catch (e) {
    console.error('guardar', e?.message);
    return responder(req, idioma, 500, 'fallo');
  }
  return responder(req, idioma, 200);
}

export function componer(c) {
  const d = c.datos, pruebas = esPrueba(c.sitio);
  const filas = [
    ['Nombre', c.nombre], ['Teléfono', c.telefono], ['Correo', c.email],
    ['Propiedad', [d.referencia, d.propiedad].filter(Boolean).join(' · ')],
    ['Día y hora', [fechaES(d.fecha || ''), d.hora].filter(Boolean).join(' a las ')],
    ['Operación', d.operacion], ['Tipo', d.tipo], ['Localidad', d.localidad],
    ['Idioma', c.idioma === 'es' ? '' : `Escribe desde la web en ${IDIOMAS[c.idioma]}`],
  ].filter(([, v]) => v);
  const wa = waCliente(c.telefono), titulo = FORMULARIOS[c.formulario];
  const asunto = `${pruebas ? '[PRUEBAS] ' : ''}${titulo}: ${c.nombre}${d.referencia ? ` · ${d.referencia}` : ''}`;
  const boton = (href, t, fondo) => `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;background:${fondo};color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:8px">${t}</a>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1F1A15;max-width:600px"><h2 style="margin:0 0 12px;border-left:4px solid #FF4800;padding-left:12px">${esc(titulo)}</h2>`
    + `<table style="border-collapse:collapse">${filas.map(([a, b]) => `<tr><td style="padding:4px 14px 4px 0;color:#5B5248;vertical-align:top">${a}</td><td style="padding:4px 0"><b>${esc(b)}</b></td></tr>`).join('')}</table>`
    + (c.mensaje ? `<p style="white-space:pre-line;background:#F5EEE4;padding:14px;border-radius:8px">${esc(c.mensaje)}</p>` : '')
    + `<p style="margin:18px 0 0">${c.telefono ? boton('tel:' + c.telefono.replace(/[^\d+]/g, ''), 'Llamar', '#1F1A15') : ''}${wa ? boton(wa, 'WhatsApp', '#117F3C') : ''}</p>`
    + (c.formulario === 'visita' ? '<p>Llama al cliente para cerrarla y márcala como confirmada en el panel, en «Visitas»: ese hueco dejará de ofrecerse en la web.</p>' : '')
    + `<p style="font-size:13px;color:#5B5248">Enviado desde la web de Inmobiliaria Zenit. ${c.email ? 'Si respondes a este correo, le llega al cliente.' : 'No ha dejado correo: contéstale por teléfono o WhatsApp.'}</p></div>`;
  const text = [titulo, '', ...filas.map(([a, b]) => `${a}: ${b}`), c.mensaje ? `\n${c.mensaje}` : '', wa ? `\nWhatsApp: ${wa}` : ''].join('\n');
  return { asunto, html, text };
}

async function avisar(env, c) {
  const m = componer(c);
  const envio = { from: { email: env.REMITENTE, name: 'Web Inmobiliaria Zenit' }, replyTo: c.email || env.OFICINA, subject: m.asunto, html: m.html, text: m.text };
  let a = null;
  for (const [quien, para] of [['oficina', env.OFICINA], ['respaldo', env.RESPALDO]]) {
    if (!para) continue;
    try { await env.CORREO.send({ ...envio, to: para }); a = quien; break; } catch (e) { console.warn('aviso', quien, e?.code || '', e?.message); }
  }
  if (a) await env.DB.prepare("UPDATE contactos SET avisado=datetime('now'), avisado_a=?, intentos=intentos+1 WHERE id=?").bind(a, c.id).run();
  else await env.DB.prepare('UPDATE contactos SET intentos=intentos+1 WHERE id=?').bind(c.id).run();
  return a;
}

/** Reintenta los avisos que no salieron y borra lo que tiene más de 12 meses. Devuelve cuántos siguen pendientes. */
export async function repasar(env) {
  // 5 minutos de margen para no pisar un aviso que aún está saliendo
  const { results } = await env.DB.prepare("SELECT * FROM contactos WHERE avisado IS NULL AND spam=0 AND intentos<? AND creado < datetime('now','-5 minutes') ORDER BY creado LIMIT 20").bind(MAX_INTENTOS).all();
  let pendientes = 0;
  for (const f of results) if (!(await avisar(env, { ...f, datos: JSON.parse(f.datos) }))) pendientes++;
  await env.DB.prepare("DELETE FROM contactos WHERE creado < datetime('now', ?)").bind(`-${MESES} months`).run();
  return pendientes;
}

const MIN = 60e3, POR_MINUTO = 5;
/** Dos trabajos: frenar robots y despertar el repaso.
 *  Freno: 5 envíos por minuto y conexión. La cuenta vive en memoria: la IP no se guarda en ningún sitio.
 *  (El freno propio de Cloudflare dejó pasar 19 seguidos en la prueba del 24/12/2026.)
 *  Despertador del repaso (la cuenta gratuita ya usa sus 5 «cron»): 10 minutos después de cada contacto; luego cada
 *  media hora si queda algún aviso sin salir y, si no, una vez al día. */
export class Repaso {
  constructor(estado, env) { this.reloj = estado.storage; this.env = env; this.envios = new Map(); }
  async fetch(url, opciones) {
    const req = new Request(url, opciones);
    if (new URL(req.url).pathname === '/freno') return new Response(null, { status: this.frenar(req.headers.get('ip')) ? 429 : 204 });
    const ya = await this.reloj.getAlarm(), nueva = Date.now() + 10 * MIN;
    if (!ya || ya > nueva) await this.reloj.setAlarm(nueva);
    return new Response(null, { status: 204 });
  }
  frenar(ip, ahora = Date.now()) {
    for (const [k, v] of this.envios) if (v.at(-1) <= ahora - MIN) this.envios.delete(k);
    const recientes = (this.envios.get(ip) || []).filter((t) => t > ahora - MIN);
    if (recientes.length >= POR_MINUTO) return true;
    this.envios.set(ip, [...recientes, ahora]);
    return false;
  }
  async alarm() {
    await this.reloj.setAlarm(Date.now() + 30 * MIN); // por si el repaso falla a medias
    const pendientes = await repasar(this.env);
    if (!pendientes) await this.reloj.setAlarm(Date.now() + 24 * 60 * MIN);
  }
}
const vigilante = (env) => env.REPASO.get(env.REPASO.idFromName('unico'));
const despertar = (env) => vigilante(env).fetch('https://vigilante/despertar');

export default {
  async fetch(req, env, ctx) {
    const ruta = new URL(req.url).pathname;
    if (ruta === '/api/visitas' || ruta === '/api/panel/visitas') {
      try { return await (ruta === '/api/visitas' ? publicarHuecos : panel)(req, env); } catch (e) { console.error(ruta, e?.message); return Response.json({ error: 'No se ha podido conectar. Vuelve a intentarlo.' }, { status: 503, headers: { 'cache-control': 'no-store' } }); }
    }
    try { return await recibir(req, env, ctx); } catch (e) { console.error('recibir', e?.stack); return responder(req, 'es', 500, 'fallo'); }
  },
};
