import {defineField, defineType} from 'sanity'
import {RECORTE} from './comunes'
import {DocumentTextIcon} from '@sanity/icons/DocumentText'

export const articulo = defineType({
  name: 'articulo',
  title: 'Artículo del blog',
  type: 'document',
  icon: DocumentTextIcon,
  fields: [
    defineField({name: 'titulo', title: 'Título', type: 'textoML', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'slug', title: 'Dirección (URL)', type: 'slug', description: 'Se genera del título con el botón "Generar". Mejor no cambiarla una vez publicado.',
      options: {source: 'titulo.es', maxLength: 80}, validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'categoria', title: 'Categoría', type: 'string', initialValue: 'comprar',
      options: {list: [{value: 'comprar', title: 'Comprar'}, {value: 'vender', title: 'Vender'}, {value: 'zona', title: 'La zona'}, {value: 'seguros', title: 'Seguros'}, {value: 'noticias', title: 'Noticias de Zenit'}], layout: 'radio', direction: 'horizontal'},
    }),
    defineField({name: 'fecha', title: 'Fecha', type: 'date', initialValue: () => new Date().toISOString().slice(0, 10), validation: (Rule) => Rule.required()}),
    defineField({name: 'portada', title: 'Foto de portada', type: 'image', options: {hotspot: RECORTE}}),
    defineField({name: 'extracto', title: 'Resumen', type: 'textoLargoML', description: 'Una o dos frases para el listado y para Google.', validation: (Rule) => Rule.required()}),
    defineField({name: 'cuerpo', title: 'Texto del artículo', type: 'textoLargoML', description: 'Un párrafo por línea. Para un subtítulo, empieza la línea con "# ".', validation: (Rule) => Rule.required()}),
    defineField({name: 'fotos', title: 'Fotos dentro del texto', type: 'array', of: [{type: 'image', options: {hotspot: RECORTE}}], description: 'Opcional. En el texto, una línea «[1] Pie de la foto» pone ahí la primera; «[2] …», la segunda.'}),
    defineField({name: 'lectura', title: 'Tiempo de lectura', type: 'textoML', description: 'Por ejemplo "4 min"', initialValue: {es: '4 min', en: '4 min', fr: '4 min', de: '4 Min.', nl: '4 min'}}),
  ],
  orderings: [{title: 'Más recientes', name: 'fecha', by: [{field: 'fecha', direction: 'desc'}]}],
  preview: {select: {title: 'titulo.es', subtitle: 'fecha', media: 'portada'}},
})
