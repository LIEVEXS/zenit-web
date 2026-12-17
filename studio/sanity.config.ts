import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {esESLocale} from '@sanity/locale-es-es'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'
import {templates} from './templates'
import {projectId, dataset} from './env'
import {zenitTheme} from './theme'
import {ZenitIcon} from './components/ZenitLogo'
import {ZenitNavbar} from './components/ZenitNavbar'

// Panel de administración de la web. Se abre en el navegador (npm run dev) o en https://<nombre>.sanity.studio tras "npm run deploy".
// Aspecto y menú copiados del panel antiguo (barra azul, logo ZENIT, "Ver pisos", "Ver casas"…) para que resulte familiar.
export default defineConfig({
  name: 'zenit',
  title: 'Zenit',
  icon: ZenitIcon,
  theme: zenitTheme,
  projectId,
  dataset,
  plugins: [structureTool({structure, title: 'Inmuebles'}), esESLocale()],
  studio: {
    components: {navbar: ZenitNavbar},
  },
  schema: {
    types: schemaTypes,
    // Las plantillas "Nuevo piso / Nueva casa / …" sustituyen a la genérica de propiedad y calculan la referencia.
    templates: (prev) => [...templates, ...prev.filter((t) => t.schemaType !== 'propiedad' && t.schemaType !== 'ajustes')],
  },
  document: {
    // Ajustes es un documento único: no se duplica ni se borra.
    actions: (prev, {schemaType}) =>
      schemaType === 'ajustes' ? prev.filter((a) => !['unpublish', 'delete', 'duplicate'].includes(a.action ?? '')) : prev,
  },
})
