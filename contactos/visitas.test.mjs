// node --test : huecos que se ofrecen, dos personas a la vez, y lo que puede hacer la oficina. La base es SQLite de verdad, en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import w from './worker.js';
import { EJEMPLO, enMadrid, horario, huecos } from './visitas.js';

const LUNES = Date.parse('2026-12-28T08:00:00Z'); // lunes 28, 9:00 en Sanxenxo
const SITIO = 'https://zenit.pages.dev', PASE = 'Bearer sesion-de-prueba-de-la-oficina';
const horas = (dias, f) => dias.find((d) => d.fecha === f)?.horas;

function entorno({ visitas = null, rol = 'editor', caido = false } = {}) {
  const bd = new DatabaseSync(':memory:'), correos = [];
  bd.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const prep = (q) => ({ bind: (...v) => ({
    run: async () => ({ meta: { changes: Number(bd.prepare(q).run(...v).changes) } }), all: async () => ({ results: bd.prepare(q).all(...v) }), first: async () => bd.prepare(q).get(...v) ?? null,
  }), all: async () => ({ results: bd.prepare(q).all() }) });
  return { bd, correos, env: {
    REPASO: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response(null, { status: 204 }) }) },
    OFICINA: 'oficina@example.com', REMITENTE: 'web@example.com', CORREO: { send: async (m) => { correos.push(m); } }, DB: { prepare: prep },
    PEDIR: async (u, o) => { if (caido) throw new Error('caído'); return String(u).includes('/users/me') ? (o.headers.authorization === PASE ? Response.json({ id: 'x', roles: rol ? [{ name: rol }] : [] }) : Response.json({}, { status: 401 })) : Response.json({ result: visitas }); },
  } };
}
const pedirHuecos = async (env, sitio = SITIO) => (await w.fetch(new Request(sitio + '/api/visitas'), env, {})).json();
async function enviar(env, campos = {}) {
  const espera = [];
  const r = await w.fetch(new Request(SITIO + '/api/contacto', { method: 'POST', headers: { accept: 'application/json', origin: SITIO }, body: new URLSearchParams({ formulario: 'visita', calendario: '1', nombre: 'Persona Inventada', telefono: '600000000', email: 'persona@example.com', referencia: 'P000001', ...campos }) }), env, { waitUntil: (p) => espera.push(p) });
  await Promise.all(espera); return r;
}
const oficina = (env, cuerpo, pase = PASE) => w.fetch(new Request('https://panel.example/api/panel/visitas', { method: cuerpo ? 'POST' : 'GET', headers: { authorization: pase }, body: cuerpo && JSON.stringify(cuerpo) }), env, {});

test('ejemplo: de lunes a viernes, con un día de antelación y sin fines de semana', () => {
  const d = huecos(EJEMPLO, [], LUNES);
  assert.equal(horas(d, '2026-12-28'), undefined); assert.deepEqual(horas(d, '2026-12-29'), ['10:00', '11:00', '12:00', '17:00', '18:00']);
  assert.equal(horas(d, '2027-01-02'), undefined); assert.equal(horas(d, '2027-01-03'), undefined); assert.equal(d.at(-1).fecha, '2027-01-18');
});
test('la antelación se cuenta con la hora de Sanxenxo, también en verano', () => {
  assert.equal(enMadrid(LUNES), '2026-12-28T09:00'); assert.equal(enMadrid(Date.parse('2027-07-01T23:30:00Z')), '2027-07-02T01:30');
  assert.deepEqual(horas(huecos({ ...EJEMPLO, antelacion: 2 }, [], LUNES), '2026-12-28'), ['11:00', '12:00', '17:00', '18:00']);
});
test('días cerrados y huecos que pisan una visita confirmada', () => {
  const d = huecos({ ...EJEMPLO, cerrados: ['2026-12-30'] }, [{ fecha: '2026-12-29', hora: '10:30' }], LUNES);
  assert.equal(horas(d, '2026-12-30'), undefined); assert.deepEqual(horas(d, '2026-12-29'), ['12:00', '17:00', '18:00']);
});
test('un horario mal guardado no rompe la web', () => {
  assert.equal(horario(null), EJEMPLO); assert.equal(horario({ dias: 3 }), EJEMPLO);
  const h = horario({ semana: [{ dia: 9, horas: ['10:00'] }, { dia: 2, horas: ['25:00', '12:00', '09:30', '12:00', 7] }], duracion: 1e9, cerrados: ['2026-02-31', 'x'] });
  assert.deepEqual(h.semana, [{ dia: 2, horas: ['09:30', '12:00'] }]); assert.equal(h.duracion, 240); assert.deepEqual(h.cerrados, []); assert.equal(h.ejemplo, false);
});
test('la web oficial no ofrece el horario de ejemplo; la de pruebas sí', async () => {
  const { env } = entorno(); assert.ok((await pedirHuecos(env)).dias.length); assert.deepEqual((await pedirHuecos(env, 'https://www.inmobiliariazenit.com')).dias, []);
  const { env: e2 } = entorno({ visitas: { ...EJEMPLO, ejemplo: false } }); assert.ok((await pedirHuecos(e2, 'https://www.inmobiliariazenit.com')).dias.length);
});
test('de la petición a la confirmación: el hueco deja de ofrecerse y solo se avisa a la oficina', async () => {
  const { env, correos } = entorno(); const { dias: [{ fecha, horas: [hora] }] } = await pedirHuecos(env);
  assert.equal((await enviar(env, { fecha, hora })).status, 200);
  assert.deepEqual(correos.map((m) => m.to), ['oficina@example.com']); assert.match(correos[0].subject, /Pide una visita/);
  assert.ok(horas((await pedirHuecos(env)).dias, fecha).includes(hora), 'pedida no ocupa');
  const { visitas: [v] } = await (await oficina(env)).json(); assert.equal(v.estado, 'pedida'); assert.equal(v.fecha, fecha);
  assert.equal((await (await oficina(env, { id: v.id, accion: 'confirmar' })).json()).visita.estado, 'confirmada');
  assert.ok(!horas((await pedirHuecos(env)).dias, fecha).includes(hora), 'confirmada sí');
  assert.equal((await enviar(env, { fecha, hora })).status, 409);
  assert.equal((await (await oficina(env, { id: v.id, accion: 'anular' })).json()).visita.estado, 'anulada');
  assert.ok(horas((await pedirHuecos(env)).dias, fecha).includes(hora), 'al anular vuelve'); assert.equal(correos.length, 1);
});
test('dos personas piden el mismo hueco a la vez: solo se puede confirmar a una', async () => {
  const { env } = entorno(); const { dias: [{ fecha, horas: [hora, , otra] }] } = await pedirHuecos(env);
  await Promise.all([enviar(env, { fecha, hora, nombre: 'Uno' }), enviar(env, { fecha, hora, nombre: 'Dos' })]);
  const { visitas } = await (await oficina(env)).json(); assert.equal(visitas.length, 2);
  const r = await Promise.all(visitas.map((v) => oficina(env, { id: v.id, accion: 'confirmar' })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
  const queda = visitas[r.findIndex((x) => x.status === 409)];
  const c = (await (await oficina(env, { id: queda.id, accion: 'cambiar', fecha, hora: otra })).json()).visita;
  assert.deepEqual([c.estado, c.hora, c.antes], ['cambiada', otra, `${fecha} ${hora}`]);
  assert.ok(!horas((await pedirHuecos(env)).dias, fecha)?.includes(otra));
});
test('no se acepta un hueco que no se ofrece, y repetir el mismo envío no duplica', async () => {
  const { env, bd } = entorno(); const { dias: [{ fecha, horas: [hora] }] } = await pedirHuecos(env);
  for (const mal of [{ fecha, hora: '03:00' }, { fecha: '2020-01-01', hora }, { fecha: '', hora: '' }]) assert.equal((await enviar(env, mal)).status, 409);
  const envio = 'envio-de-prueba-0001';
  assert.equal((await enviar(env, { fecha, hora, envio })).status, 200); assert.equal((await enviar(env, { fecha, hora, envio })).status, 200);
  await oficina(env, { id: envio, accion: 'confirmar' }); assert.equal((await enviar(env, { fecha, hora, envio })).status, 200);
  assert.equal(bd.prepare('SELECT count(*) n FROM contactos').get().n, 1);
});
test('sin calendario (otros idiomas) se sigue pudiendo pedir, aunque no se pueda leer el horario', async () => {
  const { env, bd } = entorno({ caido: true }); assert.equal((await enviar(env, { calendario: '', idioma: 'de', fecha: '2027-01-02', hora: '13:00' })).status, 200);
  assert.equal((await enviar(env, { fecha: '2027-01-05', hora: '10:00' })).status, 200, 'mejor una petición de más que perder a un cliente');
  assert.equal(bd.prepare('SELECT count(*) n FROM contactos').get().n, 2); assert.equal((await w.fetch(new Request(SITIO + '/api/visitas'), env, {})).status, 503);
});
test('una visita pide nombre, teléfono y correo, y la oficina ve los tres', async () => {
  const { env, bd } = entorno(); const { dias: [{ fecha, horas: [hora] }] } = await pedirHuecos(env);
  for (const falta of ['nombre', 'telefono', 'email']) assert.equal((await enviar(env, { fecha, hora, [falta]: '' })).status, 400, falta);
  assert.equal((await enviar(env, { fecha, hora, email: 'sin-arroba' })).status, 400); assert.equal(bd.prepare('SELECT count(*) n FROM contactos').get().n, 0);
  await enviar(env, { fecha, hora }); const { visitas: [v] } = await (await oficina(env)).json(); assert.deepEqual([v.nombre, v.telefono, v.email], ['Persona Inventada', '600000000', 'persona@example.com']);
});
test('la lista con nombres y teléfonos solo la ve la oficina', async () => {
  const { env } = entorno(); await enviar(env, { calendario: '', fecha: '2027-01-02', hora: '13:00' });
  for (const pase of ['', 'Bearer x', 'Bearer otra-sesion-cualquiera-que-no-vale']) { const r = await oficina(env, null, pase); assert.equal(r.status, 401); assert.doesNotMatch(await r.text(), /Persona|600000000/); }
  for (const rol of [null, 'viewer']) assert.equal((await oficina(entorno({ rol }).env)).status, 401);
  assert.doesNotMatch(JSON.stringify(await pedirHuecos(env)), /Persona|600000000/);
});
test('la oficina no puede confirmar a una hora pasada ni tocar otros mensajes', async () => {
  const { env, bd } = entorno(); await enviar(env, { calendario: '', fecha: '2020-01-02', hora: '13:00', envio: 'envio-de-prueba-0002' });
  assert.equal((await oficina(env, { id: 'envio-de-prueba-0002', accion: 'confirmar' })).status, 400);
  assert.equal((await oficina(env, { id: 'envio-de-prueba-0002', accion: 'cambiar', fecha: '2027-13-40', hora: '10:00' })).status, 400);
  await enviar(env, { formulario: 'contacto', acepto: 'on', envio: 'envio-de-prueba-0003' });
  assert.equal((await oficina(env, { id: 'envio-de-prueba-0003', accion: 'anular' })).status, 404); assert.equal(JSON.parse(bd.prepare("SELECT datos FROM contactos WHERE id='envio-de-prueba-0003'").get().datos).estado, undefined);
});
test('pedida por WhatsApp: sin datos personales, sin correo, se ve en el panel y al confirmarla se ocupa la hora', async () => {
  const { env, bd, correos } = entorno(); const { dias: [{ fecha, horas: [hora] }] } = await pedirHuecos(env); const wa = { via: 'whatsapp', referencia: 'P000337', fecha, hora };
  assert.equal((await enviar(env, { ...wa, nombre: 'Persona Inventada' })).status, 200); assert.equal(correos.length, 0);
  const f = bd.prepare('SELECT * FROM contactos').get(); assert.deepEqual([f.nombre, f.telefono, f.email, f.avisado_a, Boolean(f.avisado)], ['Cliente de WhatsApp', '', '', 'whatsapp', true]);
  assert.equal((await enviar(env, { ...wa, referencia: '<b>' })).status, 400); assert.equal((await enviar(env, { ...wa, hora: '03:00' })).status, 409);
  assert.equal((await enviar(env, { ...wa, calendario: '', nombre: '', telefono: '', email: '' })).status, 400, 'solo desde el calendario');
  const { visitas: [v] } = await (await oficina(env)).json(); await oficina(env, { id: v.id, accion: 'confirmar' });
  assert.ok(!horas((await pedirHuecos(env)).dias, fecha)?.includes(hora)); assert.equal((await enviar(env, wa)).status, 409);
});
