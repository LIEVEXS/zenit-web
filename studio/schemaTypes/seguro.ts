import {defineField, defineType} from 'sanity'
import {RECORTE} from './comunes'
import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {TIPOS} from './propiedad'

export const seguro = defineType({
  name: 'seguro',
  title: 'Tipo de seguro',
  type: 'document',
  icon: CheckmarkCircleIcon,
  fields: [
    defineField({name: 'titulo', title: 'Nombre', type: 'textoML', validation: (Rule) => Rule.required()}),
    defineField({name: 'descripcion', title: 'Descripción corta', type: 'textoML', validation: (Rule) => Rule.required()}),
    defineField({name: 'foto', title: 'Foto', type: 'image', options: {hotspot: RECORTE}, description: 'Mejor una foto de una propiedad de la cartera relacionada con este seguro.'}),
    defineField({
      name: 'palabraWhatsApp', title: 'Palabra para el mensaje de WhatsApp', type: 'textoML',
      description: 'Se usa así: "Hola Rosa, quería información sobre un seguro de [palabra]". Ejemplo: "coche o moto".',
      validation: (Rule) => Rule.required(),
    }),
    defineField({name: 'enlaceTipo', title: 'Propiedades relacionadas', type: 'string', initialValue: 'piso', description: 'El enlace "Ver…" de la tarjeta lleva a este tipo de propiedades.', options: {list: TIPOS}}),
    defineField({name: 'orden', title: 'Orden', type: 'number', initialValue: 10}),
  ],
  orderings: [{title: 'Orden', name: 'orden', by: [{field: 'orden', direction: 'asc'}]}],
  preview: {select: {title: 'titulo.es', subtitle: 'descripcion.es', media: 'foto'}},
})
