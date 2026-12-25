import {createContext, useContext, useRef, useState, type ChangeEvent} from 'react'
import {insert, set, setIfMissing, useClient, type ArrayOfObjectsInputProps, type ObjectItemProps} from 'sanity'
import styled from 'styled-components'
import {apiVersion} from '../env'

// Botón para elegir muchas fotos de golpe (Sanity solo deja una a una, y en el móvil no se puede arrastrar).
// Se suben de una en una y en el orden elegido. Con esta lista de formatos el iPhone convierte solo las fotos HEIC.
const FORMATOS = 'image/jpeg,image/png,image/webp'
const clave = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12)

// La portada es la primera foto. Cada foto lleva su botón para ponerse la primera sin tener que arrastrarla.
const Portada = createContext<((clave: string) => void) | null>(null)

export function FotoItem(props: ObjectItemProps) {
  const poner = useContext(Portada)
  return (
    <Foto>
      {props.renderDefault(props)}
      {props.index === 0 ? (
        <span>Portada</span>
      ) : poner ? (
        <button type="button" onClick={() => poner(props.value._key)}>
          Poner de portada
        </button>
      ) : null}
    </Foto>
  )
}

export function Fotos(props: ArrayOfObjectsInputProps) {
  const client = useClient({apiVersion})
  const entrada = useRef<HTMLInputElement>(null)
  const [estado, setEstado] = useState('')
  const [malas, setMalas] = useState<string[]>([])
  const cuantas = props.value?.length ?? 0

  const subir = async (e: ChangeEvent<HTMLInputElement>) => {
    const ficheros = [...(e.currentTarget.files ?? [])]
    e.currentTarget.value = ''
    if (!ficheros.length) return
    const fallidas: string[] = []
    setMalas([])
    for (const [n, f] of ficheros.entries()) {
      setEstado(`Subiendo foto ${n + 1} de ${ficheros.length}… No cierres esta página.`)
      try {
        const asset = await client.assets.upload('image', f, {filename: f.name})
        props.onChange([setIfMissing([]), insert([{_type: 'image', _key: clave(), asset: {_type: 'reference', _ref: asset._id}}], 'after', [-1])])
      } catch {
        fallidas.push(f.name)
      }
    }
    setMalas(fallidas)
    setEstado('')
  }

  const ponerPrimera = (k: string) => {
    const fotos = props.value ?? []
    const esta = fotos.find((f) => f._key === k)
    if (esta) props.onChange(set([esta, ...fotos.filter((f) => f !== esta)]))
  }

  return (
    <Caja>
      <input ref={entrada} type="file" accept={FORMATOS} multiple hidden onChange={(e) => void subir(e)} />
      <button type="button" className="elegir" disabled={Boolean(estado) || props.readOnly} onClick={() => entrada.current?.click()}>
        {estado || (cuantas ? 'Añadir más fotos' : 'Elegir fotos')}
      </button>
      {malas.length ? <p role="alert">No se han podido subir: {malas.join(', ')}. Vuelve a elegirlas.</p> : null}
      {cuantas ? <Portada.Provider value={estado || props.readOnly ? null : ponerPrimera}>{props.renderDefault({...props, arrayFunctions: () => null})}</Portada.Provider> : null}
    </Caja>
  )
}

const Foto = styled.div`
  display: grid;
  align-content: start;
  gap: 4px;
  > span,
  > button {
    display: grid;
    place-items: center;
    min-height: 38px;
    border: 0;
    border-radius: 6px;
    background: #e3eef5;
    color: #285f82;
    font: 700 14px/1.2 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  }
  > span {
    background: #0b6b3c;
    color: #fff;
  }
  > button {
    cursor: pointer;
  }
  > button:focus-visible {
    outline: 3px solid #e8762c;
  }
`

const Caja = styled.div`
  display: grid;
  gap: 12px;
  .elegir {
    min-height: 56px;
    padding: 0 16px;
    border: 2px dashed #285f82;
    border-radius: 10px;
    background: #eef5f9;
    color: #285f82;
    font: 700 17px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    cursor: pointer;
  }
  .elegir:disabled {
    cursor: progress;
  }
  p {
    margin: 0;
    color: #8a1c12;
    font: 600 15px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  }
`
