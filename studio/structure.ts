import type {StructureBuilder, StructureResolver} from 'sanity/structure'
import {HomeIcon} from '@sanity/icons/Home'
import {BasketIcon} from '@sanity/icons/Basket'
import {PinIcon} from '@sanity/icons/Pin'
import {CaseIcon} from '@sanity/icons/Case'
import {StarFilledIcon} from '@sanity/icons/StarFilled'
import {ListIcon} from '@sanity/icons/List'
import {EyeClosedIcon} from '@sanity/icons/EyeClosed'
import {ClockIcon} from '@sanity/icons/Clock'
import {ArchiveIcon} from '@sanity/icons/Archive'
import {ThLargeIcon} from '@sanity/icons/ThLarge'
import {TagIcon} from '@sanity/icons/Tag'
import {DocumentTextIcon} from '@sanity/icons/DocumentText'
import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {CogIcon} from '@sanity/icons/Cog'
import {createElement, type ComponentType} from 'react'
import {CalendarIcon} from '@sanity/icons/Calendar'
import {Orden} from './components/Orden'
import {Visitas} from './components/Visitas'
import {TIPOS} from './schemaTypes/propiedad'

// Menú lateral copiado del panel antiguo (ClickViviendas): "Ver pisos", "Ver casas"… en el mismo orden,
// "Gestionar destacados", y debajo listados nuevos que el panel antiguo no tenía.

// Mismo orden que el panel antiguo. Los garajes y trasteros sueltos van en «Locales».
const MENU_TIPOS: {tipo: string; menu: string; lista: string; icon: ComponentType}[] = [
  {tipo: 'piso', menu: 'Ver pisos', lista: 'Pisos', icon: HomeIcon},
  {tipo: 'casa', menu: 'Ver casas', lista: 'Casas', icon: HomeIcon},
  {tipo: 'local', menu: 'Ver locales', lista: 'Locales', icon: BasketIcon},
  {tipo: 'solar', menu: 'Ver solares', lista: 'Solares y terrenos', icon: PinIcon},
  {tipo: 'negocio', menu: 'Ver negocios', lista: 'Negocios', icon: CaseIcon},
]

const RECIENTES = [{field: 'fechaPublicacion', direction: 'desc' as const}]

// Botón "+" de cada lista: crea el tipo correcto con la referencia ya calculada (ver templates.ts).
const todasLasPlantillas = (S: StructureBuilder) => TIPOS.map((t) => S.initialValueTemplateItem(`propiedad-${t.value}`))

function listado(S: StructureBuilder, titulo: string, filtro: string, params: Record<string, unknown> = {}, conPlantillas = true) {
  return S.documentTypeList('propiedad')
    .title(titulo)
    .filter(`_type == "propiedad" && ${filtro}`)
    .params(params)
    .defaultOrdering(RECIENTES)
    .initialValueTemplates(conPlantillas ? todasLasPlantillas(S) : [])
}

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Menú principal')
    .items([
      S.divider().title('Inmuebles'),
      ...MENU_TIPOS.map((m) =>
        S.listItem()
          .id(`ver-${m.tipo}`)
          .title(m.menu)
          .icon(m.icon)
          .child(
            S.documentTypeList('propiedad')
              .title(m.lista)
              .filter('_type == "propiedad" && tipo == $tipo')
              .params({tipo: m.tipo})
              .defaultOrdering(RECIENTES)
              .initialValueTemplates([m.tipo, ...(m.tipo === 'local' ? ['garaje', 'trastero'] : [])].map((t) => S.initialValueTemplateItem(`propiedad-${t}`))),
          ),
      ),
      S.listItem().id('ordenar').title('Ordenar la web').icon(ThLargeIcon).child(S.component(() => createElement(Orden)).id('orden-web').title('Ordenar la web')),
      S.listItem().id('visitas').title('Visitas').icon(CalendarIcon).child(S.component(() => createElement(Visitas)).id('visitas-web').title('Visitas')),
      S.listItem()
        .id('destacados')
        .title('Gestionar destacados')
        .icon(StarFilledIcon)
        .child(
          S.documentTypeList('propiedad')
            .title('Destacados en portada')
            .filter('_type == "propiedad" && destacado == true')
            .defaultOrdering(RECIENTES)
            .initialValueTemplates([]),
        ),

      S.divider().title('Otros listados'),
      S.listItem().id('todas').title('Todas las propiedades').icon(ListIcon).child(listado(S, 'Todas las propiedades', 'true')),
      S.listItem()
        .id('no-publicadas')
        .title('No publicadas en la web')
        .icon(EyeClosedIcon)
        .child(listado(S, 'No publicadas en la web', 'publicado == false', {}, false)),
      S.listItem().id('reservadas').title('Reservadas').icon(ClockIcon).child(listado(S, 'Reservadas', 'estado == "reservado"', {}, false)),
      S.listItem().id('vendidas').title('Vendidas').icon(ArchiveIcon).child(listado(S, 'Vendidas / alquiladas', 'estado == "vendido"', {}, false)),
      S.listItem().id('alquiler').title('En alquiler').icon(TagIcon).child(listado(S, 'En alquiler', 'operacion == "alquiler"', {}, false)),

      S.divider().title('Contenido de la web'),
      S.listItem().id('blog').title('Blog').icon(DocumentTextIcon).child(S.documentTypeList('articulo').title('Artículos').defaultOrdering([{field: 'fecha', direction: 'desc'}])),
      S.listItem().id('seguros').title('Seguros').icon(CheckmarkCircleIcon).child(S.documentTypeList('seguro').title('Tipos de seguro').defaultOrdering([{field: 'orden', direction: 'asc'}])),

      S.divider(),
      S.listItem().id('configuracion').title('Configuración').icon(CogIcon).child(S.document().schemaType('ajustes').documentId('ajustes').title('Configuración')),
    ])
