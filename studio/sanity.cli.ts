import {defineCliConfig} from 'sanity/cli'
import {projectId, dataset} from './env'

export default defineCliConfig({
  api: {projectId, dataset},
  // Nombre del panel alojado por Sanity: https://zenit-inmobiliaria.sanity.studio (si está libre; se puede cambiar)
  studioHost: 'zenit-inmobiliaria',
  autoUpdates: true,
})
