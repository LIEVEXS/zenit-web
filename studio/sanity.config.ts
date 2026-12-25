import {defineConfig, type WorkspaceOptions} from 'sanity'
import {structureTool} from 'sanity/structure'
import {esESLocale} from '@sanity/locale-es-es'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'
import {templates} from './templates'
import {textosQueFaltan} from './idioma'
import {projectId, dataset} from './env'
import {zenitTheme} from './theme'
import {ZenitIcon} from './components/ZenitLogo'
import {ZenitNavbar, ZenitNavbarSencilla} from './components/ZenitNavbar'
import {sesionPropia} from './components/Entrada'
import {Inicio} from './sencillo/Inicio'
import {esquemaSencillo} from './sencillo/esquema'
import {soloSubir} from './sencillo/acciones'

// Dos entradas a los mismos datos:
//  - /inmuebles: la de la oficina. Una sola pantalla para subir y quitar inmuebles (carpeta "sencillo").
//  - /panel: el panel completo (blog, seguros, portada, configuración…), con el aspecto del panel antiguo.
const comun = {
  // En su dirección propia (publicar-panel.mjs) la pantalla de entrada es la nuestra, en español.
  ...(process.env.SANITY_STUDIO_SUELTO ? {auth: sesionPropia()} : {}),
  icon: ZenitIcon,
  theme: zenitTheme,
  projectId,
  dataset,
  // Extras de Sanity que la oficina no usa y que salían en inglés (Releases, anuncios, tareas).
  releases: {enabled: false},
  scheduledDrafts: {enabled: false},
  announcements: {enabled: false},
  tasks: {enabled: false},
  i18n: {bundles: textosQueFaltan},
} satisfies Partial<WorkspaceOptions>

export default defineConfig([
  {
    ...comun,
    name: 'inmuebles',
    title: 'Zenit · Inmuebles',
    basePath: '/inmuebles',
    plugins: [structureTool({structure: (S) => S.component(Inicio).id('inicio').title('Inmuebles'), title: 'Inmuebles'}), esESLocale()],
    studio: {components: {navbar: ZenitNavbarSencilla}},
    schema: {types: esquemaSencillo, templates},
    document: {
      comments: {enabled: false},
      actions: soloSubir,
      inspectors: [],
    },
  },
  {
    ...comun,
    name: 'zenit',
    title: 'Zenit · Panel completo',
    basePath: '/panel',
    plugins: [structureTool({structure, title: 'Inmuebles'}), esESLocale()],
    studio: {components: {navbar: ZenitNavbar}},
    schema: {
      types: schemaTypes,
      // Las plantillas "Nuevo piso / Nueva casa / …" sustituyen a la genérica de propiedad y calculan la referencia.
      templates: (prev) => [...templates, ...prev.filter((t) => t.schemaType !== 'propiedad' && t.schemaType !== 'ajustes')],
    },
    document: {
      comments: {enabled: false},
      // Ajustes es un documento único: no se duplica ni se borra.
      actions: (prev, {schemaType}) =>
        schemaType === 'ajustes' ? prev.filter((a) => !['unpublish', 'delete', 'duplicate'].includes(a.action ?? '')) : prev,
    },
  },
])
