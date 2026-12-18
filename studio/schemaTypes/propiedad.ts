import {defineArrayMember, defineField, defineType} from 'sanity'
import {HomeIcon} from '@sanity/icons/Home'
import {LinkIcon} from '@sanity/icons/Link'
import {PlayIcon} from '@sanity/icons/Play'
import {apiVersion} from '../env'

export const TIPOS = [
  {value: 'piso', title: 'Piso'},
  {value: 'casa', title: 'Casa'},
  {value: 'local', title: 'Local'},
  {value: 'negocio', title: 'Negocio'},
  {value: 'solar', title: 'Solar / terreno'},
]
export const PREFIJO: Record<string, string> = {piso: 'P', casa: 'C', local: 'L', negocio: 'N', solar: 'S'}

// Las primeras, en el mismo orden que los Sí/No del panel antiguo (garaje, terraza, amueblado, animales, vistas, piscina, playa, vacacional).
export const CARACTERISTICAS = [
  {value: 'garaje', title: 'Garaje'},
  {value: 'terraza', title: 'Terraza'},
  {value: 'amueblado', title: 'Amueblado'},
  {value: 'admiteAnimales', title: 'Admite animales'},
  {value: 'vistas', title: 'Vistas'},
  {value: 'piscina', title: 'Piscina'},
  {value: 'primeraLinea', title: 'Primera línea de playa'},
  {value: 'licenciaTuristica', title: 'Licencia turística / alquiler vacacional'},
  {value: 'trastero', title: 'Trastero'},
  {value: 'jardin', title: 'Jardín'},
  {value: 'ascensor', title: 'Ascensor'},
  {value: 'luminoso', title: 'Luminoso'},
  {value: 'exterior', title: 'Exterior'},
  {value: 'calefaccion', title: 'Calefacción'},
  {value: 'aireAcondicionado', title: 'Aire acondicionado'},
  {value: 'chimenea', title: 'Chimenea'},
  {value: 'almacen', title: 'Almacén'},
  {value: 'acondicionado', title: 'Acondicionado'},
  {value: 'accesible', title: 'Accesible'},
  {value: 'salidaHumos', title: 'Salida de humos'},
]

export const MUNICIPIOS = [
  'Sanxenxo', 'O Grove', 'Meaño', 'Meis', 'Cambados', 'Poio', 'Pontevedra', 'Ribadumia', 'Vilanova de Arousa', 'Vilagarcía de Arousa',
  'A Illa de Arousa', 'Catoira', 'Caldas de Reis', 'Portas', 'Barro', 'Marín', 'Bueu', 'Cangas', 'Moaña', 'Vigo', 'Pontecesures', 'Valga',
  'Teo', 'Santiago de Compostela', 'Padrón', 'Baiona', 'Nigrán', 'Tui', 'A Estrada', 'Lalín', 'Silleda', 'Otro',
]

const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// Ficha de la propiedad, ordenada como en el panel antiguo: pestañas "Información", "Descripción" y "Fotos",
// y los datos en dos columnas. Los nombres internos de los campos no se cambian: la web los lee tal cual.
export const propiedad = defineType({
  name: 'propiedad',
  title: 'Propiedad',
  type: 'document',
  icon: HomeIcon,
  groups: [
    {name: 'basico', title: 'Información', default: true},
    {name: 'textos', title: 'Descripción'},
    {name: 'fotos', title: 'Fotos y vídeos'},
  ],
  fieldsets: [
    {name: 'principal', title: 'Datos principales', options: {columns: 2}},
    {name: 'medidas', title: 'Precio y medidas', options: {columns: 2}},
    {name: 'situacion', title: 'Dirección y zona', options: {columns: 2}},
    {name: 'multimedia', title: 'Vídeo y visita virtual 360°', options: {columns: 2, collapsible: true, collapsed: false}},
  ],
  fields: [
    // Sale arriba en "Información" (como en el panel antiguo) y también en "Descripción".
    defineField({name: 'titulo', title: 'Título', type: 'textoML', group: ['basico', 'textos'], description: 'Corto y literal: "Ático en primera línea Playa de Silgar, Sanxenxo"', validation: (Rule) => Rule.required()}),

    // --- Datos principales (dos columnas) ---
    defineField({
      name: 'ref', title: 'Referencia', type: 'string', group: 'basico', fieldset: 'principal',
      description: 'Se rellena sola al crear (P = piso, C = casa, L = local, N = negocio, S = solar). Tiene que ser única.',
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
    defineField({name: 'tipo', title: 'Tipo de inmueble', type: 'string', group: 'basico', fieldset: 'principal', options: {list: TIPOS, layout: 'dropdown'}, validation: (Rule) => Rule.required()}),
    defineField({name: 'operacion', title: 'Operación', type: 'string', group: 'basico', fieldset: 'principal', initialValue: 'venta', options: {list: [{value: 'venta', title: 'Venta'}, {value: 'alquiler', title: 'Alquiler'}], layout: 'radio', direction: 'horizontal'}}),
    defineField({
      name: 'estado', title: 'Estado', type: 'string', group: 'basico', fieldset: 'principal', initialValue: 'disponible',
      description: 'Vendido: desaparece de los listados y la ficha muestra "Vendido". Reservado: sigue visible.',
      options: {list: [{value: 'disponible', title: 'Disponible'}, {value: 'reservado', title: 'Reservado'}, {value: 'vendido', title: 'Vendido / alquilado'}], layout: 'dropdown'},
    }),
    defineField({
      name: 'publicado', title: 'Publicado en la web', type: 'boolean', group: 'basico', fieldset: 'principal', initialValue: true,
      description: 'Encendido = sale en la web. Apagado = se guarda pero no sale (como el "No" del panel antiguo). Si aparece a medias, cuenta como publicado.',
    }),
    defineField({name: 'destacado', title: 'Destacado en portada', type: 'boolean', group: 'basico', fieldset: 'principal', initialValue: false, description: 'En la portada salen hasta 7 destacadas. Se ordenan en "Gestionar destacados".'}),
    defineField({name: 'fechaPublicacion', title: 'Fecha de publicación', type: 'date', group: 'basico', fieldset: 'principal', initialValue: () => new Date().toISOString().slice(0, 10)}),
    defineField({name: 'orden', title: 'Orden en portada', type: 'number', group: 'basico', fieldset: 'principal', initialValue: 99, description: '1 = la primera', hidden: ({document}) => !document?.destacado}),

    // --- Precio y medidas (dos columnas) ---
    defineField({
      name: 'precio', title: 'Precio (€)', type: 'number', group: 'basico', fieldset: 'medidas',
      description: 'De venta o de alquiler, según la operación. Solo el número, sin puntos: 365000. Vacío = la web pone "Consultar precio" (por eso no hace falta "Ocultar precio").',
      validation: (Rule) => Rule.min(0),
    }),
    defineField({name: 'superficie', title: 'Superficie construida (m²)', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({name: 'dormitorios', title: 'Dormitorios', type: 'number', group: 'basico', fieldset: 'medidas', description: 'En un hotel o negocio: número de habitaciones'}),
    defineField({name: 'banos', title: 'Baños', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({name: 'superficieParcela', title: 'Superficie del terreno (m²)', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({name: 'tipoNegocio', title: 'Tipo de negocio', type: 'string', group: 'basico', fieldset: 'medidas', description: 'Hotel, Restaurante, Nave, Cafetería…', hidden: ({document}) => document?.tipo !== 'negocio'}),

    defineField({
      name: 'caracteristicas', title: 'Características', type: 'array', group: 'basico', of: [{type: 'string'}], options: {list: CARACTERISTICAS, layout: 'grid'},
      description: 'Marca las que tenga (equivale a los "Sí" del panel antiguo: garaje, terraza, amueblado, piscina…). Lo que no se marca cuenta como "No".',
    }),

    // --- Dirección y zona (dos columnas) ---
    defineField({
      name: 'direccion', title: 'Dirección (uso interno, no sale en la web)', type: 'string', group: 'basico', fieldset: 'situacion',
      description: 'Calle y número, para la oficina. La web nunca la muestra.',
    }),
    defineField({name: 'provincia', title: 'Provincia', type: 'string', group: 'basico', fieldset: 'situacion', initialValue: 'Pontevedra', options: {list: ['Pontevedra', 'A Coruña', 'Lugo', 'Ourense']}}),
    defineField({name: 'municipio', title: 'Municipio', type: 'string', group: 'basico', fieldset: 'situacion', initialValue: 'Sanxenxo', options: {list: MUNICIPIOS}, validation: (Rule) => Rule.required()}),
    defineField({name: 'lugar', title: 'Zona o parroquia', type: 'string', group: 'basico', fieldset: 'situacion', description: 'Lo que ve el cliente: Portonovo, A Lanzada, Bordóns…', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'ubicacion', title: 'Ubicación en el mapa (opcional)', type: 'object', group: 'basico', options: {collapsible: true, collapsed: true, columns: 2},
      description: 'La web nunca enseña el punto exacto: lo mueve unos cientos de metros y dibuja un círculo de zona. Si se deja vacío, usa la zona o el municipio. Para sacar las coordenadas: Google Maps, clic derecho sobre el sitio y copiar los dos números.',
      fields: [
        defineField({name: 'lat', title: 'Latitud (p. ej. 42.401)', type: 'number', validation: (Rule) => Rule.min(41).max(44)}),
        defineField({name: 'lng', title: 'Longitud (p. ej. -8.806)', type: 'number', validation: (Rule) => Rule.min(-10).max(-6)}),
      ],
    }),

    // --- Certificado energético ---
    defineField({
      name: 'energia', title: 'Certificado energético', type: 'object', group: 'basico', options: {collapsible: true, collapsed: false, columns: 3},
      fields: [
        defineField({name: 'letra', title: 'Letra', type: 'string', options: {list: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], layout: 'dropdown'}}),
        defineField({name: 'consumo', title: 'Consumo (kWh/m²·año)', type: 'number'}),
        defineField({name: 'emisiones', title: 'Emisiones (kg CO₂/m²·año)', type: 'number'}),
      ],
    }),

    // --- Vídeo y 360° (campos nuevos, opcionales) ---
    // Campo antiguo de un solo enlace: se oculta si está vacío (los vídeos nuevos van en la pestaña "Fotos y vídeos"). La web lo sigue leyendo.
    defineField({name: 'video', title: 'URL del vídeo (antiguo)', type: 'url', group: 'basico', fieldset: 'multimedia', hidden: ({value}) => !value, description: 'Mejor añade los vídeos en la pestaña "Fotos y vídeos". Este enlace también se muestra en la web.'}),
    defineField({name: 'tour360', title: 'URL del tour 360°', type: 'url', group: 'basico', fieldset: 'multimedia', description: 'Enlace de la visita virtual. La web lo mostrará más adelante.'}),

    defineField({name: 'urlAnterior', title: 'URL en la web antigua', type: 'string', group: 'basico', readOnly: true, hidden: ({value}) => !value, description: 'Solo para redirigir los enlaces antiguos. No tocar.'}),

    // --- Descripción ---
    defineField({name: 'gancho', title: 'Titular comercial', type: 'textoML', group: 'textos', description: 'Es lo primero que se lee en el listado: "Primera línea de Silgar: la playa desde tu terraza". Si se deja vacío se usa el título.'}),
    defineField({name: 'entradilla', title: 'Entradilla', type: 'textoLargoML', group: 'textos', description: 'Dos o tres frases que cuenten por qué merece la pena esta propiedad.'}),
    defineField({name: 'lomejor', title: 'Lo mejor (3 puntos)', type: 'listaML', group: 'textos', description: 'Tres ventajas concretas, una por línea: "Garaje y trastero en el edificio".'}),
    defineField({name: 'descripcion', title: 'Descripción completa', type: 'textoLargoML', group: 'textos', description: 'Los detalles: distribución, superficies, situación… Un párrafo por línea.', validation: (Rule) => Rule.required()}),

    // --- Fotos ---
    defineField({
      name: 'fotos', title: 'Fotos', type: 'array', group: 'fotos',
      description: 'Arrastra aquí todas las fotos de golpe (se pueden seleccionar varias). La primera es la portada; para cambiar el orden, arrastra.',
      of: [{type: 'image', options: {hotspot: true}}],
      validation: (Rule) => Rule.max(100),
    }),

    // --- Vídeos: enlace de YouTube/Vimeo o archivo subido ---
    defineField({
      name: 'videos', title: 'Vídeos', type: 'array', group: 'fotos',
      description: 'Pulsa "Añadir" y elige: "Enlace de YouTube o Vimeo" (lo mejor para vídeos largos) o "Subir vídeo" (un archivo MP4 del móvil, mejor de menos de 1 minuto). Salen en la ficha debajo de las fotos, en este orden.',
      of: [
        defineArrayMember({
          name: 'videoEnlace', title: 'Enlace de YouTube o Vimeo', type: 'object', icon: LinkIcon,
          fields: [
            defineField({
              name: 'url', title: 'Enlace', type: 'url',
              description: 'Copia el enlace del vídeo, por ejemplo https://youtu.be/… o https://www.youtube.com/watch?v=… (también sirven los Shorts y Vimeo).',
              validation: (Rule) => Rule.required().custom((v?: string) => !v || /(youtube\.com|youtu\.be|vimeo\.com)\//i.test(v) || 'Tiene que ser un enlace de YouTube o Vimeo'),
            }),
            defineField({name: 'titulo', title: 'Título (opcional)', type: 'string', description: 'Por ejemplo "Recorrido por la vivienda".'}),
          ],
          preview: {select: {title: 'titulo', subtitle: 'url'}, prepare: ({title, subtitle}) => ({title: title || 'Vídeo enlazado', subtitle})},
        }),
        defineArrayMember({
          name: 'videoArchivo', title: 'Subir vídeo', type: 'file', icon: PlayIcon,
          options: {accept: 'video/mp4,video/webm,video/quicktime'},
          fields: [defineField({name: 'titulo', title: 'Título (opcional)', type: 'string'})],
          preview: {select: {title: 'titulo', subtitle: 'asset.originalFilename'}, prepare: ({title, subtitle}) => ({title: title || 'Vídeo subido', subtitle})},
        }),
      ],
      validation: (Rule) => Rule.max(10),
    }),
  ],
  orderings: [
    {title: 'Más recientes', name: 'fecha', by: [{field: 'fechaPublicacion', direction: 'desc'}]},
    {title: 'Referencia', name: 'ref', by: [{field: 'ref', direction: 'asc'}]},
    {title: 'Precio (mayor a menor)', name: 'precio', by: [{field: 'precio', direction: 'desc'}]},
    {title: 'Precio (menor a mayor)', name: 'precioAsc', by: [{field: 'precio', direction: 'asc'}]},
    {title: 'Orden en portada', name: 'orden', by: [{field: 'orden', direction: 'asc'}]},
  ],
  // En las listas se lee como la tabla del panel antiguo: referencia y título; debajo avisos, precio, m², dormitorios y zona.
  preview: {
    select: {
      ref: 'ref', titulo: 'titulo.es', gancho: 'gancho.es', precio: 'precio', operacion: 'operacion', estado: 'estado', publicado: 'publicado',
      superficie: 'superficie', dormitorios: 'dormitorios', lugar: 'lugar', municipio: 'municipio', media: 'fotos.0',
    },
    prepare({ref, titulo, gancho, precio, operacion, estado, publicado, superficie, dormitorios, lugar, municipio, media}) {
      const avisos: string[] = []
      if (publicado === false) avisos.push('NO PUBLICADA')
      if (estado === 'vendido') avisos.push(operacion === 'alquiler' ? 'ALQUILADO' : 'VENDIDO')
      if (estado === 'reservado') avisos.push('Reservado')
      const p = typeof precio === 'number' && precio > 0 ? `${miles(precio)} €` : 'Consultar precio'
      const datos = [
        operacion === 'alquiler' ? `${p} (alquiler)` : p,
        superficie ? `${miles(superficie)} m²` : '',
        dormitorios ? `${dormitorios} dorm.` : '',
        lugar || municipio || '',
      ].filter(Boolean)
      return {title: `${ref || '—'} · ${titulo || gancho || 'Sin título'}`, subtitle: [...avisos, ...datos].join(' · '), media}
    },
  },
})
