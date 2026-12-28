import {defineArrayMember, defineField, defineType} from 'sanity'
import {RECORTE} from './comunes'
import {HomeIcon} from '@sanity/icons/Home'
import {ImageIcon} from '@sanity/icons/Image'
import {LinkIcon} from '@sanity/icons/Link'
import {PlayIcon} from '@sanity/icons/Play'
import {apiVersion} from '../env'
import {Caracteristicas} from '../components/Caracteristicas'
import {CampoQuitable} from '../components/quitadas'
import {FichaConEnlace} from '../components/FichaConEnlace'
import {Zona} from '../components/Zona'
import {Direccion} from '../components/Direccion'
import {Fotos} from '../sencillo/Fotos'
import {RotuloGrande} from '../components/RotuloGrande'
import {Tipologia} from '../components/Tipologia'
import {SUBTIPOS} from './tipologias'

export const TIPOS = [
  {value: 'piso', title: 'Piso'},
  {value: 'casa', title: 'Casa'},
  {value: 'local', title: 'Local'},
  {value: 'negocio', title: 'Negocio'},
  {value: 'solar', title: 'Solar / terreno'},
]
const NOMBRE_TIPO: Record<string, string> = {piso: 'Piso', casa: 'Casa', local: 'Local', negocio: 'Negocio', solar: 'Solar'}

export const PREFIJO: Record<string, string> = {piso: 'P', casa: 'C', local: 'L', negocio: 'N', solar: 'S'}

export const MUNICIPIOS = [
  'Sanxenxo', 'O Grove', 'Meaño', 'Meis', 'Cambados', 'Poio', 'Pontevedra', 'Ribadumia', 'Vilanova de Arousa', 'Vilagarcía de Arousa',
  'A Illa de Arousa', 'Catoira', 'Caldas de Reis', 'Portas', 'Barro', 'Marín', 'Bueu', 'Cangas', 'Moaña', 'Vigo', 'Pontecesures', 'Valga',
  'Teo', 'Santiago de Compostela', 'Padrón', 'Baiona', 'Nigrán', 'Tui', 'A Estrada', 'Lalín', 'Silleda', 'Otro',
]

// Garaje y trastero que van con el inmueble: sus datos se piden al marcar la característica, o si lo que se vende es eso mismo.
const sinMarcar = (c: string) => ({document}: {document?: any}) => !document?.caracteristicas?.includes(c) && document?.subtipo !== c
const PLANTAS = {list: [{value: 'calle', title: 'A pie de calle'}, {value: 's1', title: 'Sótano 1'}, {value: 's2', title: 'Sótano 2'}, {value: 's3', title: 'Sótano 3'}, {value: 'arriba', title: 'Planta alta'}], layout: 'dropdown'} as const

const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// Ficha de la propiedad, ordenada como en el panel antiguo: pestañas "Información", "Descripción" y "Fotos",
// y los datos en dos columnas. Los nombres internos de los campos no se cambian: la web los lee tal cual.
export const propiedad = defineType({
  name: 'propiedad',
  title: 'Propiedad',
  type: 'document',
  icon: HomeIcon,
  components: {input: FichaConEnlace},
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
    defineField({name: 'titulo', title: 'Título del anuncio', type: 'textoML', components: {field: RotuloGrande}, group: ['basico', 'textos'], description: 'Corto y literal: "Ático en primera línea Playa de Silgar, Sanxenxo"', validation: (Rule) => Rule.required()}),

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
            const n = await client.fetch<number>('count(*[_type == "propiedad" && ref == $ref && !(_id in [$id, "drafts." + $id])])', {ref, id}, {perspective: 'raw'})
            return n > 0 ? 'Ya hay otra propiedad con esta referencia' : true
          }),
    }),
    defineField({name: 'tipo', title: 'Tipo de inmueble', type: 'string', group: 'basico', fieldset: 'principal', options: {list: TIPOS, layout: 'dropdown'}, validation: (Rule) => Rule.required()}),
    defineField({
      name: 'subtipo', title: 'Tipología', type: 'string', group: 'basico', fieldset: 'principal',
      description: 'Chalet, dúplex, ático, hotel, bar… Es lo que se lee en la web. Si no eliges ninguna, sale el tipo general.',
      options: {list: SUBTIPOS.map((x) => ({value: x.value, title: x.title}))},
      components: {input: Tipologia},
      validation: (Rule) => Rule.custom((v, ctx) => {
        const st = SUBTIPOS.find((x) => x.value === v)
        const tipo = (ctx.document as any)?.tipo
        return !v || !st || !tipo || st.tipos.includes(tipo) ? true : `«${st.title}» no corresponde a ${NOMBRE_TIPO[tipo] || tipo}`
      }).warning(),
    }),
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
    defineField({name: 'destacado', title: 'Destacado en portada', type: 'boolean', group: 'basico', fieldset: 'principal', initialValue: false, description: 'En la portada salen hasta 7 destacadas, en el orden que pongas en «Ordenar la web».'}),
    defineField({name: 'fechaPublicacion', title: 'Fecha de publicación', type: 'date', group: 'basico', fieldset: 'principal', initialValue: () => new Date().toISOString().slice(0, 10)}),
    defineField({name: 'orden', title: 'Orden en portada', type: 'number', group: 'basico', fieldset: 'principal', initialValue: 99, hidden: true}),

    // --- Precio y medidas (dos columnas) ---
    defineField({
      name: 'precio', title: 'Precio (€)', type: 'number', group: 'basico', fieldset: 'medidas',
      description: 'De venta o de alquiler, según la operación. Solo el número, sin puntos: 365000. Vacío = la web pone "Consultar precio".',
      validation: (Rule) => Rule.min(0),
    }),
    defineField({name: 'ocultarPrecio', title: 'Ocultar el precio en la web', type: 'boolean', group: 'basico', fieldset: 'medidas', initialValue: false, description: 'La web pone «Consultar precio» y el número se queda guardado aquí.'}),
    defineField({name: 'superficie', title: 'Superficie construida (m²)', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({name: 'dormitorios', title: 'Dormitorios', type: 'number', group: 'basico', fieldset: 'medidas', description: 'En un hotel o negocio: número de habitaciones'}),
    defineField({name: 'banos', title: 'Baños', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({name: 'superficieParcela', title: 'Superficie del terreno (m²)', type: 'number', group: 'basico', fieldset: 'medidas'}),
    defineField({
      name: 'anoConstruccion', title: 'Año de construcción', type: 'number', group: 'basico', fieldset: 'medidas', components: {field: CampoQuitable},
      description: 'Opcional, con las cuatro cifras. Si lo dejas vacío, no sale nada en la web.',
      validation: (Rule) => Rule.integer().min(1000).max(new Date().getFullYear() + 10).error('Escribe el año con cuatro cifras, por ejemplo 1998, o déjalo vacío'),
    }),
    defineField({name: 'tipoNegocio', title: 'Tipo de negocio', type: 'string', group: 'basico', fieldset: 'medidas', description: 'Hotel, Restaurante, Nave, Cafetería…', hidden: ({document}) => document?.tipo !== 'negocio'}),

    defineField({
      name: 'caracteristicas', title: 'Características', type: 'array', group: 'basico', of: [{type: 'string'}], components: {input: Caracteristicas},
      description: 'Marca las que tenga (equivale a los "Sí" del panel antiguo: garaje, terraza, amueblado, piscina…). Lo que no se marca cuenta como "No". Si falta alguna, escríbela en el recuadro.',
    }),

    defineField({
      name: 'garaje', title: 'Plaza de garaje', type: 'object', group: 'basico', options: {columns: 2}, hidden: sinMarcar('garaje'),
      description: 'Rellena solo lo que sepas: en la web sale lo que pongas.',
      fields: [
        defineField({name: 'plazas', title: 'Número de plazas', type: 'number', validation: (Rule) => Rule.integer().min(1)}),
        defineField({name: 'metros', title: 'Metros (m²)', type: 'number', validation: (Rule) => Rule.min(0)}),
        defineField({name: 'cerrado', title: '¿Cerrada o abierta?', type: 'string', options: {list: [{value: 'cerrada', title: 'Cerrada'}, {value: 'abierta', title: 'Abierta'}], layout: 'radio', direction: 'horizontal'}}),
        defineField({name: 'planta', title: 'Planta', type: 'string', options: PLANTAS as any}),
        defineField({name: 'precio', title: 'Precio aparte (€)', type: 'number', description: 'Solo si no va incluida en el precio.', validation: (Rule) => Rule.min(0)}),
      ],
    }),
    defineField({
      name: 'trastero', title: 'Trastero', type: 'object', group: 'basico', options: {columns: 2}, hidden: sinMarcar('trastero'),
      description: 'Rellena solo lo que sepas: en la web sale lo que pongas.',
      fields: [
        defineField({name: 'metros', title: 'Metros (m²)', type: 'number', validation: (Rule) => Rule.min(0)}),
        defineField({name: 'planta', title: 'Planta', type: 'string', options: PLANTAS as any}),
        defineField({name: 'precio', title: 'Precio aparte (€)', type: 'number', description: 'Solo si no va incluido en el precio.', validation: (Rule) => Rule.min(0)}),
      ],
    }),
    defineField({
      name: 'alturas', title: 'Alturas que se pueden construir', type: 'number', group: 'basico', hidden: ({document}: any) => document?.tipo !== 'solar' || !document?.caracteristicas?.includes('edificable'),
      validation: (Rule) => Rule.integer().min(1).max(20),
    }),

    // --- Dirección y zona (dos columnas) ---
    // La base de datos se puede leer desde fuera: aquí no se escribe ninguna dirección. Va aparte, cerrada (components/Direccion.tsx).
    defineField({name: 'direccion', title: 'Dirección (sin uso)', type: 'string', group: 'basico', hidden: true, readOnly: true}),
    defineField({name: 'provincia', title: 'Provincia', type: 'string', group: 'basico', fieldset: 'situacion', initialValue: 'Pontevedra', options: {list: ['Pontevedra', 'A Coruña', 'Lugo', 'Ourense'].map((p) => ({value: p, title: p}))}}),
    defineField({name: 'municipio', title: 'Municipio', type: 'string', group: 'basico', fieldset: 'situacion', initialValue: 'Sanxenxo', options: {list: MUNICIPIOS.map((m) => ({value: m, title: m}))}, validation: (Rule) => Rule.required()}),
    defineField({name: 'lugar', title: 'Zona o parroquia', type: 'string', group: 'basico', fieldset: 'situacion', components: {input: Zona}, description: 'Lo que ve el cliente: Portonovo, A Lanzada, Bordóns…', validation: (Rule) => Rule.required()}),
    defineField({
      name: 'planta', title: 'Planta', type: 'string', group: 'basico', fieldset: 'situacion', hidden: ({document}: any) => !['piso', 'local', 'negocio'].includes(document?.tipo),
      description: 'Sale en la web y en el mapa. Si no la sabes, déjala vacía.',
      options: {list: ['Bajo', 'Entreplanta', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `${n}.ª planta`), 'Última planta'].map((p) => ({value: p, title: p}))},
    }),
    // lat y lng son el centro del círculo de 250 m que enseña la web, movido al azar: nunca la casa.
    defineField({
      name: 'ubicacion', title: 'Dirección exacta (privada)', type: 'object', group: 'basico', components: {input: Direccion},
      description: 'Solo se ve en este panel. En la web sale un círculo de 250 m de radio, sin decir la calle ni el número.',
      fields: [defineField({name: 'lat', type: 'number'}), defineField({name: 'lng', type: 'number'})],
    }),

    // --- Certificado energético (18/12/2026) ---
    // La etiqueta A–G de la web es siempre la misma: aquí solo se meten las letras y los valores, y la web la dibuja.
    defineField({
      name: 'energia', title: 'Certificado energético', type: 'object', group: 'basico', options: {collapsible: true, collapsed: false, columns: 2},
      description: 'Copia los datos de la etiqueta del certificado: la letra y el número de «Consumo» y de «Emisiones». Sale arriba en la ficha, a la vista.',
      fields: [
        defineField({
          name: 'estado', title: 'Estado', type: 'string', initialValue: 'tramite',
          options: {list: [{value: 'certificado', title: 'Tiene certificado'}, {value: 'tramite', title: 'En trámite'}, {value: 'exento', title: 'Exento (solares, ruinas…)'}], layout: 'radio', direction: 'horizontal'},
        }),
        defineField({name: 'letraConsumo', title: 'Letra de consumo', type: 'string', options: {list: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], layout: 'radio', direction: 'horizontal'}, hidden: ({parent}) => parent?.estado !== 'certificado'}),
        defineField({name: 'consumo', title: 'Consumo (kWh/m² año)', type: 'number', description: 'El número de la flecha de consumo, p. ej. 92', hidden: ({parent}) => parent?.estado !== 'certificado', validation: (Rule) => Rule.min(0)}),
        defineField({name: 'letraEmisiones', title: 'Letra de emisiones', type: 'string', options: {list: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], layout: 'radio', direction: 'horizontal'}, hidden: ({parent}) => parent?.estado !== 'certificado'}),
        defineField({name: 'emisiones', title: 'Emisiones (kg CO₂/m² año)', type: 'number', description: 'El número de la flecha de emisiones, p. ej. 19', hidden: ({parent}) => parent?.estado !== 'certificado', validation: (Rule) => Rule.min(0)}),
        defineField({name: 'letra', title: 'Letra (antigua, una sola)', type: 'string', readOnly: true, hidden: ({value}) => !value, description: 'De la importación antigua. Rellena arriba las dos letras.'}),
      ],
    }),

    // --- Vídeo y 360° (campos nuevos, opcionales) ---
    // Campo antiguo de un solo enlace: se oculta si está vacío (los vídeos nuevos van en la pestaña "Fotos y vídeos"). La web lo sigue leyendo.
    defineField({name: 'video', title: 'Enlace del vídeo (antiguo)', type: 'url', group: 'basico', fieldset: 'multimedia', hidden: ({value}) => !value, description: 'Mejor añade los vídeos en la pestaña "Fotos y vídeos". Este enlace también se muestra en la web.'}),
    defineField({name: 'tour360', title: 'Enlace del tour 360° (antiguo)', type: 'url', group: 'basico', fieldset: 'multimedia', hidden: ({value}) => !value, description: 'Mejor en «Tours 360°», en la pestaña «Fotos y vídeos». Este enlace también sale en la web.'}),

    defineField({name: 'urlAnterior', title: 'Dirección en la web antigua', type: 'string', group: 'basico', readOnly: true, hidden: ({value}) => !value, description: 'Solo para redirigir los enlaces antiguos. No tocar.'}),

    // --- Descripción ---
    defineField({name: 'gancho', title: 'Titular comercial', type: 'textoML', group: 'textos', description: 'Es lo primero que se lee en el listado y en la ficha. Siempre así: TIPO + ZONA + ADJETIVO POSITIVO. Ejemplos: "Ático en Silgar, luminoso y con terraza al mar", "Chalet en Portonovo, exclusivo y con vistas al mar", "Terreno en Samieira, llano y soleado". Si se deja vacío se usa el título.'}),
    defineField({name: 'entradilla', title: 'Entradilla', type: 'textoLargoML', group: 'textos', description: 'Dos o tres frases que cuenten por qué merece la pena esta propiedad.'}),
    defineField({name: 'lomejor', title: 'Lo mejor (3 puntos)', type: 'listaML', group: 'textos', description: 'Tres ventajas concretas, una por línea: "Garaje y trastero en el edificio".'}),
    defineField({name: 'descripcion', title: 'Descripción de la propiedad', type: 'textoLargoML', components: {field: RotuloGrande}, group: 'textos', description: 'Los detalles: distribución, superficies, situación… Un párrafo por línea.', validation: (Rule) => Rule.required()}),

    // --- Fotos ---
    defineField({
      name: 'fotos', title: 'Fotos', type: 'array', group: 'fotos', options: {layout: 'grid'}, components: {input: Fotos},
      description: 'Puedes elegir todas de golpe. La primera es la portada: para cambiarla, pulsa «Cambiar la portada» o arrastra.',
      of: [{type: 'image', options: {hotspot: RECORTE}}],
      validation: (Rule) => Rule.max(100),
    }),

    // --- Vídeos: enlace de YouTube/Vimeo o archivo subido ---
    defineField({
      name: 'videos', title: 'Vídeos', type: 'array', group: 'fotos',
      description: 'Pulsa "Añadir" y elige: "Enlace de vídeo" (YouTube, Vimeo o cualquier otra web) o "Subir vídeo" (un archivo MP4 del móvil, mejor de menos de 1 minuto). Salen en la ficha debajo de las fotos, en este orden.',
      of: [
        defineArrayMember({
          name: 'videoEnlace', title: 'Enlace de vídeo', type: 'object', icon: LinkIcon,
          fields: [
            defineField({
              name: 'url', title: 'Enlace', type: 'url',
              description: 'Copia el enlace del vídeo, por ejemplo https://youtu.be/… o https://www.youtube.com/watch?v=… Los de YouTube y Vimeo se ven dentro de la ficha; los de otras webs (Drive, Instagram…) salen como un botón que los abre.',
              validation: (Rule) => Rule.required().uri({scheme: ['https', 'http']}),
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

    // --- Tours 360: enlace de la visita o foto 360 subida ---
    defineField({
      name: 'tours', title: 'Tours 360°', type: 'array', group: 'fotos',
      description: 'Pulsa "Añadir" y elige: "Enlace del tour" (Matterport, Kuula, Floorfy…) o "Subir foto 360" (la que hace una cámara 360: el doble de ancha que de alta).',
      of: [
        defineArrayMember({
          name: 'tourEnlace', title: 'Enlace del tour', type: 'object', icon: LinkIcon,
          fields: [
            defineField({name: 'url', title: 'Enlace', type: 'url', description: 'Copia el enlace para compartir, por ejemplo https://my.matterport.com/show/?m=…', validation: (Rule) => Rule.required().uri({scheme: ['https', 'http']})}),
            defineField({name: 'titulo', title: 'Título (opcional)', type: 'string', description: 'Por ejemplo "Visita por toda la casa".'}),
          ],
          preview: {select: {title: 'titulo', subtitle: 'url'}, prepare: ({title, subtitle}) => ({title: title || 'Tour enlazado', subtitle})},
        }),
        defineArrayMember({
          name: 'foto360', title: 'Subir foto 360', type: 'image', icon: ImageIcon,
          options: {accept: 'image/jpeg,image/png,image/webp'},
          fields: [defineField({name: 'titulo', title: 'Título (opcional)', type: 'string', description: 'Por ejemplo "Salón".'})],
          validation: (Rule) => Rule.custom((v: any) => {
            const m = /-(\d+)x(\d+)-/.exec(v?.asset?._ref ?? '')
            return !m || Math.abs(Number(m[1]) / Number(m[2]) - 2) < 0.05 || 'Esta foto no es 360: tiene que ser el doble de ancha que de alta. Si es normal, ponla en «Fotos».'
          }),
          preview: {select: {title: 'titulo', media: 'asset'}, prepare: ({title, media}) => ({title: title || 'Foto 360', media})},
        }),
      ],
      validation: (Rule) => Rule.max(20),
    }),
  ],
  orderings: [
    {title: 'Más recientes', name: 'fecha', by: [{field: 'fechaPublicacion', direction: 'desc'}]},
    {title: 'Referencia', name: 'ref', by: [{field: 'ref', direction: 'asc'}]},
    {title: 'Precio (mayor a menor)', name: 'precio', by: [{field: 'precio', direction: 'desc'}]},
    {title: 'Precio (menor a mayor)', name: 'precioAsc', by: [{field: 'precio', direction: 'asc'}]},
  ],
  // En las listas se lee como la tabla del panel antiguo: referencia y título; debajo avisos, precio, m², dormitorios y zona.
  preview: {
    select: {
      ref: 'ref', titulo: 'titulo.es', gancho: 'gancho.es', precio: 'precio', operacion: 'operacion', estado: 'estado', publicado: 'publicado', ocultarPrecio: 'ocultarPrecio',
      superficie: 'superficie', dormitorios: 'dormitorios', lugar: 'lugar', municipio: 'municipio', media: 'fotos.0',
    },
    prepare({ref, titulo, gancho, precio, operacion, estado, publicado, ocultarPrecio, superficie, dormitorios, lugar, municipio, media}) {
      const avisos: string[] = []
      if (publicado === false) avisos.push('NO PUBLICADA')
      if (estado === 'vendido') avisos.push(operacion === 'alquiler' ? 'ALQUILADO' : 'VENDIDO')
      if (estado === 'reservado') avisos.push('Reservado')
      const p = typeof precio === 'number' && precio > 0 ? `${miles(precio)} €${ocultarPrecio ? ' (oculto)' : ''}` : 'Consultar precio'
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
