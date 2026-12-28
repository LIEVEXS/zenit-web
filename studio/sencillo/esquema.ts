import type {SchemaTypeDefinition} from 'sanity'
import {comunes} from '../schemaTypes/comunes'
import {propiedad} from '../schemaTypes/propiedad'

// Ficha corta para la oficina: los mismos datos que la ficha completa, pero enseñando solo lo imprescindible.
// Lo que no se enseña (traducciones, textos comerciales, portada…) se conserva tal cual: solo se oculta.
type Campo = {name: string; [k: string]: any}

const tipoEs =
  (...tipos: string[]) =>
  ({document}: {document?: any}) =>
    !tipos.includes(document?.tipo)

// En este orden salen en la pantalla.
const VISIBLES: Record<string, Partial<Campo>> = {
  subtipo: {title: '¿Qué es exactamente?', description: 'Es lo que se lee en la web. Si no está en la lista, no marques nada.'},
  fotos: {},
  videos: {title: 'Vídeos (opcional)', description: 'Pulsa «Añadir» y pega un enlace (YouTube, Vimeo…) o sube un vídeo corto del móvil.'},
  tours: {title: 'Tours 360° (opcional)', description: 'Pulsa «Añadir» y pega el enlace del tour (Matterport, Kuula, Floorfy…) o sube una foto 360.'},
  titulo: {title: 'Título del anuncio', description: 'Corto: "Piso en Portonovo, luminoso y con terraza"'},
  operacion: {title: '¿Se vende o se alquila?'},
  precio: {title: 'Precio (€)', description: 'Solo el número, sin puntos: 365000. Si lo dejas vacío, la web pone "Consultar precio".'},
  ocultarPrecio: {},
  municipio: {title: 'Municipio'},
  lugar: {title: 'Zona', description: 'Portonovo, A Lanzada, Bordóns…'},
  ubicacion: {},
  planta: {title: 'Planta'},
  superficie: {title: 'Metros construidos', hidden: ({document}: any) => document?.tipo === 'solar'},
  superficieParcela: {title: 'Metros de terreno', hidden: tipoEs('casa', 'solar', 'negocio')},
  dormitorios: {title: 'Dormitorios', description: undefined, hidden: tipoEs('piso', 'casa', 'negocio')},
  banos: {title: 'Baños', hidden: ({document}: any) => document?.tipo === 'solar'},
  anoConstruccion: {title: 'Año de construcción (opcional)', description: 'Si lo dejas vacío, no sale nada en la web.'},
  caracteristicas: {title: 'Marca lo que tenga', description: 'Si falta algo, escríbelo en el recuadro y pulsa Añadir.'},
  garaje: {},
  trastero: {},
  alturas: {},
  descripcion: {title: 'Descripción de la propiedad', description: 'Cuenta cómo es: distribución, estado, qué hay cerca…'},
  energia: {title: 'Certificado energético', description: 'La letra y el número de la etiqueta.'},
  destacado: {title: 'Destacado en la portada', description: 'Sale en la primera página de la web. Caben hasta 7.'},
  ref: {title: 'Referencia', description: 'Se pone sola, no hace falta tocarla.'},
}

function fichaCorta(tipo: any): any {
  const campos: Campo[] = tipo.fields
  const limpio = ({group: _g, fieldset: _f, ...c}: Campo) => c
  const vistos = Object.entries(VISIBLES).map(([name, cambios]) => ({...limpio(campos.find((c) => c.name === name)!), ...cambios}))
  const ocultos = campos.filter((c) => !(c.name in VISIBLES)).map((c) => ({...limpio(c), hidden: true}))
  const {groups: _groups, fieldsets: _fieldsets, ...resto} = tipo
  return {...resto, title: 'Inmueble', fields: [...vistos, ...ocultos]}
}

// Los textos en varios idiomas enseñan solo el español.
function soloEspanol(tipo: any): any {
  if (!tipo.fields?.some((c: Campo) => c.name === 'es')) return tipo
  return {
    ...tipo,
    fieldsets: undefined,
    fields: tipo.fields.map(({fieldset: _f, ...c}: Campo) => (c.name === 'es' ? {...c, title: 'Texto', description: undefined} : {...c, hidden: true})),
  }
}

export const esquemaSencillo: SchemaTypeDefinition[] = [...(comunes as any[]).map(soloEspanol), fichaCorta(propiedad)]
