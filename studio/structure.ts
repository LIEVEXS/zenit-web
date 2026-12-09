import type {StructureResolver} from 'sanity/structure'
import {HomeIcon} from '@sanity/icons/Home'
import {DocumentTextIcon} from '@sanity/icons/DocumentText'
import {CheckmarkCircleIcon} from '@sanity/icons/CheckmarkCircle'
import {CogIcon} from '@sanity/icons/Cog'
import {StarIcon} from '@sanity/icons/Star'
import {ArchiveIcon} from '@sanity/icons/Archive'
import {TIPOS} from './schemaTypes/propiedad'

// Menú lateral del panel, pensado para el día a día de la oficina.
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Inmobiliaria Zenit')
    .items([
      S.listItem()
        .title('Propiedades')
        .icon(HomeIcon)
        .child(
          S.list()
            .title('Propiedades')
            .items([
              S.listItem()
                .title('Todas las disponibles')
                .icon(HomeIcon)
                .child(
                  S.documentTypeList('propiedad')
                    .title('Disponibles')
                    .filter('_type == "propiedad" && estado != "vendido"')
                    .defaultOrdering([{field: 'fechaPublicacion', direction: 'desc'}])
                    .initialValueTemplates(TIPOS.map((t) => S.initialValueTemplateItem(`propiedad-${t.value}`))),
                ),
              S.divider(),
              ...TIPOS.map((t) =>
                S.listItem()
                  .title(t.title + 's')
                  .child(
                    S.documentTypeList('propiedad')
                      .title(t.title + 's')
                      .filter('_type == "propiedad" && tipo == $tipo')
                      .params({tipo: t.value})
                      .defaultOrdering([{field: 'fechaPublicacion', direction: 'desc'}])
                      .initialValueTemplates([S.initialValueTemplateItem(`propiedad-${t.value}`)]),
                  ),
              ),
              S.divider(),
              S.listItem()
                .title('Destacadas en portada')
                .icon(StarIcon)
                .child(
                  S.documentTypeList('propiedad')
                    .title('Destacadas (por orden)')
                    .filter('_type == "propiedad" && destacado == true')
                    .defaultOrdering([{field: 'orden', direction: 'asc'}])
                    .initialValueTemplates([]),
                ),
              S.listItem()
                .title('En alquiler')
                .child(S.documentTypeList('propiedad').title('En alquiler').filter('_type == "propiedad" && operacion == "alquiler"').initialValueTemplates([])),
              S.listItem()
                .title('Vendidas')
                .icon(ArchiveIcon)
                .child(S.documentTypeList('propiedad').title('Vendidas').filter('_type == "propiedad" && estado == "vendido"').initialValueTemplates([])),
            ]),
        ),
      S.listItem().title('Blog').icon(DocumentTextIcon).child(S.documentTypeList('articulo').title('Artículos').defaultOrdering([{field: 'fecha', direction: 'desc'}])),
      S.listItem().title('Seguros').icon(CheckmarkCircleIcon).child(S.documentTypeList('seguro').title('Tipos de seguro').defaultOrdering([{field: 'orden', direction: 'asc'}])),
      S.divider(),
      S.listItem().title('Ajustes de la web').icon(CogIcon).child(S.document().schemaType('ajustes').documentId('ajustes')),
    ])
