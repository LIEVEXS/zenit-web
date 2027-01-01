// Capa de datos. Si hay un proyecto de Sanity configurado (SANITY_PROJECT_ID en .env), la web se construye con lo que
// hay publicado en el panel. Si no, usa los datos semilla locales (la cartera de la web antigua, el blog y los seguros),
// que son exactamente los documentos que el script de importación sube a Sanity la primera vez.
import type { Ajustes, Articulo, Contenido, Foto, Lang, Propiedad, Seguro, Tour, Video } from './types';
import semillaProps from '../data/seed/propiedades.json';
import semillaArts from '../data/seed/articulos.json';
import artsIdioma from '../data/articulos-idioma.json';
import semillaSegs from '../data/seed/seguros.json';
import semillaAjustes from '../data/seed/ajustes.json';
import { zonaMapa } from './geo';

const PROJECT = import.meta.env.SANITY_PROJECT_ID as string | undefined;
const DATASET = (import.meta.env.SANITY_DATASET as string | undefined) || 'production';
const API_VERSION = (import.meta.env.SANITY_API_VERSION as string | undefined) || '2026-07-01';
const TOKEN = import.meta.env.SANITY_READ_TOKEN as string | undefined;

// Zona que cubrimos (Rafa, 28/12/2026): de Pontevedra a Santiago. El panel aún dice «desde Santiago hasta A Guarda»;
// cuando se cambie allí, esto sobra.
const zona = (c: Contenido): Contenido => ({
  ...c,
  // Oficina reactivada (Rafa, 01/01/2027): si el panel no trae dirección, vale esta.
  ajustes: { ...c.ajustes, direccion: c.ajustes.direccion || 'Rúa dos Mariñeiros, 3', faq: c.ajustes.faq.map((q) => ({ ...q, respuesta: { ...q.respuesta, es: (q.respuesta.es || '').replace('desde Santiago hasta A Guarda', 'desde Pontevedra hasta Santiago de Compostela') } })) },
});
let cache: Promise<Contenido> | null = null;
export function getContenido(): Promise<Contenido> {
  if (!cache) cache = (PROJECT ? desdeSanity() : Promise.resolve(desdeSemilla())).then(zona);
  return cache;
}

/* ---------- Semilla local ---------- */
function fotoLocal(ref: string, n: number, w: number, h: number): Foto {
  return { src: `/fotos/${ref}/${n}-800.webp`, big: `/fotos/${ref}/${n}-1600.webp`, w, h };
}
function desdeSemilla(): Contenido {
  const propiedades: Propiedad[] = (semillaProps as any[]).map((p) => ({
    ...p,
    fotos: (p.fotos as { n: number; w: number; h: number }[]).map((f) => fotoLocal(p.ref, f.n, f.w, f.h)),
    videos: p.videos ?? [],
    energia: leerEnergia(p.energia),
    ...zonaMapa(p),
  }));
  const byRef = Object.fromEntries(propiedades.map((p) => [p.ref, p]));
  const seguros: Seguro[] = (semillaSegs as any[]).map((s) => ({
    ...s,
    foto: s.foto && byRef[s.foto.ref] ? byRef[s.foto.ref].fotos[s.foto.n - 1] ?? null : null,
  }));
  const articulos: Articulo[] = (semillaArts as any[]).map((a) => ({ ...a, portada: a.portada ?? null }));
  const hero = byRef['P000337']?.fotos[1] ?? propiedades[0]?.fotos[0] ?? null;
  const ajustes: Ajustes = { ...(semillaAjustes as any), hero };
  return { propiedades: ordenar(propiedades), articulos: ordenarArts(articulos), seguros: seguros.sort((a, b) => a.orden - b.orden), ajustes, quitadas: [], origen: 'semilla' };
}

/* ---------- Sanity ---------- */
async function desdeSanity(): Promise<Contenido> {
  const { createClient } = await import('@sanity/client');
  const imageUrlBuilder = (await import('@sanity/image-url')).default;
  const client = createClient({ projectId: PROJECT!, dataset: DATASET, apiVersion: API_VERSION, useCdn: false, /* sin caché: la web se rehace justo al publicar y la copia rápida puede ir atrasada */ token: TOKEN, perspective: (import.meta.env.SANITY_PERSPECTIVE as any) || 'published' }); // SANITY_PERSPECTIVE=drafts solo para revisar en local
  const builder = imageUrlBuilder(client);
  const foto = (img: any): Foto | null => {
    if (!img?.asset) return null;
    const dims = img.asset.metadata?.dimensions ?? { width: 1600, height: 1200 };
    const b = builder.image(img).auto('format').fit('max');
    return { src: b.width(800).url(), big: b.width(1600).url(), w: dims.width, h: dims.height };
  };
  const q = `{
    "propiedades": *[_type == "propiedad" && publicado != false && !(_id in path("drafts.**"))] | order(orden asc, fechaPublicacion desc) {
      "id": _id, ref, tipo, operacion, estado, destacado, orden, titulo, gancho, entradilla, lomejor, descripcion, lugar, municipio, provincia,
      "precio": select(ocultarPrecio == true => null, precio), garaje, trastero, alturas, tour360,
      "tours": tours[]{ _type, url, titulo, "foto": asset->url },
      superficie, superficieParcela, dormitorios, banos, anoConstruccion, caracteristicas, tipoNegocio, subtipo, energia, urlAnterior, fechaPublicacion, ubicacion, planta,
      "fotos": fotos[]{ ..., asset->{ _id, url, metadata { dimensions } } },
      video, "videos": videos[]{ _type, url, titulo, "archivo": asset->{ url, mimeType } }
    },
    "articulos": *[_type == "articulo" && !(_id in path("drafts.**"))] | order(fecha desc) {
      "slug": slug.current, categoria, fecha, lectura, titulo, extracto, cuerpo, "portada": portada{ ..., asset->{ _id, url, metadata { dimensions } } }, "fotos": fotos[]{ ..., asset->{ _id, url, metadata { dimensions } } }
    },
    "seguros": *[_type == "seguro" && !(_id in path("drafts.**"))] | order(orden asc) {
      orden, titulo, descripcion, palabraWhatsApp, enlaceTipo, "foto": foto{ ..., asset->{ _id, url, metadata { dimensions } } }
    },
    "quitadas": *[_id == "ajustes"][0].quitadas,
    "orden": *[_id == "ajustes"][0].ordenWeb,
    "ajustes": *[_type == "ajustes" && _id == "ajustes"][0] {
      ..., "hero": heroFoto{ ..., asset->{ _id, url, metadata { dimensions } } }
    }
  }`;
  const r = await client.fetch(q);
  const splitText = (v: any): Record<string, string[]> => {
    const out: any = {};
    for (const l of ['es', 'en', 'fr', 'de', 'nl']) {
      const s = v?.[l];
      out[l] = Array.isArray(s) ? s : typeof s === 'string' ? s.split(/\r?\n+/).map((x: string) => x.trim()).filter(Boolean) : [];
    }
    return out;
  };
  const propiedades: Propiedad[] = (r.propiedades ?? []).map((p: any) => ({
    ...p,
    estado: p.estado ?? 'disponible',
    destacado: !!p.destacado,
    orden: p.orden ?? 99,
    caracteristicas: p.caracteristicas ?? [],
    tipoNegocio: p.tipoNegocio ?? null,
    precio: p.precio ?? null,
    superficie: p.superficie ?? null,
    dormitorios: p.dormitorios ?? null,
    banos: p.banos ?? null,
    subtipo: p.subtipo ?? null,
    energia: leerEnergia(p.energia),
    lomejor: splitText(p.lomejor),
    descripcion: splitText(p.descripcion),
    fotos: (p.fotos ?? []).map(foto).filter(Boolean),
    videos: leerVideos(p),
    tours: leerTours(p),
    fechaPublicacion: p.fechaPublicacion ?? '',
    ubicacion: p.ubicacion ?? null,
    planta: p.planta ?? null,
    ...zonaMapa({ ref: p.ref, lugar: p.lugar, municipio: p.municipio, ubicacion: p.ubicacion ?? null }),
  }));
  const articulos: Articulo[] = (r.articulos ?? []).map((a: any) => ({ ...a, cuerpo: splitText(a.cuerpo), portada: foto(a.portada), fotos: (a.fotos ?? []).map(foto) }));
  const seguros: Seguro[] = (r.seguros ?? []).map((s: any) => ({ ...s, foto: foto(s.foto) }));
  const aj = r.ajustes ?? {};
  const destacada = propiedades.find((p) => p.destacado && p.fotos.length);
  const ajustes: Ajustes = {
    ...(semillaAjustes as any),
    ...aj,
    telefonos: aj.telefonos ?? (semillaAjustes as any).telefonos,
    faq: aj.faq ?? (semillaAjustes as any).faq,
    avisoLegal: aj.avisoLegal ? String(aj.avisoLegal).split(/\r?\n+/).map((x: string) => x.trim()).filter(Boolean) : (semillaAjustes as any).avisoLegal,
    empresa: aj.empresa ?? (semillaAjustes as any).empresa,
    hero: foto(aj.hero) ?? destacada?.fotos[0] ?? null,
  };
  return { propiedades: ordenar(propiedades, r.orden), articulos: ordenarArts(articulos), seguros, ajustes, quitadas: r.quitadas ?? [], origen: 'sanity' };
}

/* ---------- Certificado energético ---------- */
const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
/** Normaliza el certificado. Sin datos = «en trámite» (es lo que hay que anunciar mientras no está). La letra antigua única vale para las dos escalas. */
export function leerEnergia(e: any): Propiedad['energia'] {
  const L = (x: any) => (typeof x === 'string' && LETRAS.includes(x.toUpperCase()) ? (x.toUpperCase() as any) : null);
  const n = (x: any) => (typeof x === 'number' && x >= 0 ? x : null);
  const letraConsumo = L(e?.letraConsumo) ?? L(e?.letra), letraEmisiones = L(e?.letraEmisiones) ?? L(e?.letra);
  const consumo = n(e?.consumo), emisiones = n(e?.emisiones);
  const hay = !!(letraConsumo || letraEmisiones || consumo || emisiones);
  const estado = e?.estado === 'exento' ? 'exento' : e?.estado === 'tramite' && !hay ? 'tramite' : hay ? 'certificado' : 'tramite';
  return { estado, letraConsumo, consumo, letraEmisiones, emisiones };
}

/* ---------- Vídeos ---------- */
/** Saca el id de un enlace de YouTube (watch, youtu.be, shorts, embed, live) o de Vimeo. */
export function videoDeEnlace(url: string, titulo = ''): Video | null {
  const u = (url || '').trim();
  const yt = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { tipo: 'youtube', id: yt[1], titulo };
  const vm = u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/)?(\d{6,})/i);
  if (vm) return { tipo: 'vimeo', id: vm[1], titulo };
  return null;
}
const enlaceSeguro = (url: unknown, titulo?: string) => (typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? ({ tipo: 'enlace', url: url.trim(), titulo: titulo ?? '' } as const) : null);

/* ---------- Tours 360 ---------- */
// Servicios que dejan incrustar sus tours. Si se añade uno, hay que ponerlo también en frame-src de public/_headers.
const INCRUSTAN = /^https:\/\/(my\.matterport\.com|kuula\.co|(www\.)?floorfy\.com|tour\.giraffe360\.com|app\.cloudpano\.com|(www\.)?momento360\.com|(www\.)?klapty\.com|(www\.)?theasys\.io)\//i;
function leerTours(p: any): Tour[] {
  const out: Tour[] = [];
  for (const v of [...(p.tour360 ? [{ _type: 'tourEnlace', url: p.tour360 }] : []), ...(p.tours ?? [])]) {
    if (v?._type === 'foto360' && v.foto) out.push({ tipo: 'foto', url: `/tours/${v.foto.split('/').pop().split('-')[0]}.jpg`, origen: `${v.foto}?w=4096&fit=max&fm=jpg&q=80`, mini: `${v.foto}?w=800&fit=max&auto=format`, titulo: v.titulo ?? '' });
    else {
      const e = enlaceSeguro(v?.url, v?.titulo);
      if (e) out.push(INCRUSTAN.test(e.url) ? { ...e, tipo: 'incrustado' } : e);
    }
  }
  return out;
}

function leerVideos(p: any): Video[] {
  const out: Video[] = [];
  for (const v of p.videos ?? []) {
    if (v?._type === 'videoEnlace') { const x = videoDeEnlace(v.url, v.titulo ?? '') ?? enlaceSeguro(v.url, v.titulo); if (x) out.push(x); }
    else if (v?._type === 'videoArchivo' && v.archivo?.url) out.push({ tipo: 'archivo', url: v.archivo.url, mime: v.archivo.mimeType || 'video/mp4', titulo: v.titulo ?? '' });
  }
  // El campo antiguo de un solo enlace, si existe y no está ya en la lista.
  const viejo = p.video ? videoDeEnlace(p.video) : null;
  if (viejo && !out.some((v) => 'id' in v && v.id === viejo.id)) out.unshift(viejo);
  return out;
}

function ordenar(ps: Propiedad[], aMano?: string[] | null): Propiedad[] {
  // Manda el orden puesto a mano en el panel («Ordenar la web»); lo recién subido sale delante hasta que lo coloquen.
  // Mientras no haya orden a mano: destacadas por su orden y el resto por precio descendente. Las vendidas, siempre al final.
  // El panel enseña este mismo orden (studio/components/ordenWeb.ts): si cambia aquí, cambia allí.
  const sitio = new Map((aMano ?? []).map((id, i) => [id, i]));
  return [...ps].sort((a, b) => {
    const ea = a.estado === 'vendido' ? 1 : 0, eb = b.estado === 'vendido' ? 1 : 0;
    if (ea !== eb) return ea - eb;
    if (sitio.size) return (sitio.get(a.id ?? '') ?? -1) - (sitio.get(b.id ?? '') ?? -1) || b.fechaPublicacion.localeCompare(a.fechaPublicacion);
    if (a.destacado !== b.destacado) return a.destacado ? -1 : 1;
    if (a.destacado && b.destacado) return a.orden - b.orden;
    return (b.precio ?? 0) - (a.precio ?? 0);
  });
}
function ordenarArts(as: Articulo[]): Articulo[] {
  return [...as].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
}

/* ---------- Ayudas de consulta ---------- */
// Los artículos por idioma están escritos pero guardados hasta que Rafa lo diga (28/12/2026). Para sacarlos: true.
const ARTS_IDIOMA: boolean = false;
/** Artículos de un idioma: los comunes y los escritos solo para él (Rafa, 28/12/2026), con el más nuevo primero. */
export function articulosDe(c: Contenido, lang: Lang): Articulo[] {
  return ordenarArts([...(artsIdioma as unknown as Articulo[]).filter((a) => ARTS_IDIOMA && a.idioma === lang), ...c.articulos]);
}
export function enVenta(c: Contenido): Propiedad[] {
  return c.propiedades.filter((p) => p.operacion === 'venta' && p.estado !== 'vendido');
}
export function enAlquiler(c: Contenido): Propiedad[] {
  return c.propiedades.filter((p) => p.operacion === 'alquiler' && p.estado !== 'vendido');
}
export function destacadas(c: Contenido, n = 7): Propiedad[] {
  const d = enVenta(c).filter((p) => p.destacado);
  return (d.length ? d : enVenta(c)).slice(0, n);
}
export function municipios(ps: Propiedad[]): { nombre: string; n: number }[] {
  const m = new Map<string, number>();
  for (const p of ps) m.set(p.municipio, (m.get(p.municipio) ?? 0) + 1);
  return [...m.entries()].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
}
