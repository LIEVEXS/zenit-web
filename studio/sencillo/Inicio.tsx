import {useCallback, useEffect, useMemo, useState} from 'react'
import {useClient} from 'sanity'
import {IntentLink} from 'sanity/router'
import styled from 'styled-components'
import {apiVersion, enlaceWeb} from '../env'
import {TIPOS} from '../schemaTypes/propiedad'

// Pantalla única de la oficina: subir un inmueble, quitarlo de la web y volver a subirlo.
type Fila = {
  _id: string
  ref?: string
  tipo?: string
  titulo?: string
  precio?: number
  operacion?: string
  estado?: string
  publicado?: boolean
  zona?: string
  foto?: string
  fecha?: string
}
type Inmueble = Fila & {id: string; enBorrador: boolean; subido: boolean; situacion: 'web' | 'fuera' | 'sinTerminar'}

const CONSULTA = `*[_type == "propiedad" && !(_id in path("versions.**"))]{
  _id, ref, tipo, "titulo": coalesce(titulo.es, gancho.es), precio, operacion, estado, publicado,
  "zona": coalesce(lugar, municipio), "foto": fotos[0].asset->url, "fecha": coalesce(fechaPublicacion, _createdAt)
}`

const NOMBRES: Record<string, string> = {piso: 'Piso', casa: 'Casa', local: 'Local', negocio: 'Negocio', solar: 'Solar o terreno'}
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Junta la versión subida y el borrador de cada inmueble: manda lo subido y se avisa si hay cambios sin subir.
export function agrupar(filas: Fila[]): Inmueble[] {
  const grupos = new Map<string, {subida?: Fila; borrador?: Fila}>()
  for (const f of filas) {
    const id = f._id.replace(/^drafts\./, '')
    const g = grupos.get(id) ?? {}
    if (f._id.startsWith('drafts.')) g.borrador = f
    else g.subida = f
    grupos.set(id, g)
  }
  return [...grupos.entries()]
    .map(([id, {subida, borrador}]) => {
      const f = (subida ?? borrador)!
      const visible = subida && subida.publicado !== false && subida.estado !== 'vendido'
      return {...f, id, enBorrador: Boolean(borrador), subido: Boolean(subida), situacion: subida ? (visible ? 'web' : 'fuera') : 'sinTerminar'} as Inmueble
    })
    .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))
}

export function Inicio() {
  const client = useClient({apiVersion})
  const [filas, setFilas] = useState<Fila[] | null>(null)
  const [fallo, setFallo] = useState('')
  const [aviso, setAviso] = useState('')
  const [eligiendo, setEligiendo] = useState(false)
  const [confirmando, setConfirmando] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [buscar, setBuscar] = useState('')

  const cargar = useCallback(async () => {
    try {
      setFilas(await client.fetch<Fila[]>(CONSULTA, {}, {perspective: 'raw'}))
      setFallo('')
    } catch {
      setFallo('No se han podido cargar los inmuebles. Comprueba que tienes internet y vuelve a intentarlo.')
    }
  }, [client])

  useEffect(() => {
    void cargar()
    let espera: ReturnType<typeof setTimeout> | undefined
    const sub = client.listen('*[_type == "propiedad"]', {}, {visibility: 'query', includeResult: false}).subscribe({
      next: () => {
        clearTimeout(espera)
        espera = setTimeout(() => void cargar(), 400)
      },
      error: () => undefined,
    })
    return () => {
      clearTimeout(espera)
      sub.unsubscribe()
    }
  }, [client, cargar])

  const inmuebles = useMemo(() => agrupar(filas ?? []), [filas])
  const filtrados = useMemo(() => {
    const q = sinTildes(buscar.trim())
    return q ? inmuebles.filter((i) => sinTildes([i.ref, i.titulo, i.zona].filter(Boolean).join(' ')).includes(q)) : inmuebles
  }, [inmuebles, buscar])

  const hacer = async (i: Inmueble, accion: 'quitar' | 'subir' | 'borrar') => {
    setOcupado(i.id)
    setConfirmando('')
    setAviso('')
    setFallo('')
    try {
      if (accion === 'borrar') {
        await client.delete(`drafts.${i.id}`)
        setAviso('Borrador borrado.')
      } else {
        const cambios = accion === 'quitar' ? {publicado: false} : {publicado: true, ...(i.estado === 'vendido' ? {estado: 'disponible'} : {})}
        const t = client.transaction().patch(i.id, (p) => p.set(cambios))
        if (i.enBorrador) t.patch(`drafts.${i.id}`, (p) => p.set(cambios))
        await t.commit()
        setAviso(accion === 'quitar' ? 'Quitado. En 1 o 2 minutos deja de verse en la web.' : 'Subido. En 1 o 2 minutos se ve en la web.')
      }
      await cargar()
    } catch {
      setFallo('No se ha podido guardar el cambio. Vuelve a intentarlo.')
    } finally {
      setOcupado('')
    }
  }

  const grupo = (titulo: string, situacion: Inmueble['situacion']) => {
    const lista = filtrados.filter((i) => i.situacion === situacion)
    if (!lista.length) return null
    return (
      <section>
        <h2>
          {titulo} ({lista.length})
        </h2>
        <ul>
          {lista.map((i) => (
            <Ficha key={i.id}>
              <IntentLink intent="edit" params={{id: i.id, type: 'propiedad'}} className="datos">
                {i.foto ? <img src={`${i.foto}?w=240&h=180&fit=crop&auto=format`} alt="" loading="lazy" /> : <span className="sinfoto">Sin foto</span>}
                <span className="texto">
                  <strong>{i.titulo || (i.tipo && NOMBRES[i.tipo]) || 'Sin título'}</strong>
                  <span>{[i.precio ? `${miles(i.precio)} €${i.operacion === 'alquiler' ? ' al mes' : ''}` : 'Consultar precio', i.zona, i.ref].filter(Boolean).join(' · ')}</span>
                  {i.estado === 'vendido' ? <em>{i.operacion === 'alquiler' ? 'Alquilado' : 'Vendido'}</em> : null}
                  {i.estado === 'reservado' ? <em>Reservado</em> : null}
                  {i.subido && i.enBorrador ? <em>Tiene cambios sin subir</em> : null}
                  <span className="cambiar">Cambiar datos o fotos</span>
                </span>
              </IntentLink>
              <div className="botones">
                {situacion === 'web' && i.ref && confirmando !== i.id && ocupado !== i.id ? (
                  <a className="ver" href={enlaceWeb(i.ref)} target="_blank" rel="noreferrer" aria-label={`Ver ${i.titulo || i.ref} en la web`}>
                    Ver en la web ↗
                  </a>
                ) : null}
                {ocupado === i.id ? (
                  <span>Guardando…</span>
                ) : confirmando === i.id ? (
                  <>
                    <Boton type="button" $rojo onClick={() => void hacer(i, situacion === 'web' ? 'quitar' : 'borrar')}>
                      {situacion === 'web' ? 'Sí, quitar' : 'Sí, borrar'}
                    </Boton>
                    <Boton type="button" onClick={() => setConfirmando('')}>
                      No
                    </Boton>
                  </>
                ) : situacion === 'fuera' ? (
                  <Boton type="button" $verde onClick={() => void hacer(i, 'subir')}>
                    Volver a subir
                  </Boton>
                ) : (
                  <Boton type="button" onClick={() => setConfirmando(i.id)}>
                    {situacion === 'web' ? 'Quitar de la web' : 'Borrar'}
                  </Boton>
                )}
              </div>
            </Ficha>
          ))}
        </ul>
      </section>
    )
  }

  return (
    <Pagina>
      <div className="dentro">
        <Subir type="button" aria-expanded={eligiendo} onClick={() => setEligiendo((v) => !v)}>
          + Subir un inmueble
        </Subir>
        {eligiendo ? (
          <Tipos>
            {TIPOS.map((t) => (
              <IntentLink key={t.value} intent="create" params={{type: 'propiedad', template: `propiedad-${t.value}`}} onClick={() => setEligiendo(false)}>
                {NOMBRES[t.value] ?? t.title}
              </IntentLink>
            ))}
          </Tipos>
        ) : null}

        <div role="status">{aviso ? <Mensaje>{aviso}</Mensaje> : null}</div>
        {fallo ? (
          <Mensaje $mal role="alert">
            {fallo}{' '}
            <button type="button" onClick={() => void cargar()}>
              Reintentar
            </button>
          </Mensaje>
        ) : null}

        {filas === null ? (
          fallo ? null : <p>Cargando…</p>
        ) : (
          <>
            <Buscador type="search" aria-label="Buscar un inmueble" placeholder="Buscar por zona, título o referencia" value={buscar} onChange={(e) => setBuscar(e.currentTarget.value)} />
            {grupo('Sin terminar', 'sinTerminar')}
            {grupo('En la web', 'web')}
            {grupo('Fuera de la web', 'fuera')}
            {filtrados.length ? null : <p>No hay ningún inmueble con esa búsqueda.</p>}
          </>
        )}
      </div>
    </Pagina>
  )
}

const AZUL = '#285f82'
const FUENTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const Pagina = styled.div`
  height: 100%;
  overflow: auto;
  container-type: inline-size;
  background: #f4f7f9;
  color: #1f2a30;
  font: 17px/1.4 ${FUENTE};
  .dentro {
    max-width: 860px;
    margin: 0 auto;
    padding: 18px 16px 60px;
  }
  h2 {
    margin: 26px 0 10px;
    font-size: 19px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 10px;
  }
`

const Subir = styled.button`
  width: 100%;
  min-height: 64px;
  border: 0;
  border-radius: 10px;
  background: ${AZUL};
  color: #fff;
  font: 700 21px/1.2 ${FUENTE};
  cursor: pointer;
  &:hover {
    background: #1f4d6a;
  }
  &:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`

const Tipos = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
  margin-top: 8px;
  a {
    display: grid;
    place-items: center;
    min-height: 56px;
    border: 2px solid ${AZUL};
    border-radius: 10px;
    background: #fff;
    color: ${AZUL};
    font-weight: 700;
    text-align: center;
    text-decoration: none;
  }
  a:hover,
  a:focus-visible {
    background: #e3eef5;
  }
`

const Buscador = styled.input`
  box-sizing: border-box;
  width: 100%;
  min-height: 48px;
  margin-top: 16px;
  padding: 0 14px;
  border: 1px solid #8b9aa5;
  border-radius: 10px;
  background: #fff;
  color: inherit;
  font: inherit;
`

const Mensaje = styled.p<{$mal?: boolean}>`
  margin: 14px 0 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: ${(p) => (p.$mal ? '#fde8e6' : '#e2f3e8')};
  color: ${(p) => (p.$mal ? '#8a1c12' : '#0b5130')};
  font-weight: 600;
`

const Ficha = styled.li`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid #d5dee4;
  border-radius: 10px;
  background: #fff;
  .datos {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 14px;
    align-items: center;
    color: inherit;
    text-decoration: none;
  }
  img,
  .sinfoto {
    flex: none;
    width: 112px;
    height: 84px;
    border-radius: 7px;
    object-fit: cover;
    background: #e3e9ed;
  }
  .sinfoto {
    display: grid;
    place-items: center;
    font-size: 14px;
  }
  .texto {
    min-width: 0;
    display: grid;
    gap: 2px;
    overflow-wrap: anywhere;
  }
  .texto > span {
    color: #4b5a64;
    font-size: 15px;
  }
  .texto > .cambiar {
    color: ${AZUL};
    text-decoration: underline;
  }
  em {
    font-style: normal;
    font-size: 15px;
    font-weight: 700;
    color: #96450c;
  }
  .botones {
    flex: none;
    display: flex;
    gap: 8px;
  }
  .ver {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 46px;
    padding: 0 14px;
    border: 2px solid ${AZUL};
    border-radius: 8px;
    color: ${AZUL};
    font: 700 16px/1.2 ${FUENTE};
    text-align: center;
    text-decoration: none;
  }
  .ver:hover {
    background: #e3eef5;
  }
  .ver:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
  @container (max-width: 680px) {
    flex-direction: column;
    align-items: stretch;
    .botones > * {
      flex: 1;
    }
  }
`

const Boton = styled.button<{$rojo?: boolean; $verde?: boolean}>`
  min-height: 46px;
  padding: 0 16px;
  border: 2px solid ${(p) => (p.$rojo ? '#a92a1c' : p.$verde ? '#0b6b3c' : '#8b9aa5')};
  border-radius: 8px;
  background: ${(p) => (p.$rojo ? '#a92a1c' : p.$verde ? '#0b6b3c' : '#fff')};
  color: ${(p) => (p.$rojo || p.$verde ? '#fff' : '#1f2a30')};
  font: 700 16px/1.2 ${FUENTE};
  cursor: pointer;
  &:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
