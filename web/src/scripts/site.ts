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
    if (el.closest('.carrusel, .pcar, .mapa-wrap, .drawer, .gx') || el.getBoundingClientRect().top < vh) return;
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
  const d = f.elements.namedItem('fecha') as HTMLInputElement, h = f.elements.namedItem('hora') as HTMLSelectElement, n = f.elements.namedItem('nombre') as HTMLInputElement;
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
    const tipo = f.elements.namedItem('tipo') as HTMLSelectElement | null;
    if (tipo?.value) lines.push(m.form_tipo + ': ' + tipo.selectedOptions[0].text);
    if (op) lines.push(m.form_op + ': ' + (op.closest('label')?.textContent || op.value).trim());
    if (v('mensaje')) lines.push(m.form_det + ': ' + v('mensaje'));
    b.href = 'https://wa.me/' + CFG.wa + '?text=' + enc(lines.join('\n'));
  };
  upd(); f.addEventListener('input', upd);
});

// Formularios (contacto, vender, visita) [24/12/2026]: se envían a /api/contacto, que guarda el mensaje y avisa a la
// oficina. Si algo falla, el visitante conserva lo escrito y tiene WhatsApp y teléfono. Sin JavaScript también funcionan.
document.querySelectorAll<HTMLFormElement>('form.pubform, form.bookf').forEach((f) => {
  const b = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const rotulo = b.textContent;
  let id = '';
  const aviso = (txt: string, mal: boolean) => {
    let p = f.querySelector<HTMLElement>('.fok');
    if (!p) { p = document.createElement('p'); p.className = 'fok full'; p.tabIndex = -1; f.appendChild(p); }
    p.classList.toggle('mal', mal); p.setAttribute('role', mal ? 'alert' : 'status'); p.textContent = txt;
    p.focus({ preventScroll: true }); p.scrollIntoView({ block: 'nearest' });
  };
  f.addEventListener('input', () => { id = ''; }); // si cambia algo, es un envío nuevo; si solo reintenta, no se duplica
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (b.disabled) return;
    id ||= 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2).padEnd(16, '0');
    const datos = new URLSearchParams(new FormData(f) as any);
    datos.set('envio', id);
    b.disabled = true; b.textContent = CFG.ui.f_enviando;
    let error = CFG.ui.f_error;
    try {
      const r = await fetch(f.action, { method: 'POST', body: datos, headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (r.ok && j.ok) {
        if (f.dataset.ok) { b.textContent = rotulo; aviso(f.dataset.ok, false); return; } // aviso de alquiler: se queda en la página
        if (f.matches('.pubform')) { location.href = CFG.base + 'gracias/'; return; }
        b.textContent = rotulo; aviso(CFG.ui.f_ok_visita, false); f.querySelector('.calx')?.removeAttribute('hidden'); return; // la visita se queda en la ficha: ahí puede guardarla en su calendario
      }
      if (r.status === 409) { b.disabled = false; b.textContent = rotulo; id = ''; f.dispatchEvent(new Event('hueco')); return; } // visita: ese hueco se acaba de ocupar
      if (j.error) error = j.error;
    } catch { /* sin conexión o sin respuesta: vale el aviso general */ }
    b.disabled = false; b.textContent = rotulo;
    aviso(error, true);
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

// Menú (Rafa, 28/12/2026): la página gira hacia un lado, como una puerta, y el menú queda al otro.
// Sin JavaScript, «#menu» lo abre a pantalla completa. El botón «atrás» del móvil también lo cierra.
{
  const raiz = document.documentElement;
  const lienzo = document.getElementById('lienzo');
  const menu = document.getElementById('menu');
  const favs = document.getElementById('favoritos'); // sale por la izquierda y la página gira a la derecha
  const bfav = document.querySelector<HTMLElement>('.b-fav');
  const barra = document.querySelector<HTMLElement>('.bar');
  const mas = document.querySelector<HTMLElement>('.b-mas');
  if (lienzo && menu) {
    let y = 0, abierto = false, origen: HTMLElement | null = null, fin = 0;
    const suelta = () => {
      raiz.classList.remove('menu-3d', 'lado-f');
      lienzo.style.width = '';
      scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    };
    const abrir = (b: HTMLElement) => {
      if (abierto) return;
      const aFavs = b.getAttribute('href') === '#favoritos' && !!favs, cajon = aFavs ? favs! : menu;
      if (raiz.classList.contains('menu-3d') && raiz.classList.contains('lado-f') !== aFavs) { clearTimeout(fin); suelta(); }
      raiz.classList.toggle('lado-f', aFavs);
      const seguia = raiz.classList.contains('menu-3d');
      clearTimeout(fin);
      abierto = true; origen = barra?.contains(b) && mas?.offsetWidth ? mas : b;
      if (!seguia) {
        y = scrollY;
        lienzo.style.width = raiz.clientWidth + 'px';
        raiz.classList.add('menu-3d');
        lienzo.scrollTop = y;
        void lienzo.offsetWidth;
      }
      raiz.classList.add('menu-ab');
      lienzo.inert = true; if (barra) barra.inert = true; if (bfav) bfav.inert = true;
      history.pushState({ menu: 1 }, '');
      cajon.tabIndex = -1; cajon.focus({ preventScroll: true });
    };
    const cerrar = () => {
      if (!abierto) return;
      abierto = false;
      raiz.classList.remove('menu-ab');
      lienzo.inert = false; if (barra) barra.inert = false; if (bfav) bfav.inert = false;
      fin = window.setTimeout(() => { suelta(); origen?.focus({ preventScroll: true }); }, REDUCE ? 0 : 560);
    };
    const pide = () => { if (history.state?.menu) history.back(); else cerrar(); };
    document.addEventListener('click', (e) => {
      const el = e.target as HTMLElement;
      const b = el.closest<HTMLElement>('a[href="#menu"], a[href="#favoritos"]');
      if (b) { e.preventDefault(); abrir(b); return; }
      if (abierto && (el.closest('.drawer .close') || !e.composedPath().some((x) => x === menu || x === favs))) { e.preventDefault(); pide(); }
    });
    addEventListener('popstate', cerrar);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto && !document.querySelector('dialog[open]')) pide(); });
    addEventListener('resize', () => { if (abierto) lienzo.style.width = raiz.clientWidth + 'px'; });
    // Al volver a esta página con «atrás», el menú no se queda abierto
    addEventListener('pageshow', (e) => { if (e.persisted && abierto) { cerrar(); clearTimeout(fin); suelta(); } });
  }
}

// «Inicio» (Rafa, 28/12/2026): si se viene de la portada, vuelve a ella en el punto donde se estaba; si no, va a la portada.
{
  const largo = history.length;
  document.querySelectorAll<HTMLAnchorElement>('.volver a, .bar .b-inicio').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || history.length !== largo || largo < 2) return;
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== 'navigate' || !document.referrer || document.referrer.split(/[?#]/)[0] !== a.href) return;
    e.preventDefault(); history.back();
  }));
}

// Botón flotante del móvil (Rafa, 28/12/2026): un toque y saltan los demás; se cierra al elegir, al tocar fuera o con Escape.
{
  const barra = document.querySelector<HTMLElement>('.bar');
  const mas = barra?.querySelector<HTMLButtonElement>('.b-mas');
  if (barra && mas) {
    const pon = (v: boolean) => { barra.classList.toggle('ab', v); mas.setAttribute('aria-expanded', String(v)); };
    mas.addEventListener('click', () => pon(!barra.classList.contains('ab')));
    barra.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('.b-mas')) pon(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && barra.classList.contains('ab')) { pon(false); mas.focus({ preventScroll: true }); } });
    addEventListener('pageshow', () => pon(false));
  }
}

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

// Aviso de idioma [25/12/2026, orden de Rafa]: si el móvil u ordenador está en otro de nuestros idiomas, lo ofrece sin
// cambiar la página. Solo sale al entrar (no al navegar por dentro) y no guarda nada en el navegador.
// No se mira la IP: quien está de vacaciones en Sanxenxo saldría como español.
const AVISO: Record<string, [string, string]> = {
  es: ['Ver esta página en español', 'Cerrar'], en: ['View this page in English', 'Close'], fr: ['Voir cette page en français', 'Fermer'],
  de: ['Diese Seite auf Deutsch ansehen', 'Schließen'], nl: ['Deze pagina in het Nederlands bekijken', 'Sluiten'],
};
/** Primer idioma del visitante que tenemos. Quien usa gallego, catalán o euskera también lee español. */
export function idiomaVisitante(lista: readonly string[]): string | undefined {
  return lista.map((x) => x.toLowerCase().split('-')[0]).map((x) => (['gl', 'ca', 'eu'].includes(x) ? 'es' : x)).find((x) => x in AVISO);
}
const suyo = idiomaVisitante(navigator.languages?.length ? navigator.languages : [navigator.language || '']);
const desdeDentro = document.referrer.startsWith(location.origin + '/');
const suEnlace = suyo && document.querySelector<HTMLAnchorElement>(`.langs a[hreflang="${suyo}"]`);
if (suyo && suEnlace && suyo !== document.documentElement.lang && !desdeDentro) {
  const caja = document.createElement('aside');
  caja.className = 'idav'; caja.lang = suyo; caja.setAttribute('aria-label', AVISO[suyo][0]);
  const a = document.createElement('a'); a.href = suEnlace.pathname + location.search + location.hash; a.hreflang = suyo; a.textContent = AVISO[suyo][0];
  const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', AVISO[suyo][1]); x.textContent = '×';
  x.addEventListener('click', () => caja.remove());
  caja.append(a, x); document.body.append(caja);
}

// Mientras el dominio oficial siga con la web antigua, los enlaces de compartir llevan a donde se está viendo la ficha.
document.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]').forEach((a) => {
  const oficial = enc('https://www.inmobiliariazenit.com');
  if (a.href.includes(oficial)) a.href = a.href.replaceAll(oficial, enc(location.origin));
});
