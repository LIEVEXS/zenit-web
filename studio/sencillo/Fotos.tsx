import {useRef, useState, type ChangeEvent} from 'react'
import {insert, set, setIfMissing, useClient, type ArrayOfObjectsInputProps} from 'sanity'
import styled from 'styled-components'
import {apiVersion, dataset, projectId} from '../env'

// Botón para elegir muchas fotos de golpe (Sanity solo deja una a una, y en el móvil no se puede arrastrar).
// Se suben de una en una y en el orden elegido. Con esta lista de formatos el iPhone convierte solo las fotos HEIC.
const FORMATOS = 'image/jpeg,image/png,image/webp'
const clave = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12)

// La portada es la primera foto: aquí se cambia tocando otra, sin tener que arrastrarla.
type Foto = {_key: string; asset?: {_ref?: string}}
const miniatura = (f: Foto) => {
  const m = /^image-(.+)-(\w+)$/.exec(f.asset?._ref ?? '')
  return m ? `https://cdn.sanity.io/images/${projectId}/${dataset}/${m[1]}.${m[2]}?w=240&h=180&fit=crop&auto=format` : undefined
}

export function Fotos(props: ArrayOfObjectsInputProps) {
  const client = useClient({apiVersion})
  const entrada = useRef<HTMLInputElement>(null)
  const [estado, setEstado] = useState('')
  const [malas, setMalas] = useState<string[]>([])
  const [eligiendo, setEligiendo] = useState(false)
  const fotos = (props.value ?? []) as Foto[]
  const cuantas = fotos.length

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

  const ponerPrimera = (esta: Foto) => {
    props.onChange(set([esta, ...fotos.filter((f) => f !== esta)]))
    setEligiendo(false)
  }

  return (
    <Caja>
      <input ref={entrada} type="file" accept={FORMATOS} multiple hidden onChange={(e) => void subir(e)} />
      <button type="button" className="elegir" disabled={Boolean(estado) || props.readOnly} onClick={() => entrada.current?.click()}>
        {estado || (cuantas ? 'Añadir más fotos' : 'Elegir fotos')}
      </button>
      {malas.length ? <p role="alert">No se han podido subir: {malas.join(', ')}. Vuelve a elegirlas.</p> : null}
      {cuantas > 1 && !props.readOnly ? (
        <div className="portada">
          <img src={miniatura(fotos[0])} alt="Foto de portada" />
          <button type="button" aria-expanded={eligiendo} disabled={Boolean(estado)} onClick={() => setEligiendo((v) => !v)}>
            {eligiendo ? 'Dejar esta portada' : 'Cambiar la portada'}
          </button>
          {eligiendo ? (
            <>
              <p>Toca la foto que quieres de portada:</p>
              <div className="todas">
                {fotos.slice(1).map((f, n) => (
                  <button key={f._key} type="button" aria-label={`Poner de portada la foto ${n + 2}`} onClick={() => ponerPrimera(f)}>
                    <img src={miniatura(f)} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      {cuantas ? props.renderDefault({...props, arrayFunctions: () => null}) : null}
    </Caja>
  )
}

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
  .portada {
    display: grid;
    grid-template-columns: 120px 1fr;
    align-items: center;
    gap: 10px 14px;
  }
  .portada > p,
  .portada > .todas {
    grid-column: 1 / -1;
  }
  .portada > p {
    color: #1f2a30;
  }
  .portada img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: 7px;
    background: #e3e9ed;
  }
  .portada > button {
    justify-self: start;
    min-height: 46px;
    padding: 0 16px;
    border: 2px solid #285f82;
    border-radius: 8px;
    background: #fff;
    color: #285f82;
    font: 700 16px/1.2 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    cursor: pointer;
  }
  .todas {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 8px;
  }
  .todas button {
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    cursor: pointer;
  }
  .todas button:hover {
    outline: 3px solid #285f82;
  }
  .portada button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
  p {
    margin: 0;
    color: #8a1c12;
    font: 600 15px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  }
`
