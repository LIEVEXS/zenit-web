import {useEffect, useState} from 'react'
import {unset, useClient, type FieldProps} from 'sanity'
import styled from 'styled-components'
import {apiVersion} from '../env'

// Características borradas de la lista desde el propio panel. Es un documento suelto, común a todos los inmuebles y sin
// pantalla propia: se cambia con la X de cada una. La web también lo lee para no enseñar su «No».
const ID = 'opcionesPanel'
const CONSULTA = '*[_id == "opcionesPanel"][0].quitadas'

export function useQuitadas() {
  const client = useClient({apiVersion})
  const [quitadas, setQuitadas] = useState<string[]>([])

  useEffect(() => {
    let vivo = true
    const leer = () =>
      client
        .fetch<string[] | null>(CONSULTA)
        .then((r) => vivo && setQuitadas(r ?? []))
        .catch(() => undefined)
    leer()
    // Si se borra una desde otra parte de la ficha (o desde otro ordenador), se entera sin recargar.
    const s = client.listen('*[_id == "opcionesPanel"]', {}, {visibility: 'query'}).subscribe({next: leer, error: () => undefined})
    return () => {
      vivo = false
      s.unsubscribe()
    }
  }, [client])

  const cambiar = async (c: string, quitar: boolean) => {
    const ahora = (await client.fetch<string[] | null>(CONSULTA)) ?? []
    const lista = quitar ? [...new Set([...ahora, c])] : ahora.filter((x) => x !== c)
    await client.transaction().createIfNotExists({_id: ID, _type: 'opcionesPanel'}).patch(ID, (p) => p.set({quitadas: lista})).commit({visibility: 'sync'})
    setQuitadas(lista)
  }
  return {quitadas, cambiar}
}

/** Campo suelto con su X para borrarlo de todas las fichas. Si un inmueble ya tiene el dato, ahí se sigue viendo. */
export function CampoQuitable(props: FieldProps) {
  const {quitadas, cambiar} = useQuitadas()
  const [fallo, setFallo] = useState(false)
  if (quitadas.includes(props.name) && props.value == null) return null
  const borrar = async () => {
    try {
      await cambiar(props.name, true)
      setFallo(false)
      if (props.value != null) props.inputProps.onChange(unset())
    } catch {
      setFallo(true)
    }
  }
  return (
    <Campo>
      <div>{props.renderDefault(props)}</div>
      {!props.inputProps.readOnly && (
        <button type="button" aria-label={`Borrar ${props.title} de las fichas`} title="Borrar de las fichas" onClick={borrar}>
          ×
        </button>
      )}
      {fallo && <p role="alert">No se ha podido borrar. Comprueba la conexión y vuelve a intentarlo.</p>}
    </Campo>
  )
}

const Campo = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: 4px;
  > button {
    width: 40px;
    height: 36px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: #6b7a84;
    font: 700 20px/1 sans-serif;
    cursor: pointer;
  }
  > button:hover {
    background: #fde8e6;
    color: #a92a1c;
  }
  > button:focus-visible {
    outline: 3px solid #e8762c;
  }
  p {
    grid-column: 1 / -1;
    margin: 0;
    color: #a92a1c;
    font: 700 15px/1.3 sans-serif;
  }
`
