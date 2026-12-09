import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {esESLocale} from '@sanity/locale-es-es'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'
import {templates} from './templates'
import {projectId, dataset, apiVersion} from './env'

// Panel de administración de la web. Se abre en el navegador (npm run dev) o en https://<nombre>.sanity.studio tras "npm run deploy".
export default defineConfig({
  name: 'zenit',
  title: 'Inmobiliaria Zenit',
  projectId,
  dataset,
  plugins: [structureTool({structure}), visionTool({defaultApiVersion: apiVersion}), esESLocale()],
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
