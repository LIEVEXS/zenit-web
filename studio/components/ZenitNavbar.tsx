import {useEffect, useRef, useState} from 'react'
import {useCurrentUser, useWorkspace} from 'sanity'
import {IntentLink, useRouter} from 'sanity/router'
import styled from 'styled-components'
import {TIPOS} from '../schemaTypes/propiedad'
import {ZenitLogo} from './ZenitLogo'

// Barra azul de arriba, como la del panel antiguo: logo ZENIT a la izquierda y el nombre del usuario a la derecha.
// Sustituye por completo a la barra de Sanity, que traía menús que la oficina no usa y que salían en inglés.
// Para buscar un inmueble: menú de la izquierda › "Todas las propiedades" › "Buscar en la lista".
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
  border: 0;
  cursor: pointer;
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
  @media (max-width: 599px) {
    display: none;
  }
`

const Menu = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 6px;
`

const BotonSubir = styled.button`
  appearance: none;
  border: 0;
  border-radius: 6px;
  min-height: 34px;
  padding: 0 14px;
  background: #fff;
  color: ${AZUL_OSCURO};
  font: 700 15px/1.2 ${FUENTE};
  white-space: nowrap;
  cursor: pointer;
  &:hover {
    background: #e8f1f7;
  }
  &:focus-visible {
    outline: 3px solid #ffd166;
    outline-offset: 2px;
  }
`

const Lista = styled.div`
  position: absolute;
  top: 100%;
  right: 6px;
  z-index: 1000;
  min-width: 210px;
  padding: 6px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 8px 28px rgb(0 0 0 / 28%);
  a {
    display: block;
    padding: 12px 14px;
    border-radius: 5px;
    color: #1f2a30;
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
  }
  a:hover,
  a:focus-visible {
    background: ${AZUL};
    color: #fff;
    outline: none;
  }
`

const Salir = styled.button`
  appearance: none;
  border: 0;
  background: transparent;
  color: #fff;
  padding: 0 14px;
  font: 14px/1.2 ${FUENTE};
  text-decoration: underline;
  cursor: pointer;
`

const NOMBRES: Record<string, string> = {piso: 'Un piso', casa: 'Una casa', local: 'Un local', negocio: 'Un negocio', solar: 'Un solar o terreno'}

// Botón "+ Subir inmueble": abre la ficha vacía del tipo elegido, con la referencia ya puesta.
function SubirInmueble() {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAbierto(false)
      boton.current?.focus()
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  return (
    <Menu ref={caja}>
      <BotonSubir ref={boton} type="button" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        + Subir inmueble
      </BotonSubir>
      {abierto ? (
        <Lista>
          {TIPOS.map((t) => (
            <IntentLink key={t.value} intent="create" params={{type: 'propiedad', template: `propiedad-${t.value}`}} onClick={() => setAbierto(false)}>
              {NOMBRES[t.value] ?? t.title}
            </IntentLink>
          ))}
        </Lista>
      ) : null}
    </Menu>
  )
}

export const ZenitNavbar = () => <Barra titulo="Panel de la web" conSubir />
export const ZenitNavbarSencilla = () => <Barra titulo="Mis inmuebles" />

function Barra({titulo, conSubir = false}: {titulo: string; conSubir?: boolean}) {
  const usuario = useCurrentUser()
  const {auth} = useWorkspace()
  const router = useRouter()
  // Dentro de la página de Sanity la sesión la lleva Sanity; el botón solo hace falta cuando el panel va suelto.
  const suelto = typeof window !== 'undefined' && window.self === window.top
  return (
    <Banda>
      <ZonaLogo as="button" type="button" title="Volver al menú principal" onClick={() => router.navigateUrl({path: router.resolvePathFromState({tool: 'structure'})})}>
        <ZenitLogo height={26} />
      </ZonaLogo>
      <Titulo>{titulo}</Titulo>
      {conSubir ? <SubirInmueble /> : null}
      {usuario?.name ? <Usuario>{usuario.name}</Usuario> : null}
      {suelto && auth.logout ? (
        <Salir type="button" onClick={() => auth.logout?.()}>
          Salir
        </Salir>
      ) : null}
    </Banda>
  )
}
