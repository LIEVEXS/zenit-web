import {defineField, defineType} from 'sanity'
import {HomeIcon} from '@sanity/icons/Home'
import {apiVersion} from '../env'

export const TIPOS = [
  {value: 'piso', title: 'Piso'},
  {value: 'casa', title: 'Casa'},
  {value: 'local', title: 'Local'},
  {value: 'negocio', title: 'Negocio'},
  {value: 'solar', title: 'Solar / terreno'},
]
export const PREFIJO: Record<string, string> = {piso: 'P', casa: 'C', local: 'L', negocio: 'N', solar: 'S'}

export const CARACTERISTICAS = [
  {value: 'garaje', title: 'Garaje'},
  {value: 'trastero', title: 'Trastero'},
  {value: 'terraza', title: 'Terraza'},
  {value: 'jardin', title: 'Jardín'},
  {value: 'piscina', title: 'Piscina'},
  {value: 'vistas', title: 'Vistas'},
  {value: 'primeraLinea', title: 'Primera línea de playa'},
  {value: 'amueblado', title: 'Amueblado'},
  {value: 'luminoso', title: 'Luminoso'},
  {value: 'exterior', title: 'Exterior'},
  {value: 'ascensor', title: 'Ascensor'},
  {value: 'calefaccion', title: 'Calefacción'},
  {value: 'aireAcondicionado', title: 'Aire acondicionado'},
  {value: 'chimenea', title: 'Chimenea'},
  {value: 'licenciaTuristica', title: 'Licencia turística / alquiler vacacional'},
  {value: 'almacen', title: 'Almacén'},
  {value: 'acondicionado', title: 'Acondicionado'},
  {value: 'accesible', title: 'Accesible'},
  {value: 'salidaHumos', title: 'Salida de humos'},
  {value: 'admiteAnimales', title: 'Admite animales'},
]

export const MUNICIPIOS = [
  'Sanxenxo', 'O Grove', 'Meaño', 'Meis', 'Cambados', 'Poio', 'Pontevedra', 'Ribadumia', 'Vilanova de Arousa', 'Vilagarcía de Arousa',
  'A Illa de Arousa', 'Catoira', 'Caldas de Reis', 'Portas', 'Barro', 'Marín', 'Bueu', 'Cangas', 'Moaña', 'Vigo', 'Pontecesures', 'Valga',
  'Teo', 'Santiago de Compostela', 'Padrón', 'Baiona', 'Nigrán', 'Tui', 'A Estrada', 'Lalín', 'Silleda', 'Otro',
]

export const propiedad = defineType({
  name: 'propiedad',
  title: 'Propiedad',
  type: 'document',
  icon: HomeIcon,
  groups: [
    {name: 'basico', title: 'Datos', default: true},
    {name: 'textos', title: 'Textos del anuncio'},
    {name: 'fotos', title: 'Fotos'},
    {name: 'web', title: 'Web'},
  ],
  fields: [
    defineField({
      name: 'ref', title: 'Referencia', type: 'string', group: 'basico',
      description: 'Se rellena sola al crear la propiedad (P = piso, C = casa, L = local, N = negocio, S = solar). Tiene que ser única.',
      validation: (Rule) =>
        Rule.required()
          .regex(/^[PCLNS]\d{6}$/, {name: 'referencia', invert: false})
          .error('Formato: una letra (P, C, L, N o S) y seis cifras, por ejemplo P000348')
          .custom(async (ref, context) => {
            if (!ref) return true
            const client = context.getClient({apiVersion})
            const id = (context.document?._id || '').replace(/^drafts\./, '')
            const n = await client.fetch<number>('count(*[_type == "propiedad" && ref == $ref && !(_id in [$id, "drafts." + $id])])', {ref, id})
            return n > 0 ? 'Ya hay otra propiedad con esta referencia' : true
          }),
    }),
    defineField({name: 'tipo', title: 'Tipo', type: 'string', group: 'basico', options: {list: TIPOS, layout: 'radio', direction: 'horizontal'}, validation: (Rule) => Rule.required()}),
    defineField({name: 'operacion', title: 'Operación', type: 'string', group: 'basico', initialValue: 'venta', options: {list: [{value: 'venta', title: 'Venta'}, {value: 'alquiler', title: 'Alquiler'}], layout: 'radio', direction: 'horizontal'}}),
    defineField({
      name: 'estado', title: 'Estado', type: 'string', group: 'basico', initialValue: 'disponible',
      description: 'Vendido: desaparece de los listados y la ficha muestra "Vendido". Reservado: sigue visible.',
      options: {list: [{value: 'disponible', title: 'Disponible'}, {value: 'reservado', title: 'Reservado'}, {value: 'vendido', title: 'Vendido / alquilado'}], layout: 'radio', direction: 'horizontal'},
    }),
    defineField({name: 'precio', title: 'Precio (€)', type: 'number', group: 'basico', description: 'Solo el número, sin puntos: 365000. Vacío = "Consultar precio".', validation: (Rule) => Rule.min(0)}),
    defineField({name: 'lugar', title: 'Zona o parroquia', type: 'string', group: 'basico', description: 'Lo que ve el cliente: Portonovo, A Lanzada, Bordóns, Rúa de Madrid…', validation: (Rule) => Rule.required()}),
    defineField({name: 'municipio', title: 'Municipio', type: 'string', group: 'basico', initialValue: 'Sanxenxo', options: {list: MUNICIPIOS}, validation: (Rule) => Rule.required()}),
    defineField({name: 'provincia', title: 'Provincia', type: 'string', group: 'basico', initialValue: 'Pontevedra', options: {list: ['Pontevedra', 'A Coruña', 'Lugo', 'Ourense']}}),
    defineField({
      name: 'ubicacion', title: 'Ubicación en el mapa (opcional)', type: 'object', group: 'basico', options: {collapsible: true, collapsed: true},
      description: 'La web nunca enseña el punto exacto: lo mueve unos cientos de metros y dibuja un círculo de zona. Si se deja vacío, usa la zona o el municipio. Para sacar las coordenadas: Google Maps, clic derecho sobre el sitio y copiar los dos números.',
      fields: [
        defineField({name: 'lat', title: 'Latitud (p. ej. 42.401)', type: 'number', validation: (Rule) => Rule.min(41).max(44)}),
        defineField({name: 'lng', title: 'Longitud (p. ej. -8.806)', type: 'number', validation: (Rule) => Rule.min(-10).max(-6)}),
      ],
    }),
    defineField({name: 'superficie', title: 'Superficie construida (m²)', type: 'number', group: 'basico'}),
    defineField({name: 'superficieParcela', title: 'Superficie del terreno (m²)', type: 'number', group: 'basico'}),
    defineField({name: 'dormitorios', title: 'Dormitorios', type: 'number', group: 'basico', description: 'En un hotel o negocio: número de habitaciones'}),
    defineField({name: 'banos', title: 'Baños', type: 'number', group: 'basico'}),
    defineField({name: 'caracteristicas', title: 'Características', type: 'array', group: 'basico', of: [{type: 'string'}], options: {list: CARACTERISTICAS, layout: 'grid'}}),
    defineField({name: 'tipoNegocio', title: 'Tipo de negocio', type: 'string', group: 'basico', description: 'Hotel, Restaurante, Nave, Cafetería…', hidden: ({document}) => document?.tipo !== 'negocio'}),
    defineField({
      name: 'energia', title: 'Certificado energético', type: 'object', group: 'basico', options: {collapsible: true, collapsed: true},
      fields: [
        defineField({name: 'letra', title: 'Letra', type: 'string', options: {list: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], layout: 'radio', direction: 'horizontal'}}),
        defineField({name: 'consumo', title: 'Consumo (kWh/m²·año)', type: 'number'}),
        defineField({name: 'emisiones', title: 'Emisiones (kg CO₂/m²·año)', type: 'number'}),
      ],
    }),
    defineField({name: 'titulo', title: 'Título', type: 'textoML', group: 'textos', description: 'Corto y literal: "Ático en primera línea Playa de Silgar, Sanxenxo"', validation: (Rule) => Rule.required()}),
    defineField({name: 'gancho', title: 'Titular comercial', type: 'textoML', group: 'textos', description: 'Es lo primero que se lee en el listado: "Primera línea de Silgar: la playa desde tu terraza". Si se deja vacío se usa el título.'}),
    defineField({name: 'entradilla', title: 'Entradilla', type: 'textoLargoML', group: 'textos', description: 'Dos o tres frases que cuenten por qué merece la pena esta propiedad.'}),
    defineField({name: 'lomejor', title: 'Lo mejor (3 puntos)', type: 'listaML', group: 'textos', description: 'Tres ventajas concretas, una por línea: "Garaje y trastero en el edificio".'}),
    defineField({name: 'descripcion', title: 'Descripción completa', type: 'textoLargoML', group: 'textos', description: 'Los detalles: distribución, superficies, situación… Un párrafo por línea.', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'fotos', title: 'Fotos', type: 'array', group: 'fotos',
      description: 'Arrastra aquí todas las fotos de golpe (se pueden seleccionar varias). La primera es la portada; para cambiar el orden, arrastra.',
      of: [{type: 'image', options: {hotspot: true}}],
      validation: (Rule) => Rule.max(100),
    }),
    defineField({name: 'publicado', title: 'Publicado en la web', type: 'boolean', group: 'basico', initialValue: true, description: 'Como en el panel antiguo: No = la propiedad se guarda pero no sale en la web. Se puede volver a publicar cuando se quiera.'}),
    defineField({name: 'destacado', title: 'Destacar en portada', type: 'boolean', group: 'web', initialValue: false, description: 'En la portada salen hasta 7 destacadas, por el orden de abajo.'}),
    defineField({name: 'orden', title: 'Orden en portada', type: 'number', group: 'web', initialValue: 99, description: '1 = la primera'}),
    defineField({name: 'fechaPublicacion', title: 'Fecha de publicación', type: 'date', group: 'web', initialValue: () => new Date().toISOString().slice(0, 10)}),
    defineField({name: 'urlAnterior', title: 'URL en la web antigua', type: 'string', group: 'web', readOnly: true, description: 'Solo para redirigir los enlaces antiguos. No tocar.'}),
  ],
  orderings: [
    {title: 'Más recientes', name: 'fecha', by: [{field: 'fechaPublicacion', direction: 'desc'}]},
    {title: 'Precio (mayor a menor)', name: 'precio', by: [{field: 'precio', direction: 'desc'}]},
    {title: 'Referencia', name: 'ref', by: [{field: 'ref', direction: 'asc'}]},
  ],
  preview: {
    select: {ref: 'ref', gancho: 'gancho.es', titulo: 'titulo.es', precio: 'precio', estado: 'estado', media: 'fotos.0', lugar: 'lugar'},
    prepare({ref, gancho, titulo, precio, estado, media, lugar}) {
      const p = precio ? String(precio).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €' : 'Consultar'
      const e = estado === 'vendido' ? ' · VENDIDO' : estado === 'reservado' ? ' · Reservado' : ''
      return {title: `${ref || '—'} · ${gancho || titulo || 'Sin título'}`, subtitle: `${p} · ${lugar || ''}${e}`, media}
    },
  },
})
