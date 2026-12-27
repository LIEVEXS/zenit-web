import {defineField, defineType} from 'sanity'
import {RECORTE} from './comunes'
import {CogIcon} from '@sanity/icons/Cog'

export const ajustes = defineType({
  name: 'ajustes',
  title: 'Configuración de la web',
  type: 'document',
  icon: CogIcon,
  groups: [
    {name: 'contacto', title: 'Contacto', default: true},
    {name: 'textos', title: 'Textos'},
    {name: 'faq', title: 'Preguntas frecuentes'},
    {name: 'legal', title: 'Empresa y aviso legal'},
  ],
  fields: [
    defineField({name: 'nombre', title: 'Nombre', type: 'string', group: 'contacto', initialValue: 'Inmobiliaria Zenit', validation: (Rule) => Rule.required()}),
    defineField({name: 'telefonos', title: 'Teléfonos', type: 'array', group: 'contacto', of: [{type: 'string'}], description: 'El primero es el principal. Formato: 644 340 223', validation: (Rule) => Rule.required().min(1)}),
    defineField({name: 'whatsapp', title: 'WhatsApp de la oficina', type: 'string', group: 'contacto', description: 'Con prefijo y sin espacios: 34644340223', validation: (Rule) => Rule.required().regex(/^\d{9,15}$/).error('Solo números, con el 34 delante')}),
    defineField({name: 'email', title: 'Correo electrónico', type: 'string', group: 'contacto', validation: (Rule) => Rule.required().email()}),
    defineField({name: 'localidad', title: 'Localidad', type: 'string', group: 'contacto', initialValue: 'Sanxenxo (Pontevedra)'}),
    defineField({name: 'direccion', title: 'Dirección de la oficina', type: 'string', group: 'contacto', description: 'Calle y número. Sale en Contacto y en Google.'}),
    defineField({name: 'horario', title: 'Horario', type: 'string', group: 'contacto', description: 'Por ejemplo: Lunes a viernes 10:00–14:00 y 16:30–19:30'}),
    defineField({name: 'segurosNombre', title: 'Seguros: nombre de contacto', type: 'string', group: 'contacto', initialValue: 'Rosa Telmo'}),
    defineField({name: 'segurosWhatsapp', title: 'Seguros: WhatsApp', type: 'string', group: 'contacto', description: 'Con prefijo y sin espacios: 34696994676', validation: (Rule) => Rule.required().regex(/^\d{9,15}$/)}),
    defineField({name: 'heroFoto', title: 'Foto grande de la portada', type: 'image', group: 'textos', options: {hotspot: RECORTE}, description: 'Si se deja vacía se usa la primera foto de la primera propiedad destacada.'}),
    defineField({name: 'sobre', title: 'Sobre Zenit', type: 'textoLargoML', group: 'textos', description: 'Párrafo de presentación (Contacto y portada).'}),
    defineField({name: 'metaDescripcion', title: 'Descripción para Google', type: 'textoLargoML', group: 'textos', description: 'Unas 150 letras. Es el texto que Google muestra bajo el nombre de la web.'}),
    defineField({
      name: 'faq', title: 'Preguntas frecuentes', type: 'array', group: 'faq',
      of: [{
        type: 'object', name: 'pregunta',
        fields: [defineField({name: 'pregunta', title: 'Pregunta', type: 'textoML'}), defineField({name: 'respuesta', title: 'Respuesta', type: 'textoLargoML'})],
        preview: {select: {title: 'pregunta.es', subtitle: 'respuesta.es'}},
      }],
    }),
    defineField({
      name: 'empresa', title: 'Datos de la empresa', type: 'object', group: 'legal', description: 'Para el aviso legal. Hasta que se rellenen, el aviso legal muestra los huecos en naranja.',
      fields: [
        defineField({name: 'nombreFiscal', title: 'Nombre o razón social', type: 'string'}),
        defineField({name: 'cif', title: 'NIF / CIF', type: 'string'}),
        defineField({name: 'direccionFiscal', title: 'Dirección fiscal', type: 'string'}),
      ],
    }),
    defineField({name: 'avisoLegal', title: 'Aviso legal', type: 'text', group: 'legal', rows: 30, description: 'Un párrafo por línea. Las líneas que empiezan por "1.-", "2.-"… son títulos.'}),
    // Los escriben los paneles (components/enAjustes.ts), no se rellenan a mano.
    defineField({name: 'ordenWeb', title: 'Orden de los inmuebles', type: 'array', of: [{type: 'string'}], group: 'contacto', hidden: true}),
    defineField({name: 'quitadas', title: 'Características borradas de la lista', type: 'array', of: [{type: 'string'}], group: 'contacto', hidden: true}),
    // Lo escribe la pantalla «Visitas» (components/Visitas.tsx). Solo días y horas: los datos de los clientes no están aquí.
    defineField({
      name: 'visitas', title: 'Horario de visitas', type: 'object', group: 'contacto', hidden: true,
      fields: [
        defineField({name: 'ejemplo', title: 'Es de ejemplo', type: 'boolean'}),
        defineField({name: 'duracion', title: 'Minutos por visita', type: 'number'}),
        defineField({name: 'antelacion', title: 'Horas de antelación', type: 'number'}),
        defineField({name: 'dias', title: 'Días vista', type: 'number'}),
        defineField({name: 'cerrados', title: 'Días cerrados', type: 'array', of: [{type: 'date'}]}),
        defineField({name: 'semana', title: 'Horas de cada día', type: 'array', of: [{type: 'object', name: 'dia', fields: [{name: 'dia', title: 'Día', type: 'number'}, {name: 'horas', title: 'Horas', type: 'array', of: [{type: 'string'}]}]}]}),
      ],
    }),
  ],
  preview: {prepare: () => ({title: 'Ajustes de la web'})},
})
