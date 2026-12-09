// Mejoras progresivas. La web funciona sin JavaScript; esto añade comodidad: contador de fotos, mensajes de WhatsApp
// compuestos con lo que escribe el visitante, enlaces de calendario y búsqueda por referencia.
type Cfg = { lang: string; wa: string; seg: string; mail: string; ui: Record<string, string>; msg: Record<string, string>; base: string };
const cfgEl = document.getElementById('zcfg');
const CFG: Cfg = cfgEl ? JSON.parse(cfgEl.textContent || '{}') : ({} as Cfg);
const fmt = (s: string, o: Record<string, string>) => (s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined ? o[k] : m));
const enc = encodeURIComponent;
const pad = (x: number) => (x < 10 ? '0' : '') + x;

document.documentElement.classList.add('js');

// Galerías: contador "n / total"
document.querySelectorAll<HTMLElement>('.gal').forEach((g) => {
  const n = g.children.length;
  const c = g.parentElement?.querySelector<HTMLElement>('.cnt');
  if (!c || n < 2) return;
  c.textContent = '1 / ' + n;
  g.addEventListener('scroll', () => {
    const k = Math.round(g.scrollLeft / g.clientWidth) + 1;
    c.textContent = Math.min(k, n) + ' / ' + n;
  }, { passive: true });
});

// Reserva de visita: compone el mensaje de WhatsApp y los enlaces de calendario mientras se rellena el formulario
document.querySelectorAll<HTMLFormElement>('form.bookf').forEach((f) => {
  const ref = f.dataset.ref || '', title = f.dataset.title || '', url = f.dataset.url || '';
  const d = f.elements.namedItem('d') as HTMLInputElement, h = f.elements.namedItem('h') as HTMLSelectElement, n = f.elements.namedItem('n') as HTMLInputElement;
  const g = f.querySelector<HTMLAnchorElement>('.gcal'), ic = f.querySelector<HTMLAnchorElement>('.ics'), wa = f.querySelector<HTMLAnchorElement>('.wabook');
  const today = new Date(); d.min = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  const upd = () => {
    const ds = d.value ? d.value.split('-').reverse().join('/') : '…';
    const msg = fmt(CFG.ui.v_msg, { ref, t: title, d: ds, h: h.value || '…', n: n.value || '…' });
    if (wa) wa.href = 'https://wa.me/' + CFG.wa + '?text=' + enc(msg);
    if (d.value && h.value && g && ic) {
      const st = d.value.replace(/-/g, '') + 'T' + h.value.replace(':', '') + '00';
      const en = d.value.replace(/-/g, '') + 'T' + pad(parseInt(h.value, 10) + 1) + '0000';
      const evt = fmt(CFG.ui.v_evt, { ref, t: title }), desc = fmt(CFG.ui.v_evt_desc, { url });
      g.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(evt) + '&dates=' + st + '/' + en + '&details=' + enc(desc) + '&location=' + enc('Sanxenxo, Pontevedra');
      const ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Inmobiliaria Zenit//ES\r\nBEGIN:VEVENT\r\nUID:' + ref + '-' + st + '@inmobiliariazenit.com\r\nDTSTAMP:' + st + '\r\nDTSTART:' + st + '\r\nDTEND:' + en + '\r\nSUMMARY:' + evt.replace(/,/g, '\\,') + '\r\nDESCRIPTION:' + desc.replace(/,/g, '\\,') + '\r\nLOCATION:Sanxenxo\\, Pontevedra\r\nEND:VEVENT\r\nEND:VCALENDAR';
      ic.href = 'data:text/calendar;charset=utf-8,' + enc(ics);
      g.style.pointerEvents = ic.style.pointerEvents = ''; g.style.opacity = ic.style.opacity = '';
    } else if (g && ic) {
      g.href = ic.href = '#'; g.style.pointerEvents = ic.style.pointerEvents = 'none'; g.style.opacity = ic.style.opacity = '.45';
    }
  };
  upd(); f.addEventListener('input', upd);
});

// Publica tu inmueble / contacto: botón "enviar por WhatsApp" con los datos del formulario
document.querySelectorAll<HTMLFormElement>('form.pubform').forEach((f) => {
  const b = f.querySelector<HTMLAnchorElement>('.wapub');
  if (!b) return;
  const upd = () => {
    const v = (k: string) => ((f.elements.namedItem(k) as HTMLInputElement | null)?.value || '').trim();
    const op = f.querySelector<HTMLInputElement>('input[name=operacion]:checked');
    const m = CFG.msg;
    const lines = [m.form_intro, m.form_nombre + ': ' + v('nombre'), m.form_tel + ': ' + v('telefono')];
    if (v('localidad')) lines.push(m.form_loc + ': ' + v('localidad'));
    if (v('tipo')) lines.push(m.form_tipo + ': ' + v('tipo'));
    if (op) lines.push(m.form_op + ': ' + op.value);
    if (v('mensaje')) lines.push(m.form_det + ': ' + v('mensaje'));
    b.href = 'https://wa.me/' + CFG.wa + '?text=' + enc(lines.join('\n'));
  };
  upd(); f.addEventListener('input', upd);
});

// Buscar por referencia (menú)
document.querySelectorAll<HTMLFormElement>('form.refsearch').forEach((rs) => {
  rs.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = rs.elements.namedItem('ref') as HTMLInputElement;
    const v = (inp.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v) location.href = CFG.base + 'propiedad/' + v + '/';
  });
});

// Cerrar el menú volviendo atrás en el historial cuando se puede
document.querySelectorAll<HTMLAnchorElement>('.drawer .close').forEach((a) => {
  a.addEventListener('click', (e) => { if (history.length > 1 && location.hash === '#menu') { e.preventDefault(); history.back(); } });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && location.hash === '#menu') { history.length > 1 ? history.back() : (location.hash = ''); } });
