import {Fragment, useEffect, useState} from 'react'
import {set, unset, useClient, useFormValue, type ArrayOfPrimitivesInputProps} from 'sanity'
import styled from 'styled-components'
import {apiVersion} from '../env'
import {CARACTERISTICAS} from '../schemaTypes/caracteristicas'
import {useQuitadas} from './quitadas'

// Características para marcar, más un recuadro para escribir las que falten. Las escritas a mano se guardan tal cual
// (la web las enseña así en todos los idiomas) y desde entonces salen también en los demás inmuebles.
const igual = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const TITULOS = new Map(CARACTERISTICAS.flatMap((c) => [[c.value, c.title] as const, ...(c.tipos ?? []).map((x) => [`${c.value}:${x.value}`, x.title] as const)]))
const TIPOS = new Map(CARACTERISTICAS.map((c) => [c.value, (c.tipos ?? []).map((x) => `${c.value}:${x.value}`)]))

// Campos sueltos de la ficha que también se borran y recuperan desde aquí.
const CAMPOS = new Map([['anoConstruccion', 'Año de construcción']])
const nombre = (c: string) => TITULOS.get(c) ?? CAMPOS.get(c) ?? c

export function Caracteristicas(props: ArrayOfPrimitivesInputProps) {
  const client = useClient({apiVersion})
  const {quitadas, cambiar} = useQuitadas()
  const [propias, setPropias] = useState<string[]>([])
  const [usos, setUsos] = useState<Record<string, number>>({})
  const [borrada, setBorrada] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState('')
  const [texto, setTexto] = useState('')
  const marcadas = (props.value ?? []) as string[]
  const tipo = useFormValue(['tipo']) as string | undefined
  // Si ya estaba marcada se sigue viendo, para poder quitarla.
  const principales = CARACTERISTICAS.filter((c) => !(tipo && c.menosEn?.includes(tipo)) || marcadas.includes(c.value)).map((c) => c.value)

  useEffect(() => {
    let vivo = true
    client
      .fetch<{c: string[] | null; a: number | null}[]>('*[_type == "propiedad"]{"c": caracteristicas, "a": anoConstruccion}')
      .then((r) => {
        if (!vivo) return
        const n: Record<string, number> = {}
        for (const p of r) for (const c of [...new Set(p.c ?? []), ...(p.a ? ['anoConstruccion'] : [])]) n[c] = (n[c] ?? 0) + 1
        setUsos(n)
        setPropias(Object.keys(n).filter((c) => !TITULOS.has(c) && !CAMPOS.has(c)))
      })
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [client])

  const opciones = [...new Set([...principales, ...[...propias, ...marcadas].filter((c) => !TITULOS.has(c)).sort((a, b) => a.localeCompare(b, 'es'))])].filter((c) => !quitadas.includes(c) || marcadas.includes(c))
  const guardar = (lista: string[]) => props.onChange(lista.length ? set(lista) : unset())
  // Marcar un tipo marca también su característica; quitar la característica quita sus tipos.
  const marcar = (c: string) => guardar([...new Set([...marcadas, ...(TITULOS.has(c) ? [c.split(':')[0]] : []), c])])
  const alternar = (c: string) => (marcadas.includes(c) ? guardar(marcadas.filter((x) => x !== c && !TIPOS.get(c)?.includes(x))) : marcar(c))

  const quitarDeLaLista = async (c: string, quitar: boolean) => {
    setOcupado(true)
    setFallo('')
    try {
      await cambiar(c, quitar)
      if (quitar && marcadas.includes(c)) alternar(c)
      setBorrada(quitar ? c : '')
    } catch {
      setFallo(`No se ha podido ${quitar ? 'borrar' : 'recuperar'} «${nombre(c)}». Comprueba la conexión y vuelve a intentarlo.`)
    }
    setOcupado(false)
  }

  const anadir = () => {
    const limpio = texto.trim().replace(/\s+/g, ' ')
    if (!limpio) return
    const nueva = limpio[0].toUpperCase() + limpio.slice(1)
    // Si ya existe con otro nombre interno o sin tilde, se marca esa en vez de duplicarla.
    const clave = [...opciones, ...TITULOS.keys()].find((o) => igual(TITULOS.get(o) ?? o) === igual(nueva)) ?? nueva
    if (!marcadas.includes(clave)) marcar(clave)
    const base = TITULOS.has(clave) ? clave.split(':')[0] : clave
    if (quitadas.includes(base)) void quitarDeLaLista(base, false) // escribirla otra vez la recupera
    if (!TITULOS.has(clave)) setPropias((p) => (p.includes(clave) ? p : [...p, clave]))
    setTexto('')
  }

  const casilla = (c: string) => (
    <label key={c}>
      <input type="checkbox" checked={marcadas.includes(c)} disabled={props.readOnly} onChange={() => alternar(c)} />
      {TITULOS.get(c) ?? c}
    </label>
  )

  return (
    <Caja>
      <div className="lista">
        {opciones.map((c) => (
          <Fragment key={c}>
            <div className="fila">
              {casilla(c)}
              {!props.readOnly && (
                <button type="button" className="x" disabled={ocupado} aria-label={`Borrar ${nombre(c)} de la lista`} title="Borrar de la lista" onClick={() => quitarDeLaLista(c, true)}>
                  ×
                </button>
              )}
            </div>
            {marcadas.includes(c) && !!TIPOS.get(c)?.length && (
              <fieldset>
                <legend>{`${TITULOS.get(c)}: ¿de qué tipo?`}</legend>
                <div className="lista">{TIPOS.get(c)!.map((x) => casilla(x))}</div>
              </fieldset>
            )}
          </Fragment>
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
      <div role="status">
        {borrada && quitadas.includes(borrada) ? (
          <p className="aviso">
            <span>
              {`«${nombre(borrada)}» ya no sale en la lista.`}
              {!!usos[borrada] && ` ${usos[borrada] === 1 ? 'Un inmueble que ya la tenía subida' : `${usos[borrada]} inmuebles que ya la tenían subida`} la conserva${usos[borrada] === 1 ? '' : 'n'} hasta que se la quites.`}
            </span>
            <button type="button" disabled={ocupado} onClick={() => quitarDeLaLista(borrada, false)}>
              Deshacer
            </button>
          </p>
        ) : null}
      </div>
      {fallo && <p role="alert">{fallo}</p>}
      {quitadas.length > 0 && !props.readOnly && (
        <details>
          <summary>{`Borradas (${quitadas.length})`}</summary>
          {quitadas.map((c) => (
            <button key={c} type="button" disabled={ocupado} onClick={() => quitarDeLaLista(c, false)}>
              {`Recuperar ${nombre(c)}`}
            </button>
          ))}
        </details>
      )}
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
    grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr));
    grid-auto-flow: dense; /* los tipos ocupan la fila entera sin dejar huecos */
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
  fieldset {
    grid-column: 1 / -1;
    min-width: 0;
    margin: 4px 0 10px;
    padding: 8px 14px 10px;
    border: 1px solid #c6d3db;
    border-radius: 8px;
  }
  legend {
    padding: 0 6px;
    font-weight: 700;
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
  .fila {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .fila label {
    flex: 1;
    min-width: 0;
  }
  .x {
    flex: none;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: #6b7a84;
    font: 700 20px/1 sans-serif;
    cursor: pointer;
  }
  .x:hover {
    background: #fde8e6;
    color: #a92a1c;
  }
  p {
    margin: 0;
  }
  .aviso {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 14px;
    padding: 10px 14px;
    border-radius: 8px;
    background: #eaf1f5;
  }
  .aviso button,
  details button {
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid #285f82;
    border-radius: 8px;
    background: #fff;
    color: #285f82;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  details button {
    margin: 4px 8px 4px 0;
  }
  summary {
    min-height: 40px;
    line-height: 40px;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.6;
  }
  [role='alert'] {
    color: #a92a1c;
    font-weight: 700;
  }
  input:focus-visible,
  button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
