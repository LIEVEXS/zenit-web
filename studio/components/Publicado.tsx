import {useState} from 'react'
import {useClient, useEditState, type SanityClient} from 'sanity'
import styled from 'styled-components'
import {apiVersion, enlaceWeb} from '../env'

// «Publicado: Sí / No». Con «No» el anuncio se guarda entero y deja de verse en la web; con «Sí» vuelve tal como estaba.
type Situacion = {id: string; enBorrador: boolean; estado?: string}

export async function ponerPublicado(client: SanityClient, i: Situacion, si: boolean) {
  // Volver a publicar algo vendido lo pone otra vez disponible: si no, seguiría sin verse.
  const cambios = si ? {publicado: true, ...(i.estado === 'vendido' ? {estado: 'disponible'} : {})} : {publicado: false}
  const t = client.transaction().patch(i.id, (p) => p.set(cambios))
  if (i.enBorrador) t.patch(`drafts.${i.id}`, (p) => p.set(cambios))
  await t.commit()
}

export function SiNo({valor, ocupado, nombre, onCambio}: {valor: boolean; ocupado?: boolean; nombre?: string; onCambio: (si: boolean) => void}) {
  return (
    <Control role="group" aria-label={nombre ? `Publicado en la web: ${nombre}` : 'Publicado en la web'}>
      <span>{ocupado ? 'Guardando…' : 'Publicado'}</span>
      {[true, false].map((v) => (
        <button key={String(v)} type="button" className={v ? 'si' : 'no'} aria-pressed={valor === v} disabled={ocupado} onClick={() => valor !== v && onCambio(v)}>
          {v ? 'Sí' : 'No'}
        </button>
      ))}
    </Control>
  )
}

/** Arriba de la ficha de un inmueble ya subido: publicado sí o no, y el enlace a su página. Un borrador no tiene ni lo uno ni lo otro. */
export function PublicadoYEnlace({id}: {id: string}) {
  const client = useClient({apiVersion})
  const {published, draft} = useEditState(id, 'propiedad')
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)
  if (!published) return null
  const visible = published.publicado !== false && published.estado !== 'vendido'

  const cambiar = async (si: boolean) => {
    setOcupado(true)
    setFallo(false)
    try {
      await ponerPublicado(client, {id, enBorrador: Boolean(draft), estado: published.estado as string}, si)
    } catch {
      setFallo(true)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Barra>
      <SiNo valor={visible} ocupado={ocupado} onCambio={(si) => void cambiar(si)} />
      {visible && typeof published.ref === 'string' ? (
        <a href={enlaceWeb(published.ref)} target="_blank" rel="noreferrer">
          Ver en la web ↗
        </a>
      ) : null}
      {fallo ? (
        <p role="alert">No se ha podido cambiar. Comprueba la conexión y vuelve a intentarlo.</p>
      ) : (
        <p>{visible ? 'Los cambios tardan 1 o 2 minutos en verse.' : 'No se ve en la web. Está guardado entero: pulsa «Sí» cuando quieras volver a publicarlo.'}</p>
      )}
    </Barra>
  )
}

const FUENTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const Control = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font: 700 16px/1.2 ${FUENTE};
  color: #1f2a30;
  > span {
    margin-right: 6px;
  }
  button {
    min-width: 52px;
    min-height: 46px;
    padding: 0 12px;
    border: 2px solid #8b9aa5;
    border-radius: 8px;
    background: #fff;
    color: #4b5a64;
    font: inherit;
    cursor: pointer;
  }
  button.si[aria-pressed='true'] {
    border-color: #0b6b3c;
    background: #0b6b3c;
    color: #fff;
  }
  button.no[aria-pressed='true'] {
    border-color: #96450c;
    background: #96450c;
    color: #fff;
  }
  button:disabled {
    cursor: progress;
    opacity: 0.6;
  }
  button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`

const Barra = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin: 0 0 24px;
  padding: 12px 14px;
  border: 1px solid #d5dee4;
  border-radius: 10px;
  background: #f4f7f9;
  a {
    display: inline-flex;
    align-items: center;
    min-height: 42px;
    padding: 0 16px;
    border: 2px solid #285f82;
    border-radius: 8px;
    background: #fff;
    color: #285f82;
    font: 700 16px/1.2 ${FUENTE};
    text-decoration: none;
  }
  a:hover {
    background: #e3eef5;
  }
  a:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
  p {
    flex-basis: 100%;
    margin: 0;
    color: #4b5a64;
    font: 15px/1.35 ${FUENTE};
  }
  p[role='alert'] {
    color: #8a1c12;
    font-weight: 700;
  }
`
