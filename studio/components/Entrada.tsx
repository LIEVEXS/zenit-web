import type {ComponentType} from 'react'
import {createAuthStore} from 'sanity'
import styled from 'styled-components'
import {dataset, projectId} from '../env'
import {ZenitLogo} from './ZenitLogo'

// Pantalla de inicio de sesión en español para el panel en su dirección propia (ver publicar-panel.mjs).
// Solo cambia lo que se ve: de la sesión se sigue encargando Sanity, igual que en su pantalla original.
const enlace = (proveedor: 'google' | 'sanity', vuelta: string) =>
  `https://api.sanity.io/v1/auth/login/${proveedor}?${new URLSearchParams({origin: window.location.origin + vuelta, projectId, type: 'dual'})}`

const Entrada: ComponentType<{redirectPath?: string; basePath?: string}> = ({redirectPath, basePath}) => {
  const vuelta = redirectPath || basePath || '/'
  return (
    <Fondo>
      <main>
        <div className="logo">
          <ZenitLogo height={44} />
        </div>
        <h1>Mis inmuebles</h1>
        <p>Entra para subir o quitar inmuebles de la web.</p>
        <a className="boton" href={enlace('google', vuelta)}>
          Entrar con Google
        </a>
        <a className="otro" href={enlace('sanity', vuelta)}>
          Entrar con correo y contraseña
        </a>
      </main>
    </Fondo>
  )
}

export const sesionPropia = () => ({...createAuthStore({projectId, dataset, loginMethod: 'dual'}), LoginComponent: Entrada})

const Fondo = styled.div`
  /* A pantalla completa: tapa el marco de Sanity, que lleva enlaces en inglés. */
  position: fixed;
  inset: 0;
  z-index: 1000;
  overflow: auto;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  padding: 20px;
  background: #f4f7f9;
  color: #1f2a30;
  font: 18px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  main {
    box-sizing: border-box;
    width: 100%;
    max-width: 400px;
    padding-bottom: 28px;
    overflow: hidden;
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 8px 30px rgb(31 42 48 / 14%);
    text-align: center;
  }
  .logo {
    display: grid;
    place-items: center;
    padding: 22px;
    background: #285f82;
    color: #fff;
  }
  h1 {
    margin: 24px 24px 6px;
    font-size: 26px;
    line-height: 1.2;
  }
  p {
    margin: 0 24px 22px;
  }
  .boton {
    display: grid;
    place-items: center;
    min-height: 60px;
    margin: 0 24px 18px;
    border-radius: 10px;
    background: #285f82;
    color: #fff;
    font-size: 20px;
    font-weight: 700;
    text-decoration: none;
  }
  .boton:hover {
    background: #1f4d6a;
  }
  .otro {
    display: inline-block;
    padding: 10px;
    color: #285f82;
    font-size: 16px;
  }
  a:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
