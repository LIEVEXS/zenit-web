import {defineCliConfig} from 'sanity/cli'
import {projectId, dataset} from './env'

export default defineCliConfig({
  api: {projectId, dataset},
  // Panel alojado por Sanity: https://zenit-inmobiliaria.sanity.studio
  studioHost: 'zenit-inmobiliaria',
  autoUpdates: true,
  deployment: {appId: 'ws7xdsikiy5b756mra3tur89'},
})
