// Calendario para pedir visita en la ficha [27/12/2026]. Pide los huecos libres a /api/visitas al abrir el formulario y rellena
// los campos «fecha» y «hora» de siempre. Si no hay conexión con los huecos, se queda el formulario normal. Solo en español por ahora.
type Dia = { fecha: string; horas: string[] };
const utc = (f: string) => new Date(f + 'T00:00:00Z');
const largo = (f: string) => utc(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '');
const mes = (f: string, o: 'long' | 'short') => utc(f).toLocaleDateString('es-ES', { month: o, timeZone: 'UTC' }).replace('.', '');
const mas = (f: string, n: number) => new Date(utc(f).getTime() + n * 864e5).toISOString().slice(0, 10);
const crea = <K extends keyof HTMLElementTagNameMap>(t: K, clase = '', txt = '') => { const e = document.createElement(t); if (clase) e.className = clase; if (txt) e.textContent = txt; return e; };

document.querySelectorAll<HTMLElement>('.cal[data-cal]').forEach((caja) => {
  const f = caja.closest('form')!, abre = caja.closest('details')!;
  const fecha = f.elements.namedItem('fecha') as HTMLInputElement, hora = f.elements.namedItem('hora') as HTMLSelectElement;
  const fila = f.querySelector<HTMLElement>('.brow')!, envia = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const marca = f.querySelector<HTMLInputElement>('input[name=calendario]')!;
  const estado = crea('p', 'cal-est'); estado.setAttribute('role', 'status');
  const rejilla = crea('div', 'cal-dias'), tramos = crea('fieldset', 'cal-horas');
  let dias: Dia[] = [], duracion = 60, turno = 0;
  caja.append(rejilla, tramos, estado); tramos.hidden = true;

  const pon = (d: string, h: string) => {
    fecha.value = d; hora.replaceChildren(new Option(h, h, true, true));
    f.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const hasta = (h: string) => { const m = +h.slice(0, 2) * 60 + +h.slice(3) + duracion; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  const verHoras = (d: Dia) => {
    const leyenda = crea('legend', '', '¿A qué hora el ' + largo(d.fecha) + '?');
    tramos.replaceChildren(leyenda, ...d.horas.map((h) => {
      const l = crea('label'), r = crea('input'); r.type = 'radio'; r.name = 'tramo'; r.value = h;
      r.addEventListener('change', () => { pon(d.fecha, h); estado.textContent = `Has elegido el ${largo(d.fecha)}, de ${h} a ${hasta(h)}.`; });
      l.append(r, crea('span', '', `${h} – ${hasta(h)}`)); return l;
    }));
    tramos.hidden = false;
  };

  const pinta = () => {
    const con = new Map(dias.map((d) => [d.fecha, d])), primero = dias[0].fecha; // se empieza en la semana del primer día libre
    const ultimo = dias[dias.length - 1].fecha, lunes = mas(primero, -((utc(primero).getUTCDay() + 6) % 7));
    const a = mes(primero, 'long'), z = mes(ultimo, 'long');
    const titulo = crea('p', 'cal-mes', (a === z ? a : `${a} – ${z}`) + ' ' + ultimo.slice(0, 4));
    const cab = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => { const s = crea('span', 'cal-sem', x); s.setAttribute('aria-hidden', 'true'); return s; });
    const celdas: HTMLElement[] = [];
    for (let d = lunes, i = 0; d <= ultimo || i % 7; d = mas(d, 1), i++) {
      const libre = con.get(d), n = String(+d.slice(8));
      if (!libre) { const s = crea('span', 'cal-no', n); s.setAttribute('aria-hidden', 'true'); celdas.push(s); continue; }
      const b = crea('button', 'cal-si'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.append(crea('b', '', n), crea('small', '', mes(d, 'short')));
      b.setAttribute('aria-label', `${largo(d)}, ${libre.horas.length === 1 ? '1 hora libre' : libre.horas.length + ' horas libres'}`);
      b.addEventListener('click', () => {
        rejilla.querySelectorAll('[aria-pressed=true]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true'); pon('', ''); estado.textContent = ''; verHoras(libre);
        tramos.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
      celdas.push(b);
    }
    rejilla.replaceChildren(titulo, ...cab, ...celdas);
  };

  const carga = async (aviso = '') => {
    const mio = ++turno;
    try {
      if (!dias.length) estado.textContent = 'Buscando días libres…';
      const r = await fetch('/api/visitas', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw 0;
      const j = await r.json(); if (mio !== turno) return;
      dias = j.dias; duracion = j.duracion || 60;
    } catch {
      if (mio !== turno) return;
      // Sin huecos que enseñar: el formulario de siempre, con día y hora a mano.
      caja.hidden = true; fila.hidden = false; fecha.required = true; marca.value = ''; return;
    }
    fila.hidden = true; fecha.required = false; marca.value = '1'; caja.hidden = false; tramos.hidden = true; pon('', '');
    if (dias.length) { pinta(); estado.textContent = aviso; envia.hidden = false; return; }
    rejilla.replaceChildren(); envia.hidden = true;
    estado.textContent = 'Ahora mismo no quedan días libres para pedir desde la web. Escríbenos por WhatsApp o llámanos y buscamos un hueco.';
  };

  fila.hidden = true; caja.hidden = false; fecha.required = false; // hasta saber los huecos, que no se vean las dos cosas
  const abrir = () => { if (abre.open && !turno) void carga(); };
  abre.addEventListener('toggle', abrir); abrir();
  f.addEventListener('hueco', async () => { await carga('Ese hueco se acaba de ocupar. Elige otro, por favor.'); estado.scrollIntoView({ block: 'center' }); });
  // Antes que el envío general (site.ts): sin día y hora no se manda nada.
  f.addEventListener('submit', (e) => {
    if (caja.hidden || (fecha.value && hora.value)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    estado.textContent = tramos.hidden ? 'Elige primero un día del calendario.' : 'Elige también la hora.';
    (tramos.hidden ? rejilla.querySelector<HTMLElement>('button') : tramos.querySelector<HTMLElement>('input'))?.focus();
  }, { capture: true });
});
