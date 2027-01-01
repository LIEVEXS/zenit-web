// Modelo de contenido de la web. Es el mismo tanto si los datos vienen del panel (Sanity) como de los datos semilla locales.
export const LANGS = ['es', 'en', 'fr', 'de', 'nl'] as const;
export type Lang = (typeof LANGS)[number];
export type ML = Record<Lang, string>;
export type MLList = Record<Lang, string[]>;

export type Tipo = 'piso' | 'casa' | 'local' | 'negocio' | 'solar';
export const TIPOS: Tipo[] = ['piso', 'casa', 'local', 'negocio', 'solar'];
/** Segmento de URL por tipo (igual en todos los idiomas para que las URLs sean estables). */
export const TIPO_SLUG: Record<Tipo, string> = { piso: 'pisos', casa: 'casas', local: 'locales', negocio: 'negocios', solar: 'solares' };

export interface Foto {
  /** URL para tarjetas y galería en móvil (~800 px de ancho) */
  src: string;
  /** URL grande (~1600 px) */
  big: string;
  w: number;
  h: number;
}

/** Vídeo de una ficha: enlace de YouTube/Vimeo (se incrusta al pulsar) o archivo subido al panel. */
export type Video =
  | { tipo: 'youtube'; id: string; titulo: string }
  | { tipo: 'vimeo'; id: string; titulo: string }
  | { tipo: 'archivo'; url: string; mime: string; titulo: string }
  /** Vídeo de otra web: se abre aparte. */
  | { tipo: 'enlace'; url: string; titulo: string };

/** Tour 360: foto 360 subida al panel, enlace que se incrusta o enlace que se abre aparte. */
export type Tour =
  | { tipo: 'foto'; url: string; origen: string; mini: string; titulo: string }
  | { tipo: 'incrustado'; url: string; titulo: string }
  | { tipo: 'enlace'; url: string; titulo: string };

/** Garaje o trastero que va con el inmueble. Todo opcional: solo se enseña lo que esté puesto. */
export interface Anejo { plazas?: number | null; metros?: number | null; cerrado?: string | null; planta?: string | null; precio?: number | null }

export interface Propiedad {
  /** Identificador interno del panel, para el orden puesto a mano. */
  id?: string;
  ref: string;
  tipo: Tipo;
  operacion: 'venta' | 'alquiler';
  estado: 'disponible' | 'reservado' | 'vendido';
  destacado: boolean;
  orden: number;
  titulo: ML;
  gancho: ML;
  entradilla: ML;
  lomejor: MLList;
  descripcion: MLList;
  lugar: string;
  municipio: string;
  provincia: string;
  precio: number | null;
  superficie: number | null;
  superficieParcela?: number | null;
  dormitorios: number | null;
  banos: number | null;
  /** Opcional: si no está, la ficha no dice nada. */
  anoConstruccion?: number | null;
  caracteristicas: string[];
  tipoNegocio: string | null;
  /** Tipología fina del panel (atico, duplex, chalet…); el filtro y las URLs siguen usando `tipo`. */
  subtipo?: string | null;
  /** Certificado energético: estado y, si está certificado, letra y valor de consumo y de emisiones. */
  energia: Energia | null;
  fotos: Foto[];
  videos: Video[];
  tours: Tour[];
  garaje?: Anejo | null;
  trastero?: Anejo | null;
  /** Solo solares edificables. */
  alturas?: number | null;
  urlAnterior?: string | null;
  fechaPublicacion: string;
  /** Planta del piso o local, tal como se lee: «Bajo», «3.ª planta»… */
  planta?: string | null;
  /** Centro del círculo de zona que calcula el panel (ya desplazado al azar). La dirección exacta no sale nunca del panel. */
  ubicacion?: { lat: number; lng: number } | null;
  /** Radio en metros del círculo del mapa: 250 si la oficina ha puesto la dirección; si solo se sabe la zona, el de lib/geo.ts. */
  radio: number;
  /** Centro del círculo del mapa. Nunca es la casa. */
  coords: [number, number] | null;
}

export type LetraCEE = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export interface Energia {
  estado: 'certificado' | 'tramite' | 'exento';
  letraConsumo: LetraCEE | null;
  consumo: number | null;
  letraEmisiones: LetraCEE | null;
  emisiones: number | null;
}

export interface Articulo {
  slug: string;
  categoria: string;
  fecha: string;
  lectura: ML;
  titulo: ML;
  extracto: ML;
  /** Fotos dentro del texto: la línea «[1] pie» pinta la primera. */
  fotos?: (Foto | null)[];
  /** Párrafos; una línea que empieza por "# " es un subtítulo. */
  cuerpo: MLList;
  portada: Foto | null;
  /** Artículo escrito solo para un idioma: no sale en los demás. */
  idioma?: Lang;
}

export interface Seguro {
  orden: number;
  titulo: ML;
  descripcion: ML;
  palabraWhatsApp: ML;
  enlaceTipo: Tipo;
  foto: Foto | null;
}

export interface Ajustes {
  nombre: string;
  telefonos: string[];
  whatsapp: string;
  email: string;
  localidad: string;
  direccion: string;
  horario: string;
  segurosNombre: string;
  segurosWhatsapp: string;
  faq: { pregunta: ML; respuesta: ML }[];
  sobre: ML;
  metaDescripcion: ML;
  avisoLegal: string[];
  empresa: { nombreFiscal: string; cif: string; direccionFiscal: string };
  hero: Foto | null;
}

export interface Contenido {
  propiedades: Propiedad[];
  articulos: Articulo[];
  seguros: Seguro[];
  ajustes: Ajustes;
  /** Características borradas de la lista en el panel: no se enseña su «No». */
  quitadas: string[];
  /** 'sanity' si los datos vienen del panel, 'semilla' si vienen de los JSON locales */
  origen: 'sanity' | 'semilla';
}
