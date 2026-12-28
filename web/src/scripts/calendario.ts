// Pedir visita en la ficha [28/12/2026, Rafa]: se elige día y hora entre los huecos libres (/api/visitas) y se confirma por WhatsApp,
// sin pedir ningún dato. Al tocar el botón, la petición se apunta también en «Visitas» del panel, sin nombre ni teléfono, para que la
// oficina la confirme y esa hora deje de ofrecerse. Si no se pueden leer los huecos, se eligen día y hora a mano. Solo en español.
type Dia = { fecha: string; horas: string[] };
const utc = (f: string) => new Date(f + 'T00:00:00Z');
const largo = (f: string) => utc(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '');
const mes = (f: string, o: 'long' | 'short') => utc(f).toLocaleDateString('es-ES', { month: o, timeZone: 'UTC' }).replace('.', '');
const mas = (f: string, n: number) => new Date(utc(f).getTime() + n * 864e5).toISOString().slice(0, 10);
const crea = <K extends keyof HTMLElementTagNameMap>(t: K, clase = '', txt = '') => { const e = document.createElement(t); if (clase) e.className = clase; if (txt) e.textContent = txt; return e; };

document.querySelectorAll<HTMLElement>('[data-vis]').forEach((f) => {
  const caja = f.querySelector<HTMLElement>('.cal')!, abre = f.closest('details')!;
  const fecha = f.querySelector<HTMLInputElement>('[name=fecha]')!, hora = f.querySelector<HTMLSelectElement>('[name=hora]')!;
  const fila = f.querySelector<HTMLElement>('.brow')!, ok = f.querySelector<HTMLAnchorElement>('.vis-ok')!, nota = f.querySelector<HTMLElement>('.vis-n')!;
  const { ref = '', titulo: casa = '', wa = '' } = f.dataset, sinHora = ok.href;
  const estado = crea('p', 'cal-est'); estado.setAttribute('role', 'status');
  const rejilla = crea('div', 'cal-dias'), tramos = crea('fieldset', 'cal-horas');
  let dias: Dia[] = [], duracion = 60, turno = 0, elegido = '', apuntado = '';
  caja.append(rejilla, tramos, estado); tramos.hidden = true; ok.hidden = true;

  const pon = (d: string, h: string) => {
    elegido = d && h ? `${d} ${h}` : ''; ok.hidden = nota.hidden = !elegido;
    if (elegido) ok.href = `https://wa.me/${wa}?text=` + encodeURIComponent(`Hola, quiero visitar esta propiedad: ${casa} (ref. ${ref}).\nEl ${largo(d)} a las ${h}. ¿Me lo confirmáis?\n${location.origin}${location.pathname}`);
    ok.querySelector('span')!.textContent = 'Confirmar por WhatsApp';
  };
  ok.addEventListener('click', () => {
    if (!elegido || apuntado === elegido || caja.hidden) return;
    apuntado = elegido; const [d, h] = elegido.split(' ');
    const datos = new URLSearchParams({ formulario: 'visita', via: 'whatsapp', calendario: '1', idioma: 'es', referencia: ref, propiedad: casa, fecha: d, hora: h });
    void fetch('/api/contacto', { method: 'POST', body: datos, headers: { accept: 'application/json' }, keepalive: true }).catch(() => { apuntado = ''; });
  });
  const hasta = (h: string) => { const m = +h.slice(0, 2) * 60 + +h.slice(3) + duracion; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  const verHoras = (d: Dia) => {
    const leyenda = crea('legend', '', '¿A qué hora el ' + largo(d.fecha) + '?');
    tramos.replaceChildren(leyenda, ...d.horas.map((h) => {
      const l = crea('label'), r = crea('input'); r.type = 'radio'; r.name = 'tramo'; r.value = h;
      r.addEventListener('change', () => { pon(d.fecha, h); estado.textContent = `El ${largo(d.fecha)}, de ${h} a ${hasta(h)}.`; ok.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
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

  const carga = async () => {
    const mio = ++turno;
    try {
      if (!dias.length) estado.textContent = 'Buscando días libres…';
      const r = await fetch('/api/visitas', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw 0;
      const j = await r.json(); if (mio !== turno) return;
      dias = j.dias; duracion = j.duracion || 60;
    } catch {
      if (mio !== turno) return;
      // Sin huecos que enseñar: día y hora a mano.
      caja.hidden = true; fila.hidden = false; const hoy = new Date(Date.now() + 864e5).toISOString().slice(0, 10); fecha.min = hoy;
      const lee = () => pon(fecha.value, hora.value); fecha.onchange = lee; hora.onchange = lee; return;
    }
    tramos.hidden = true; pon('', '');
    if (dias.length) { pinta(); estado.textContent = ''; return; }
    rejilla.replaceChildren(); ok.href = sinHora; ok.hidden = false;
    estado.textContent = 'Ahora mismo no quedan días libres para pedir desde la web. Escríbenos y buscamos un hueco.';
  };

  const abrir = () => { if (abre.open && !turno) void carga(); };
  abre.addEventListener('toggle', abrir); abrir();
});
