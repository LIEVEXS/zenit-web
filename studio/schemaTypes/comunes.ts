import {defineField, defineType} from 'sanity'

// Textos en varios idiomas. El español es obligatorio; el resto es opcional y va en una pestaña plegada.
// Si una traducción está vacía, la web muestra el texto en español.
export const IDIOMAS = [
  {code: 'es', title: 'Español'},
  {code: 'en', title: 'Inglés'},
  {code: 'fr', title: 'Francés'},
  {code: 'de', title: 'Alemán'},
  {code: 'nl', title: 'Neerlandés'},
] as const

// Ejemplos que enseña Sanity al recortar una foto (los suyos salen en inglés).
export const RECORTE = {previews: [{title: 'Vertical', aspectRatio: 3 / 4}, {title: 'Cuadrada', aspectRatio: 1}, {title: 'Horizontal', aspectRatio: 16 / 9}, {title: 'Panorámica', aspectRatio: 4}]}

const traducciones = {name: 'trad', title: 'Traducciones (opcional)', options: {collapsible: true, collapsed: true}}

function camposML(tipo: 'string' | 'text', descripcion?: string) {
  return IDIOMAS.map((l) =>
    defineField({
      name: l.code,
      title: l.title,
      type: tipo,
      description: l.code === 'es' ? descripcion : undefined,
      rows: tipo === 'text' ? 6 : undefined,
      fieldset: l.code === 'es' ? undefined : 'trad',
      validation: l.code === 'es' ? (Rule) => Rule.required().error('El texto en español es obligatorio') : undefined,
    }),
  )
}

export const textoML = defineType({
  name: 'textoML',
  title: 'Texto',
  type: 'object',
  fieldsets: [traducciones],
  fields: camposML('string'),
  preview: {select: {title: 'es'}},
})

export const textoLargoML = defineType({
  name: 'textoLargoML',
  title: 'Texto largo',
  type: 'object',
  fieldsets: [traducciones],
  fields: camposML('text', 'Un párrafo por línea. Para un subtítulo, empieza la línea con "# ".'),
  preview: {select: {title: 'es'}},
})

export const listaML = defineType({
  name: 'listaML',
  title: 'Lista',
  type: 'object',
  fieldsets: [traducciones],
  fields: IDIOMAS.map((l) =>
    defineField({
      name: l.code,
      title: l.title,
      type: 'array',
      of: [{type: 'string'}],
      fieldset: l.code === 'es' ? undefined : 'trad',
      validation: (Rule) => Rule.max(4).warning('Con tres puntos se lee mejor'),
    }),
  ),
})

export const comunes = [textoML, textoLargoML, listaML]
