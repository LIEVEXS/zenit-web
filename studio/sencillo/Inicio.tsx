import {useCallback, useEffect, useMemo, useState} from 'react'
import {useClient} from 'sanity'
import {IntentLink} from 'sanity/router'
import styled from 'styled-components'
import {apiVersion, enlaceWeb} from '../env'
import {Orden} from '../components/Orden'
import {SiNo, ponerPublicado} from '../components/Publicado'
import {Visitas} from '../components/Visitas'
import {idPrivado} from '../components/direccionPrivada'
import {TIPOS} from '../schemaTypes/propiedad'

// Pantalla única de la oficina: subir un inmueble, publicarlo o no, y ordenar cómo salen en la web.
type Fila = {
  _id: string
  ref?: string
  tipo?: string
  titulo?: string
  precio?: number
  ocultarPrecio?: boolean
  operacion?: string
  estado?: string
  publicado?: boolean
  zona?: string
  foto?: string
  fecha?: string
}
type Inmueble = Fila & {id: string; enBorrador: boolean; subido: boolean; situacion: 'web' | 'fuera' | 'sinTerminar'}

const CONSULTA = `*[_type == "propiedad" && !(_id in path("versions.**"))]{
  _id, ref, tipo, "titulo": coalesce(titulo.es, gancho.es), precio, ocultarPrecio, operacion, estado, publicado,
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
  const [filtro, setFiltro] = useState({operacion: '', tipo: '', zona: ''})
  const [vista, setVista] = useState<'lista' | 'orden' | 'visitas'>('lista')
  const [porConfirmar, setPorConfirmar] = useState(0)
  const [abierta, setAbierta] = useState(false) // la galería: una vez abierta no se desmonta, para no perder lo movido sin guardar
  const [sinGuardar, setSinGuardar] = useState(false)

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
  const zonas = useMemo(() => [...new Set(inmuebles.map((i) => i.zona).filter((z): z is string => Boolean(z)))].sort((a, b) => a.localeCompare(b, 'es')), [inmuebles])
  const filtrados = useMemo(() => {
    const q = sinTildes(buscar.trim())
    return inmuebles.filter(
      (i) =>
        (!q || sinTildes([i.ref, i.titulo, i.zona].filter(Boolean).join(' ')).includes(q)) &&
        (!filtro.operacion || (i.operacion ?? 'venta') === filtro.operacion) &&
        (!filtro.tipo || i.tipo === filtro.tipo) &&
        (!filtro.zona || i.zona === filtro.zona),
    )
  }, [inmuebles, buscar, filtro])

  const hacer = async (i: Inmueble, accion: 'quitar' | 'subir' | 'borrar') => {
    setOcupado(i.id)
    setConfirmando('')
    setAviso('')
    setFallo('')
    try {
      if (accion === 'borrar') {
        await client.delete(`drafts.${i.id}`)
        await client.delete(idPrivado(i.id)).catch(() => undefined)
        setAviso('Borrador borrado.')
      } else {
        await ponerPublicado(client, i, accion === 'subir')
        setAviso(accion === 'quitar' ? 'Ya no está publicado: en 1 o 2 minutos deja de verse en la web. Se guarda entero.' : 'Publicado. En 1 o 2 minutos se ve en la web.')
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
                  <span>{[i.precio ? `${miles(i.precio)} €${i.operacion === 'alquiler' ? ' al mes' : ''}${i.ocultarPrecio ? ' (oculto)' : ''}` : 'Consultar precio', i.zona, i.ref].filter(Boolean).join(' · ')}</span>
                  {i.estado === 'vendido' ? <em>{i.operacion === 'alquiler' ? 'Alquilado' : 'Vendido'}</em> : null}
                  {i.estado === 'reservado' ? <em>Reservado</em> : null}
                  {i.subido && i.enBorrador ? <em>Tiene cambios sin subir</em> : null}
                  <span className="cambiar">Cambiar datos o fotos</span>
                </span>
              </IntentLink>
              <div className="botones">
                {situacion === 'web' && i.ref ? (
                  <a className="ver" href={enlaceWeb(i.ref)} target="_blank" rel="noreferrer" aria-label={`Ver ${i.titulo || i.ref} en la web`}>
                    Ver en la web ↗
                  </a>
                ) : null}
                {i.subido ? (
                  <SiNo valor={situacion === 'web'} ocupado={ocupado === i.id} nombre={i.titulo || i.ref} onCambio={(si) => void hacer(i, si ? 'subir' : 'quitar')} />
                ) : ocupado === i.id ? (
                  <span>Borrando…</span>
                ) : confirmando === i.id ? (
                  <>
                    <Boton type="button" $rojo onClick={() => void hacer(i, 'borrar')}>
                      Sí, borrar
                    </Boton>
                    <Boton type="button" onClick={() => setConfirmando('')}>
                      No
                    </Boton>
                  </>
                ) : (
                  <Boton type="button" onClick={() => setConfirmando(i.id)}>
                    Borrar
                  </Boton>
                )}
              </div>
            </Ficha>
          ))}
        </ul>
      </section>
    )
  }

  const pestanas = (
    <Pestanas aria-label="Vista">
      <button type="button" aria-pressed={vista === 'lista'} onClick={() => setVista('lista')}>
        Lista
      </button>
      <button type="button" aria-pressed={vista === 'orden'} onClick={() => (setAbierta(true), setVista('orden'))}>
        Ordenar la web{sinGuardar && vista === 'lista' ? ' (sin guardar)' : ''}
      </button>
      <button type="button" aria-pressed={vista === 'visitas'} onClick={() => setVista('visitas')}>
        Visitas{porConfirmar ? ` (${porConfirmar})` : ''}
      </button>
    </Pestanas>
  )
  const elegir = (campo: keyof typeof filtro, nombre: string, opciones: [string, string][]) => (
    <select aria-label={nombre} value={filtro[campo]} onChange={(e) => setFiltro({...filtro, [campo]: e.currentTarget.value})}>
      <option value="">{nombre}: todo</option>
      {opciones.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )

  return (
    <Partida>
      {pestanas}
      {abierta ? (
        <div hidden={vista !== 'orden'}>
          <Orden visible={vista === 'orden'} alCambiar={setSinGuardar} />
        </div>
      ) : null}
      <Visitas visible={vista === 'visitas'} alContar={setPorConfirmar} />
    <Pagina hidden={vista !== 'lista'}>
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
            {['garaje', 'trastero'].map((t) => (
              <IntentLink key={t} intent="create" params={{type: 'propiedad', template: `propiedad-${t}`}} onClick={() => setEligiendo(false)}>
                {t === 'garaje' ? 'Garaje' : 'Trastero'}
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
            <Filtros>
              {elegir('operacion', 'Operación', [['venta', 'Venta'], ['alquiler', 'Alquiler']])}
              {elegir('tipo', 'Tipo', TIPOS.map((t) => [t.value, NOMBRES[t.value] ?? t.title]))}
              {elegir('zona', 'Zona', zonas.map((z) => [z, z]))}
            </Filtros>
            {grupo('Sin terminar', 'sinTerminar')}
            {grupo('Publicados', 'web')}
            {grupo('No publicados', 'fuera')}
            {filtrados.length ? null : <p>No hay ningún inmueble con esa búsqueda o esos filtros.</p>}
          </>
        )}
      </div>
    </Pagina>
    </Partida>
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
    padding: 4px 16px 60px;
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

const Partida = styled.div`
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding-top: 14px;
  box-sizing: border-box;
  background: #f4f7f9;
  > [hidden] {
    display: none;
  }
  > div {
    min-height: 0;
  }
  > nav {
    width: calc(100% - 32px);
    max-width: 860px;
    margin: 0 auto;
  }
`

const Pestanas = styled.nav`
  display: grid;
  grid-template-columns: 1fr 1.4fr 1fr;
  gap: 4px;
  margin-bottom: 14px;
  padding: 4px;
  box-sizing: border-box;
  border-radius: 10px;
  background: #dce5eb;
  button {
    min-height: 46px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: #1f2a30;
    font: 700 17px/1.2 ${FUENTE};
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    background: #fff;
    color: ${AZUL};
    box-shadow: 0 1px 3px rgb(20 40 55 / 25%);
  }
  button:focus-visible {
    outline: 3px solid #e8762c;
  }
`

const Filtros = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
  margin-top: 8px;
  select {
    min-height: 46px;
    min-width: 0;
    padding: 0 10px;
    border: 1px solid #8b9aa5;
    border-radius: 10px;
    background: #fff;
    color: inherit;
    font: 16px/1.2 ${FUENTE};
  }
  select:focus-visible {
    outline: 3px solid #e8762c;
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
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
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

const Boton = styled.button<{$rojo?: boolean}>`
  min-height: 46px;
  padding: 0 16px;
  border: 2px solid ${(p) => (p.$rojo ? '#a92a1c' : '#8b9aa5')};
  border-radius: 8px;
  background: ${(p) => (p.$rojo ? '#a92a1c' : '#fff')};
  color: ${(p) => (p.$rojo ? '#fff' : '#1f2a30')};
  font: 700 16px/1.2 ${FUENTE};
  cursor: pointer;
  &:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
