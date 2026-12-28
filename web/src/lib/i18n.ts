import data from '../data/ui.json';
import extra from '../data/ui-extra.json';
import artsIdioma from '../data/articulos-idioma.json';
import { LANGS, TIPO_SLUG, type Lang, type ML, type Tipo, type Propiedad } from './types';

type Dict = Record<string, any>;
const UI = data.ui as Record<Lang, Dict>;
const UI2 = extra.ui as Record<Lang, Dict>;
export const SUBTIPOS = extra.subtipos as Record<string, ML>;
export const CAR = data.car as Record<string, ML>;
/** Tipos de una característica («calefaccion:gas»), como los guarda el panel. */
export const TIPOS_CAR = extra.tiposCar as Record<string, ML>;
export const WA_MSG = data.wa as Record<Lang, Record<string, string>>;
export const TIPOS_PROP = data.tipos_prop as Record<Lang, string[]>;
export const LOCALIDADES = data.localidades as string[];
export const LANG_NAMES: Record<Lang, string> = { es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch', nl: 'Nederlands' };
export const OG_LOCALE: Record<Lang, string> = { es: 'es_ES', en: 'en_GB', fr: 'fr_FR', de: 'de_DE', nl: 'nl_NL' };

export function isLang(x: unknown): x is Lang {
  return typeof x === 'string' && (LANGS as readonly string[]).includes(x);
}

/** Texto de interfaz; si falta en un idioma, cae al español. */
export function t(lang: Lang, key: string): string {
  const v = UI[lang]?.[key] ?? UI2[lang]?.[key] ?? UI.es[key] ?? UI2.es[key];
  return v === undefined ? key : String(v);
}
/** Tipología para mostrar: «Ático», «Chalet adosado»… si está en el panel; si no, el tipo general («Piso»). */
export function tipoDe(p: Pick<Propiedad, 'tipo' | 'subtipo'>, lang: Lang): string {
  const s = p.subtipo ? SUBTIPOS[p.subtipo] : null;
  return s ? (s[lang] || s.es) : t(lang, p.tipo);
}
export function faqUI(lang: Lang): [string, string][] {
  return (UI[lang]?.faq ?? UI.es.faq) as [string, string][];
}
/** Texto multilingüe de contenido; si falta la traducción, se muestra el español. */
export function ml(v: ML | undefined | null, lang: Lang): string {
  if (!v) return '';
  return (v[lang] && v[lang].trim()) || v.es || '';
}
export function mlList(v: Record<Lang, string[]> | undefined | null, lang: Lang): string[] {
  if (!v) return [];
  return (v[lang] && v[lang].length ? v[lang] : v.es) || [];
}
export function fmt(s: string, o: Record<string, string | number | null | undefined>): string {
  return s.replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined && o[k] !== null ? String(o[k]) : m));
}

export function precio(n: number | null | undefined, lang: Lang): string {
  if (!n) return t(lang, 'consultar');
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
}
/** Precio de un inmueble: en alquiler lleva «al mes» (igual que en el panel). */
export function precioDe(p: Pick<Propiedad, 'precio' | 'operacion'>, lang: Lang): string {
  return precio(p.precio, lang) + (p.precio && p.operacion === 'alquiler' ? ' ' + t(lang, 'al_mes') : '');
}
export function num(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Ruta interna con prefijo de idioma y barra final: href('en', 'comprar', 'pisos') → /en/comprar/pisos/ */
export function href(lang: Lang, ...segs: (string | undefined)[]): string {
  const s = segs.filter(Boolean).join('/');
  return `/${lang}/` + (s ? s + '/' : '');
}
export function hrefTipo(lang: Lang, tipo: Tipo): string {
  return href(lang, 'comprar', TIPO_SLUG[tipo]);
}
export function hrefProp(lang: Lang, p: Pick<Propiedad, 'ref'>): string {
  return href(lang, 'propiedad', p.ref);
}
/** Idioma del artículo cuando solo existe en uno («/de/blog/…»); si no, null. */
export function soloEn(pathname: string): Lang | null {
  if (/^\/[a-z]{2}\/mapa\/?$/.test(pathname)) return 'es'; // el mapa, de momento solo en español
  const m = pathname.match(/^\/[a-z]{2}\/blog\/([^/]+)\/?$/);
  return (m && (artsIdioma.find((a) => a.slug === m[1])?.idioma as Lang)) || null;
}
/** La misma página en otro idioma. Un artículo que solo existe en un idioma lleva al blog del otro. */
export function switchLang(pathname: string, to: Lang): string {
  const solo = soloEn(pathname);
  if (solo && solo !== to) return href(to, pathname.includes('/mapa') ? 'comprar' : 'blog');
  const parts = pathname.split('/');
  if (isLang(parts[1])) parts[1] = to;
  else return href(to);
  return parts.join('/');
}

export function lugar(p: Propiedad): string {
  return p.lugar === p.municipio ? p.lugar : `${p.lugar}, ${p.municipio}`;
}
export function specs(p: Propiedad, lang: Lang): { v: string; u: string }[] {
  const out: { v: string; u: string }[] = [];
  if (p.superficie) out.push({ v: num(p.superficie), u: t(lang, 'm2') });
  if (p.dormitorios) out.push({ v: String(p.dormitorios), u: t(lang, p.tipo === 'negocio' ? 'hab' : 'dorm') });
  if (p.banos) out.push({ v: String(p.banos), u: t(lang, p.banos === 1 ? 'bano' : 'banos') });
  return out;
}
/** Nombre de una característica; las escritas a mano en el panel van tal cual. En locales y negocios no se dice «vivienda». */
export function nombreCar(p: Propiedad, k: string, lang: Lang): string {
  const c = CAR[k === 'accesible' && (p.tipo === 'local' || p.tipo === 'negocio') ? 'accesibleLocal' : k];
  return c ? ml(c, lang) : k;
}
/** Los tipos marcados de una característica, juntos: «Gas natural · Suelo radiante». Vacío si no hay ninguno. */
export function tiposDe(p: Propiedad, k: string, lang: Lang): string {
  return p.caracteristicas.filter((x) => TIPOS_CAR[x] && x.startsWith(`${k}:`)).map((x) => ml(TIPOS_CAR[x], lang)).join(' · ');
}
/** Lo que se sabe de una característica marcada: sus tipos o, en garaje, trastero y solares, sus datos («2 plazas · 25 m² · cerrada»). */
export function detalleDe(p: Propiedad, k: string, lang: Lang): string {
  if (k === 'edificable') return p.alturas ? fmt(t(lang, p.alturas === 1 ? 'altura_1' : 'alturas_n'), { n: p.alturas }) : '';
  const a = k === 'garaje' ? p.garaje : k === 'trastero' ? p.trastero : null;
  if (!a) return tiposDe(p, k, lang);
  return [
    a.plazas && fmt(t(lang, a.plazas === 1 ? 'plaza_1' : 'plazas_n'), { n: a.plazas }),
    a.metros && `${String(a.metros).replace('.', ',')} m²`,
    a.cerrado && t(lang, a.cerrado === 'cerrada' ? 'plaza_cerrada' : 'plaza_abierta'),
    a.planta && t(lang, `planta_${a.planta}`),
    a.precio && fmt(t(lang, 'precio_aparte'), { p: precio(a.precio, lang) }),
  ].filter(Boolean).join(' · ');
}
export function tags(p: Propiedad, lang: Lang): string[] {
  const out = p.caracteristicas.filter((k) => !TIPOS_CAR[k]).map((k) => {
    const tipos = detalleDe(p, k, lang);
    return tipos ? `${nombreCar(p, k, lang)}: ${tipos}` : nombreCar(p, k, lang);
  });
  if (p.tipoNegocio) out.unshift(p.tipoNegocio);
  return out;
}
export function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/* ---------- WhatsApp y email ---------- */
export function waUrl(num: string, text: string): string {
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
export function mailUrl(to: string, subject: string, body: string): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export function waProp(lang: Lang, num: string, p: Propiedad): string {
  return waUrl(num, fmt(WA_MSG[lang].ficha, { ref: p.ref, t: ml(p.titulo, lang), p: precioDe(p, lang) }));
}
export function waShare(lang: Lang, p: Propiedad, url: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(fmt(WA_MSG[lang].share, { t: ml(p.titulo, lang), p: precioDe(p, lang), url }));
}
export function mailProp(lang: Lang, to: string, p: Propiedad): string {
  return mailUrl(to, fmt(t(lang, 'email_subject'), { ref: p.ref, t: ml(p.titulo, lang) }), fmt(t(lang, 'email_body'), { ref: p.ref, t: ml(p.titulo, lang), p: precioDe(p, lang) }));
}
export function waSeguroProp(lang: Lang, num: string, p: Propiedad): string {
  const neg = p.tipo === 'local' || p.tipo === 'negocio';
  return waUrl(num, fmt(t(lang, neg ? 'wa_segp_neg' : 'wa_segp'), { ref: p.ref, t: ml(p.titulo, lang) }));
}
export function waSeguroCat(lang: Lang, num: string, palabra: string): string {
  return waUrl(num, fmt(t(lang, 'wa_seg_cat'), { k: palabra }));
}
