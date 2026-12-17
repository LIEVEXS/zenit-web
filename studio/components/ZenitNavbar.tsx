import {useCurrentUser, type NavbarProps} from 'sanity'
import styled from 'styled-components'
import {ZenitLogo} from './ZenitLogo'

// Barra azul de arriba, como la del panel antiguo: logo ZENIT a la izquierda y el nombre del usuario a la derecha.
// Debajo va la barra normal del panel (buscar, crear, menús), sin tocar, para que todo se siga leyendo bien.
const AZUL = '#3276a0'
const AZUL_OSCURO = '#285f82'
const FUENTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const Banda = styled.div`
  display: flex;
  align-items: stretch;
  height: 46px;
  flex: none;
  background: ${AZUL};
  color: #fff;
  font-family: ${FUENTE};
  line-height: 1.2;
`

const ZonaLogo = styled.div`
  display: flex;
  align-items: center;
  padding: 0 18px;
  background: ${AZUL_OSCURO};
  flex: none;
`

const Titulo = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  padding: 0 16px;
  font-size: 15px;
  font-weight: 600;
  min-width: 0;
  @media (max-width: 599px) {
    visibility: hidden;
  }
`

const Usuario = styled.div`
  display: flex;
  align-items: center;
  padding: 0 16px;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 45%;
`

export function ZenitNavbar(props: NavbarProps) {
  const usuario = useCurrentUser()
  return (
    <>
      <Banda>
        <ZonaLogo title="Inmobiliaria Zenit">
          <ZenitLogo height={26} />
        </ZonaLogo>
        <Titulo>Panel de la web</Titulo>
        {usuario?.name ? <Usuario>{usuario.name}</Usuario> : null}
      </Banda>
      {props.renderDefault(props)}
    </>
  )
}
