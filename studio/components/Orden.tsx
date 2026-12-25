import {useCallback, useEffect, useRef, useState} from 'react'
import {useClient} from 'sanity'
import styled from 'styled-components'
import {DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent} from '@dnd-kit/core'
import {SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable} from '@dnd-kit/sortable'
import {CSS} from '@dnd-kit/utilities'
import {apiVersion} from '../env'
import {listaParaGuardar, ordenWeb, seVe, type Pieza} from './ordenWeb'

// «Ordenar la web»: las tarjetas como se ven en la web, para moverlas a mano. Se guarda todo junto con un botón,
// porque cada guardado vuelve a construir la web (1 o 2 minutos).
const CONSULTA = `{
  "piezas": *[_type == "propiedad"]{
    _id, ref, "titulo": coalesce(gancho.es, titulo.es), "zona": coalesce(lugar, municipio), precio, ocultarPrecio, destacado, orden, estado, publicado,
    "fecha": coalesce(fechaPublicacion, _createdAt), "foto": fotos[0].asset->url
  },
  "orden": *[_id == "opcionesPanel"][0].orden
}`
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export function Orden({visible = true, alCambiar}: {visible?: boolean; alCambiar?: (sinGuardar: boolean) => void}) {
  const client = useClient({apiVersion})
  const [datos, setDatos] = useState<{piezas: Pieza[]; orden?: string[] | null} | null>(null)
  const [lista, setLista] = useState<Pieza[]>([])
  const [cambiado, setCambiado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [fallo, setFallo] = useState('')
  const sinGuardar = useRef(false)
  sinGuardar.current = cambiado

  const cargar = useCallback(async () => {
    try {
      const d = await client.fetch<{piezas: Pieza[]; orden?: string[] | null}>(CONSULTA, {}, {perspective: 'published'})
      if (sinGuardar.current) return // no se pisa lo que se está moviendo
      setDatos(d)
      setLista(ordenWeb(d.piezas, d.orden).filter(seVe))
      setFallo('')
    } catch {
      setFallo('No se han podido cargar los inmuebles. Comprueba que tienes internet y vuelve a entrar.')
    }
  }, [client])

  useEffect(() => {
    if (visible) void cargar()
  }, [cargar, visible])

  useEffect(() => {
    alCambiar?.(cambiado)
    if (!cambiado) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [cambiado, alCambiar])

  const sensores = useSensors(
    useSensor(MouseSensor, {activationConstraint: {distance: 6}}),
    useSensor(TouchSensor, {activationConstraint: {delay: 220, tolerance: 8}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
  )

  const mover = (de: number, a: number) => {
    if (de < 0 || a < 0 || de === a) return
    setLista((l) => arrayMove(l, de, a))
    setCambiado(true)
    setAviso('')
  }
  const alSoltar = ({active, over}: DragEndEvent) => {
    if (over) mover(lista.findIndex((p) => p._id === active.id), lista.findIndex((p) => p._id === over.id))
  }

  const guardar = async () => {
    if (!datos) return
    setGuardando(true)
    setFallo('')
    try {
      const orden = listaParaGuardar(datos.piezas, lista.map((p) => p._id), datos.orden)
      await client.transaction().createIfNotExists({_id: 'opcionesPanel', _type: 'opcionesPanel'}).patch('opcionesPanel', (p) => p.set({orden})).commit({visibility: 'sync'})
      setDatos({...datos, orden})
      setCambiado(false)
      setAviso('Orden guardado. En 1 o 2 minutos se ve en la web.')
    } catch {
      setFallo('No se ha podido guardar el orden. Lo que has movido sigue aquí: vuelve a pulsar «Guardar orden».')
    } finally {
      setGuardando(false)
    }
  }
  const descartar = () => {
    if (!datos) return
    setLista(ordenWeb(datos.piezas, datos.orden).filter(seVe))
    setCambiado(false)
    setFallo('')
  }

  const nombre = (id: string | number) => lista.find((p) => p._id === id)?.titulo ?? 'el inmueble'
  const puesto = (id?: string | number) => lista.findIndex((p) => p._id === id) + 1

  return (
    <Pagina>
      <div className="dentro">
        <p className="ayuda">Arrastra las tarjetas hasta dejarlas como quieras verlas en la web. En el móvil, mantén el dedo un momento encima y muévela. Lo nuevo que subas sale el primero hasta que lo coloques.</p>
        <Guardar $activo={cambiado}>
          <span role={fallo ? 'alert' : 'status'} className={fallo ? 'mal' : ''}>
            {fallo || (cambiado ? 'Tienes cambios sin guardar.' : aviso || `${lista.length} inmuebles en la web.`)}
          </span>
          <button type="button" disabled={!cambiado || guardando} onClick={descartar}>
            Deshacer
          </button>
          <button type="button" className="guardar" disabled={!cambiado || guardando} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar orden'}
          </button>
        </Guardar>
        {datos === null ? (
          fallo ? null : <p>Cargando…</p>
        ) : (
          <DndContext
            sensors={sensores}
            collisionDetection={closestCenter}
            onDragEnd={alSoltar}
            accessibility={{
              screenReaderInstructions: {draggable: 'Pulsa la barra espaciadora para coger la tarjeta, muévela con las flechas y pulsa otra vez la barra para soltarla. Escape la deja donde estaba.'},
              announcements: {
                onDragStart: ({active}) => `Has cogido ${nombre(active.id)}, puesto ${puesto(active.id)}.`,
                onDragOver: ({active, over}) => (over ? `${nombre(active.id)}, sobre el puesto ${puesto(over.id)}.` : undefined),
                onDragEnd: ({active, over}) => `${nombre(active.id)} queda en el puesto ${puesto(over?.id ?? active.id)}.`,
                onDragCancel: ({active}) => `${nombre(active.id)} se queda donde estaba.`,
              },
            }}
          >
            <SortableContext items={lista.map((p) => p._id)} strategy={rectSortingStrategy}>
              <ol>
                {lista.map((p, i) => (
                  <Tarjeta key={p._id} p={p} n={i + 1} primero={() => mover(i, 0)} />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </Pagina>
  )
}

function Tarjeta({p, n, primero}: {p: Pieza; n: number; primero: () => void}) {
  const {attributes, listeners, setNodeRef, transform, transition, isDragging} = useSortable({id: p._id})
  return (
    <li ref={setNodeRef} style={{transform: CSS.Translate.toString(transform), transition}} className={isDragging ? 'cogida' : ''}>
      <div className="asa" {...attributes} {...listeners} aria-roledescription="tarjeta que se puede mover" aria-label={`Puesto ${n}: ${p.titulo ?? p.ref}`}>
        <span className="n">{n}</span>
        {p.destacado ? <span className="portada">★ Portada</span> : null}
        {p.foto ? <img src={`${p.foto}?w=420&h=300&fit=crop&auto=format`} alt="" draggable={false} loading="lazy" /> : <span className="sinfoto">Sin foto</span>}
        <span className="texto">
          <strong>{p.titulo || p.ref || 'Sin título'}</strong>
          <span>{[p.precio ? `${miles(p.precio)} €${p.ocultarPrecio ? ' (oculto)' : ''}` : 'Consultar precio', p.zona, p.ref].filter(Boolean).join(' · ')}</span>
          {p.estado === 'reservado' ? <span>Reservado</span> : null}
        </span>
      </div>
      {n > 1 ? (
        <button type="button" onClick={primero} aria-label={`Poner el primero: ${p.titulo ?? p.ref}`}>
          Poner el primero
        </button>
      ) : null}
    </li>
  )
}

const FUENTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const Pagina = styled.div`
  height: 100%;
  overflow: auto;
  container-type: inline-size;
  background: #f4f7f9;
  color: #1f2a30;
  font: 16px/1.4 ${FUENTE};
  .dentro {
    max-width: 1100px;
    margin: 0 auto;
    padding: 14px 16px 60px;
  }
  .ayuda {
    margin: 0 0 12px;
    color: #4b5a64;
  }
  ol {
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }
  li {
    display: flex;
    flex-direction: column;
    border: 1px solid #d5dee4;
    border-radius: 10px;
    background: #fff;
    overflow: hidden;
  }
  li.cogida {
    position: relative;
    z-index: 2;
    box-shadow: 0 12px 30px rgb(20 40 55 / 35%);
    outline: 3px solid #285f82;
  }
  .asa {
    position: relative;
    flex: 1;
    cursor: grab;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .cogida .asa {
    cursor: grabbing;
  }
  .asa:focus-visible,
  li button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: -3px;
  }
  img,
  .sinfoto {
    display: block;
    width: 100%;
    aspect-ratio: 7 / 5;
    object-fit: cover;
    background: #e3e9ed;
  }
  .sinfoto {
    display: grid;
    place-items: center;
  }
  .n,
  .portada {
    position: absolute;
    top: 8px;
    left: 8px;
    min-width: 34px;
    padding: 6px 8px;
    box-sizing: border-box;
    border-radius: 8px;
    background: #1f2a30;
    color: #fff;
    font-weight: 700;
    text-align: center;
  }
  .portada {
    left: auto;
    right: 8px;
    background: #fff;
    color: #96450c;
    font-size: 14px;
  }
  .texto {
    display: grid;
    gap: 3px;
    padding: 10px 12px 12px;
    overflow-wrap: anywhere;
  }
  .texto span {
    color: #4b5a64;
    font-size: 15px;
  }
  li button {
    min-height: 44px;
    border: 0;
    border-top: 1px solid #d5dee4;
    background: none;
    color: #285f82;
    font: 700 15px/1.2 ${FUENTE};
    cursor: pointer;
  }
  li button:hover {
    background: #e3eef5;
  }
  @container (max-width: 680px) {
    ol {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .texto strong {
      font-size: 15px;
    }
    .texto span {
      font-size: 14px;
    }
  }
`

const Guardar = styled.div<{$activo: boolean}>`
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 2px solid ${(p) => (p.$activo ? '#e8762c' : '#d5dee4')};
  border-radius: 10px;
  background: #fff;
  > span {
    flex: 1 1 200px;
    font-weight: 700;
  }
  .mal {
    color: #8a1c12;
  }
  button {
    min-height: 46px;
    padding: 0 16px;
    border: 2px solid #8b9aa5;
    border-radius: 8px;
    background: #fff;
    color: #1f2a30;
    font: 700 16px/1.2 ${FUENTE};
    cursor: pointer;
  }
  button.guardar {
    border-color: #0b6b3c;
    background: #0b6b3c;
    color: #fff;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
