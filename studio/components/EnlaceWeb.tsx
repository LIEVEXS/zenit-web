import {useEditState, type ObjectInputProps} from 'sanity'
import styled from 'styled-components'
import {enlaceWeb} from '../env'

// Arriba de cada ficha, el enlace a su página en la web. Solo si está subida: un borrador no tiene página.
export function FichaConEnlace(props: ObjectInputProps) {
  const id = (props.value as {_id?: string} | undefined)?._id?.replace(/^drafts\./, '')
  return (
    <>
      {id ? <EnlaceWeb id={id} /> : null}
      {props.renderDefault(props)}
    </>
  )
}

function EnlaceWeb({id}: {id: string}) {
  const {published} = useEditState(id, 'propiedad')
  if (!published || published.publicado === false || typeof published.ref !== 'string') return null
  return (
    <Enlace>
      <a href={enlaceWeb(published.ref)} target="_blank" rel="noreferrer">
        Ver en la web ↗
      </a>
      <span>Lo que subas tarda 1 o 2 minutos en verse.</span>
    </Enlace>
  )
}

const Enlace = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 0 0 24px;
  color: #56656f;
  font: 15px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 16px;
    border: 2px solid #285f82;
    border-radius: 8px;
    color: #285f82;
    font-size: 16px;
    font-weight: 700;
    text-decoration: none;
  }
  a:hover {
    background: #e3eef5;
  }
  a:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
