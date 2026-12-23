// Mejoras progresivas. La web funciona sin JavaScript; esto añade comodidad: contador de fotos, mensajes de WhatsApp
// compuestos con lo que escribe el visitante, enlaces de calendario y búsqueda por referencia.
type Cfg = { lang: string; wa: string; seg: string; mail: string; ui: Record<string, string>; msg: Record<string, string>; base: string };
const cfgEl = document.getElementById('zcfg');
const CFG: Cfg = cfgEl ? JSON.parse(cfgEl.textContent || '{}') : ({} as Cfg);
const fmt = (s: string, o: Record<string, string>) => (s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined ? o[k] : m));
const enc = encodeURIComponent;
const pad = (x: number) => (x < 10 ? '0' : '') + x;

document.documentElement.classList.add('js');

// Entradas al hacer scroll [17/12/2026]. Solo se ocultan (clase .rv) los elementos que aún no se ven al cargar,
// así nada parpadea arriba y sin JavaScript o con movimiento reducido todo se ve tal cual.
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RV = [
  'section .eyebrow', 'section h2', 'section .lead', 'section .ctas', '.intro h1', '.stats>div', '.about',
  '.cards>*', '.rows>*', '.grid3>*', '.posts>*', '.tipos>*', '.sell>*', '.two>*', '.contact>*', '.faq details',
  'footer .cols>div', '.casillas li', '.best li', '.specs',
].join(',');
// En móvil y tableta no hay entradas animadas [18/12/2026]: al desplazar rápido el dedo los bloques
// aparecían tarde y subían 24 px, y se notaba como si la página saltara.
const TACTIL = matchMedia('(max-width: 899px), (pointer: coarse)').matches;
if (!REDUCE && !TACTIL && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  const vh = innerHeight;
  const orden = new Map<Element, number>();
  document.querySelectorAll<HTMLElement>(RV).forEach((el) => {
    if (el.closest('.carrusel, .mapa-wrap, .drawer, .gx') || el.getBoundingClientRect().top < vh) return;
    // Escalonado: cada hermano entra 70 ms después del anterior (máximo 6 pasos)
    const p = el.parentElement!;
    const k = orden.get(p) ?? 0;
    orden.set(p, k + 1);
    el.style.setProperty('--rv-d', Math.min(k, 6) * 70 + 'ms');
    el.classList.add('rv');
    io.observe(el);
  });
}

// Contadores de las cifras: suben desde 0 cuando entran en pantalla. El número real ya está en el HTML.
document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
  const n = parseInt(el.dataset.count || '0', 10);
  if (REDUCE || !n || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now(), dur = 1300;
    const paso = (t: number) => {
      const k = Math.min((t - t0) / dur, 1);
      el.textContent = String(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(paso);
    };
    el.textContent = '0';
    requestAnimationFrame(paso);
  }, { threshold: 0.6 });
  io.observe(el);
});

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
  const g = f.querySelector<HTMLButtonElement>('.gcal'), ic = f.querySelector<HTMLButtonElement>('.ics'), wa = f.querySelector<HTMLAnchorElement>('.wabook');
  const today = new Date(); d.min = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  const upd = () => {
    const ds = d.value ? d.value.split('-').reverse().join('/') : '…';
    const msg = fmt(CFG.ui.v_msg, { ref, t: title, d: ds, h: h.value || '…', n: n.value || '…' });
    if (wa) wa.href = 'https://wa.me/' + CFG.wa + '?text=' + enc(msg);
    if (d.value && h.value && g && ic) {
      const st = d.value.replace(/-/g, '') + 'T' + h.value.replace(':', '') + '00';
      const en = d.value.replace(/-/g, '') + 'T' + pad(parseInt(h.value, 10) + 1) + '0000';
      const evt = fmt(CFG.ui.v_evt, { ref, t: title }), desc = fmt(CFG.ui.v_evt_desc, { url });
      g.dataset.url = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(evt) + '&dates=' + st + '/' + en + '&details=' + enc(desc) + '&location=' + enc('Sanxenxo, Pontevedra');
      const ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Inmobiliaria Zenit//ES\r\nBEGIN:VEVENT\r\nUID:' + ref + '-' + st + '@inmobiliariazenit.com\r\nDTSTAMP:' + st + '\r\nDTSTART:' + st + '\r\nDTEND:' + en + '\r\nSUMMARY:' + evt.replace(/,/g, '\\,') + '\r\nDESCRIPTION:' + desc.replace(/,/g, '\\,') + '\r\nLOCATION:Sanxenxo\\, Pontevedra\r\nEND:VEVENT\r\nEND:VCALENDAR';
      ic.dataset.ics = ics;
      g.disabled = ic.disabled = false;
    } else if (g && ic) {
      g.disabled = ic.disabled = true;
    }
  };
  upd(); f.addEventListener('input', upd);
  g?.addEventListener('click', () => { if (g.dataset.url) open(g.dataset.url, '_blank', 'noopener'); });
  ic?.addEventListener('click', () => {
    if (!ic.dataset.ics) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ic.dataset.ics], { type: 'text/calendar' }));
    a.download = ic.dataset.file || 'visita.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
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

// Formularios (contacto, vender, visita): al pulsar «Enviar» se abre el email del visitante dirigido a la oficina
// con todos los datos ya escritos (17/12/2026: la web ya no usa Netlify Forms). Sin JavaScript, el navegador hace lo mismo.
document.querySelectorAll<HTMLFormElement>('form.pubform, form.bookf').forEach((f) => {
  f.addEventListener('submit', (e) => {
    if (!f.action.startsWith('mailto:')) return;
    e.preventDefault();
    if (((f.elements.namedItem('web') as HTMLInputElement | null)?.value || '').trim()) return; // trampa para robots
    const lines: string[] = [];
    f.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach((el) => {
      if (!el.name || ['web', 'idioma', 'acepto'].includes(el.name) || el.type === 'hidden' && el.name !== 'referencia' && el.name !== 'propiedad') return;
      if ((el.type === 'radio' || el.type === 'checkbox') && !(el as HTMLInputElement).checked) return;
      const v = (el.value || '').trim();
      if (!v) return;
      // Nombre legible del campo: radios y campos ocultos no tienen una etiqueta propia que leer
      const fijo: Record<string, string> = { referencia: CFG.ui.referencia, propiedad: CFG.ui.propiedad, operacion: CFG.msg.form_op };
      const lab = fijo[el.name] || el.closest('label')?.childNodes[0]?.textContent?.trim() || el.name;
      lines.push(lab + ': ' + (el.type === 'date' ? v.split('-').reverse().join('/') : v));
    });
    const to = f.action.replace('mailto:', '').split('?')[0];
    location.href = 'mailto:' + to + '?subject=' + enc(f.dataset.asunto || 'Web') + '&body=' + enc(lines.join('\n'));
    let ok = f.querySelector<HTMLElement>('.fok');
    if (!ok) { ok = document.createElement('p'); ok.className = 'fok full'; f.appendChild(ok); }
    ok.textContent = CFG.ui.f_ok_mail || '';
  });
});

// Buscar por referencia (menú)
document.querySelectorAll<HTMLFormElement>('form.refsearch').forEach((rs) => {
  rs.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = rs.elements.namedItem('ref') as HTMLInputElement;
    let v = (inp.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    // «P337» o «p-337» → «P000337», el formato de las referencias
    const m = v.match(/^([A-Z])0*(\d{1,6})$/);
    if (m) v = m[1] + m[2].padStart(6, '0');
    if (v) location.href = CFG.base + 'propiedad/' + v + '/';
  });
});

// Cerrar el menú volviendo atrás en el historial cuando se puede
document.querySelectorAll<HTMLAnchorElement>('.drawer .close').forEach((a) => {
  a.addEventListener('click', (e) => { if (history.length > 1 && location.hash === '#menu') { e.preventDefault(); history.back(); } });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && location.hash === '#menu') { history.length > 1 ? history.back() : (location.hash = ''); } });

// Deslizador de fotos en las tarjetas [18/12/2026]: con el dedo se desliza (scroll-snap nativo); con ratón, flechas.
// Pulsar la foto abre la ficha. El contador se actualiza al desplazar.
document.querySelectorAll<HTMLElement>('[data-sl]').forEach((sl) => {
  const tr = sl.querySelector<HTMLElement>('.sl-track');
  if (!tr) return;
  const total = tr.children.length;
  const n = sl.querySelector('.sl-n b');
  const idx = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
  const go = (d: number) => {
    const i = (idx() + d + total) % total;
    tr.scrollTo({ left: i * tr.clientWidth, behavior: REDUCE ? 'auto' : 'smooth' });
  };
  sl.querySelector('.sl-prev')?.addEventListener('click', (e) => { e.preventDefault(); go(-1); });
  sl.querySelector('.sl-next')?.addEventListener('click', (e) => { e.preventDefault(); go(1); });
  let raf = 0;
  tr.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { if (n) n.textContent = String(Math.min(total, idx() + 1)); });
  }, { passive: true });
});

// Botón de pausa del vídeo de portada [18/12/2026] (WCAG 2.2.2: lo que se mueve solo más de 5 s se puede parar).
document.querySelectorAll<HTMLButtonElement>('.hv-pausa').forEach((b) => {
  const v = b.parentElement?.querySelector('video');
  if (!v) return;
  const pinta = () => { const p = v.paused; b.setAttribute('aria-pressed', String(p)); b.setAttribute('aria-label', (p ? b.dataset.play : b.dataset.pausa) || ''); b.classList.toggle('on', p); };
  b.addEventListener('click', () => { if (v.paused) v.play().catch(() => {}); else v.pause(); });
  v.addEventListener('play', pinta); v.addEventListener('pause', pinta);
  pinta();
});

// Vídeo de portada diferido [24/12/2026]: primero se pinta la foto (carga rápida) y el vídeo de 2,4 MB se pide
// cuando la página ya ha cargado. Con movimiento reducido o ahorro de datos no se carga.
document.querySelectorAll<HTMLVideoElement>('video[data-src]').forEach((v) => {
  const ahorro = (navigator as any).connection?.saveData;
  if (REDUCE || ahorro) { v.parentElement?.querySelector('.hv-pausa')?.setAttribute('hidden', ''); return; }
  v.addEventListener('playing', () => v.classList.add('vivo'), { once: true });
  const arranca = () => { v.src = v.dataset.src || ''; v.play().catch(() => {}); };
  const tras = () => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(arranca, { timeout: 2500 }) : setTimeout(arranca, 1200));
  if (document.readyState === 'complete') tras(); else addEventListener('load', tras, { once: true });
});
