import {useEffect, useState} from 'react'
import {set, unset, useClient, type ArrayOfPrimitivesInputProps} from 'sanity'
import styled from 'styled-components'
import {apiVersion} from '../env'
import {CARACTERISTICAS} from '../schemaTypes/caracteristicas'

// Características para marcar, más un recuadro para escribir las que falten. Las escritas a mano se guardan tal cual
// (la web las enseña así en todos los idiomas) y desde entonces salen también en los demás inmuebles.
const igual = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const TITULOS = new Map(CARACTERISTICAS.map((c) => [c.value, c.title]))

export function Caracteristicas(props: ArrayOfPrimitivesInputProps) {
  const client = useClient({apiVersion})
  const [propias, setPropias] = useState<string[]>([])
  const [texto, setTexto] = useState('')
  const marcadas = (props.value ?? []) as string[]

  useEffect(() => {
    let vivo = true
    client
      .fetch<string[] | null>('array::unique(*[_type == "propiedad"].caracteristicas[])')
      .then((r) => vivo && setPropias((r ?? []).filter((c) => c && !TITULOS.has(c))))
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [client])

  const opciones = [...new Set([...TITULOS.keys(), ...[...propias, ...marcadas].filter((c) => !TITULOS.has(c)).sort((a, b) => a.localeCompare(b, 'es'))])]
  const guardar = (lista: string[]) => props.onChange(lista.length ? set(lista) : unset())
  const alternar = (c: string) => guardar(marcadas.includes(c) ? marcadas.filter((x) => x !== c) : [...marcadas, c])

  const anadir = () => {
    const limpio = texto.trim().replace(/\s+/g, ' ')
    if (!limpio) return
    const nueva = limpio[0].toUpperCase() + limpio.slice(1)
    // Si ya existe con otro nombre interno o sin tilde, se marca esa en vez de duplicarla.
    const clave = opciones.find((o) => igual(TITULOS.get(o) ?? o) === igual(nueva)) ?? nueva
    if (!marcadas.includes(clave)) guardar([...marcadas, clave])
    if (!TITULOS.has(clave)) setPropias((p) => (p.includes(clave) ? p : [...p, clave]))
    setTexto('')
  }

  return (
    <Caja>
      <div className="lista">
        {opciones.map((c) => (
          <label key={c}>
            <input type="checkbox" checked={marcadas.includes(c)} disabled={props.readOnly} onChange={() => alternar(c)} />
            {TITULOS.get(c) ?? c}
          </label>
        ))}
      </div>
      <div className="nueva">
        <input
          type="text"
          aria-label="Escribe una característica nueva"
          placeholder="Otra: escríbela aquí"
          maxLength={60}
          value={texto}
          disabled={props.readOnly}
          onChange={(e) => setTexto(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            anadir()
          }}
        />
        <button type="button" disabled={props.readOnly || !texto.trim()} onClick={anadir}>
          Añadir
        </button>
      </div>
    </Caja>
  )
}

const Caja = styled.div`
  display: grid;
  gap: 14px;
  color: #1f2a30;
  font: 16px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  .lista {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 2px 14px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  input[type='checkbox'] {
    flex: none;
    width: 22px;
    height: 22px;
    margin: 0;
    appearance: auto; /* Sanity las deja sin dibujar */
    accent-color: #285f82;
  }
  .nueva {
    display: flex;
    gap: 8px;
  }
  input[type='text'] {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    height: 48px;
    padding: 0 12px;
    border: 1px solid #8b9aa5;
    border-radius: 8px;
    background: #fff;
    color: inherit;
    font: inherit;
  }
  .nueva button {
    min-height: 48px;
    padding: 0 18px;
    border: 0;
    border-radius: 8px;
    background: #285f82;
    color: #fff;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  .nueva button:disabled {
    background: #dfe6ea;
    color: #56656f;
    cursor: default;
  }
  input:focus-visible,
  button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
