// node --test : avisos, respaldo, reintentos, fallo al guardar y escapado del email.
import test from 'node:test';
import assert from 'node:assert/strict';
import w, { Repaso, componer, linea, repasar, waCliente } from './worker.js';

const entorno = ({ falla = () => false, bdRota = false, pendientes = [] } = {}) => {
  const sql = [], correos = [];
  const env = {
    REPASO: { idFromName: (n) => n, get: () => ({ fetch: async (u) => { if (u.endsWith('/freno')) return new Response(null, { status: env.frenado ? 429 : 204 }); env.despierto = true; } }) },
    OFICINA: 'oficina@example.com', RESPALDO: 'respaldo@example.com', REMITENTE: 'web@example.com',
    CORREO: { send: async (m) => { if (falla(m.to)) throw Object.assign(new Error('no'), { code: 'E_X' }); correos.push(m); } },
    DB: { prepare: (q) => ({ bind: (...v) => ({ run: async () => { if (bdRota) throw new Error('bd'); sql.push([q, v]); return { meta: { changes: 1 } }; }, all: async () => ({ results: pendientes }) }) }) },
  };
  return { env, sql, correos };
};
const enviar = async (env, campos) => {
  const espera = [];
  const r = await w.fetch(new Request('https://web.example/api/contacto', { method: 'POST', headers: { accept: 'application/json', origin: 'https://web.example' }, body: new URLSearchParams({ formulario: 'contacto', acepto: 'on', nombre: 'Ana', telefono: '600111222', ...campos }) }), env, { waitUntil: (p) => espera.push(p) });
  await Promise.all(espera);
  return r;
};
test('avisa solo a la oficina cuando va bien', async () => {
  const { env, correos } = entorno(); assert.equal((await enviar(env, { email: 'a@b.es' })).status, 200);
  assert.deepEqual(correos.map((m) => [m.to, m.replyTo]), [['oficina@example.com', 'a@b.es']]);
});
test('alquiler anual: guarda a quien quiere aviso, exige su permiso y lo dice en el asunto', async () => {
  const { env, correos, sql } = entorno(); assert.equal((await enviar(env, { formulario: 'alquiler', email: 'a@b.es' })).status, 200);
  assert.equal(sql[0][1][1], 'alquiler'); assert.equal(correos[0].subject, 'Quiere aviso de alquiler anual: Ana');
  const n = entorno(); assert.equal((await enviar(n.env, { formulario: 'alquiler', email: 'a@b.es', acepto: '' })).status, 400); assert.equal(n.sql.length, 0);
});
test('si falla la oficina, va al respaldo', async () => {
  const { env, correos, sql } = entorno({ falla: (t) => t.startsWith('oficina') }); await enviar(env, {});
  assert.deepEqual(correos.map((m) => m.to), ['respaldo@example.com']); assert.equal(sql.at(-1)[1][0], 'respaldo');
});
test('si fallan los dos, el contacto queda guardado y pendiente', async () => {
  const { env, sql } = entorno({ falla: () => true }); assert.equal((await enviar(env, {})).status, 200);
  assert.match(sql[0][0], /^INSERT/); assert.doesNotMatch(sql.at(-1)[0], /avisado=/);
});
test('si no se puede guardar, lo dice y no avisa', async () => {
  const { env, correos } = entorno({ bdRota: true }); assert.equal((await enviar(env, {})).status, 500); assert.equal(correos.length, 0);
});
test('la trampa para robots guarda pero no avisa', async () => {
  const { env, correos, sql } = entorno(); await enviar(env, { web: 'x' }); assert.equal(correos.length, 0); assert.equal(sql[0][1].at(-1), 1);
});
test('el repaso reintenta lo pendiente y borra lo de más de 12 meses', async () => {
  const { env, correos, sql } = entorno({ pendientes: [{ id: '1', formulario: 'visita', idioma: 'de', nombre: 'Eva', telefono: '', email: 'e@e.de', mensaje: '', datos: '{"referencia":"P000337"}', sitio: 'www.inmobiliariazenit.com' }] });
  assert.equal(await repasar(env), 0); assert.equal(correos[0].subject, 'Pide una visita: Eva · P000337'); assert.match(sql.at(-1)[0], /^DELETE/); assert.equal(sql.at(-1)[1][0], '-12 months');
});
test('el despertador: 10 min tras un contacto, 30 si queda algo pendiente, 24 h si no', async () => {
  let alarma = null; const min = () => Math.round((alarma - Date.now()) / 60e3);
  const reloj = { storage: { getAlarm: async () => alarma, setAlarm: async (t) => { alarma = t; } } };
  const p = { id: '1', formulario: 'contacto', idioma: 'es', nombre: 'A', telefono: '600111222', email: '', mensaje: '', datos: '{}', sitio: 'x' };
  const mal = entorno({ falla: () => true, pendientes: [p] }), bien = entorno({ pendientes: [p] });
  await enviar(bien.env, {}); assert.ok(bien.env.despierto);
  const r = new Repaso(reloj, mal.env); await r.fetch('https://v/despertar'); assert.equal(min(), 10); const antes = alarma; await r.fetch('https://v/despertar'); assert.equal(alarma, antes);
  await r.alarm(); assert.equal(min(), 30);
  await new Repaso(reloj, bien.env).alarm(); assert.equal(min(), 1440);
});
test('el freno: 5 por minuto y conexión, y se libera al minuto', async () => {
  const r = new Repaso({ storage: {} }, {}), t = 1e12;
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => r.frenar('a', t + i)), [false, false, false, false, false, true]);
  assert.equal(r.frenar('b', t + 7), false); assert.equal(r.frenar('a', t + 60e3 + 10), false); assert.equal(r.envios.size, 1);
  const { env, sql } = entorno(); env.frenado = true; assert.equal((await enviar(env, {})).status, 429); assert.equal(sql.length, 0);
});
test('el email escapa HTML y el asunto no admite saltos de línea', () => {
  const m = componer({ formulario: 'contacto', idioma: 'es', nombre: linea('A\r\nBcc: x@x.x<script>', 80), telefono: '', email: '', mensaje: '<img src=x>', datos: {}, sitio: 'x.pages.dev' });
  assert.doesNotMatch(m.html, /<script>|<img/); assert.doesNotMatch(m.asunto, /[\r\n]/); assert.match(m.asunto, /^\[PRUEBAS\]/);
});
test('WhatsApp del cliente', () => { assert.equal(waCliente('600 11 22 33'), 'https://wa.me/34600112233'); assert.equal(waCliente('+49 170 123'), 'https://wa.me/49170123'); assert.equal(waCliente('0049170123'), 'https://wa.me/49170123'); });
