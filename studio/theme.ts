import {buildLegacyTheme} from 'sanity'

// Colores del panel parecidos a los del panel antiguo (ClickViviendas, estilo AdminLTE): azul y fondo blanco.
// El azul es un poco más oscuro que el original (#3c8dbc) para que el texto blanco se lea bien (contraste ~5:1).
// Con este tema el panel va siempre en modo claro, como el antiguo. La barra azul de arriba está en components/ZenitNavbar.tsx.
const AZUL = '#3276a0'

export const zenitTheme = buildLegacyTheme({
  '--brand-primary': AZUL,
  '--default-button-primary-color': AZUL,
  '--focus-color': '#3c8dbc',
  '--component-bg': '#ffffff',
  '--component-text-color': '#1f2a30',
  '--default-button-success-color': '#00733e',
  '--state-success-color': '#00733e',
})
