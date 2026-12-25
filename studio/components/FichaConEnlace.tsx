import type {ObjectInputProps} from 'sanity'
import {PublicadoYEnlace} from './Publicado'

// Arriba de cada ficha: si está publicada o no, y el enlace a su página en la web.
export function FichaConEnlace(props: ObjectInputProps) {
  const id = (props.value as {_id?: string} | undefined)?._id?.replace(/^drafts\./, '')
  return (
    <>
      {id ? <PublicadoYEnlace id={id} /> : null}
      {props.renderDefault(props)}
    </>
  )
}
