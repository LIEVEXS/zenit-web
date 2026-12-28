import {useCallback, useEffect, useState} from 'react'
import {useClient} from 'sanity'
import styled from 'styled-components'
import {apiVersion, enlaceWeb, projectId} from '../env'
import {guardarEnAjustes, type Horario} from './enAjustes'

// «Visitas»: lo que piden los clientes desde la web y el horario que se les ofrece.
// Los nombres y teléfonos vienen de la base privada de los formularios (contactos/visitas.js), nunca de Sanity, que es pública.
// Aquí no se avisa a nadie: la oficina llama al cliente y marca lo que han acordado.
type Visita = {
  id: string; nombre: string; telefono: string; email: string; mensaje: string; idioma: string
  estado: 'pedida' | 'confirmada' | 'cambiada' | 'anulada'; fecha: string; hora: string; antes: string; referencia: string; propiedad: string
}
type Orden = {id: string; accion: 'confirmar' | 'cambiar' | 'anular' | 'reabrir'; fecha?: string; hora?: string}

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const HORAS = Array.from({length: 12}, (_, i) => `${String(i + 9).padStart(2, '0')}:00`)
const IDIOMAS: Record<string, string> = {en: 'inglés', fr: 'francés', de: 'alemán', nl: 'neerlandés'}
// El mismo ejemplo que usa la web mientras no se guarde nada (contactos/visitas.js).
const EJEMPLO: Horario = {
  ejemplo: true, duracion: 60, antelacion: 24, dias: 21, cerrados: ['2027-01-01', '2027-01-06'],
  semana: [1, 2, 3, 4, 5].map((dia) => ({_key: `d${dia}`, dia, horas: ['10:00', '11:00', '12:00', '17:00', '18:00']})),
}
const dia = (f: string) => (f ? new Date(`${f}T00:00:00Z`).toLocaleDateString('es-ES', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'}).replace(',', '') : 'Sin día')
const ahora = () => new Date().toLocaleString('sv-SE', {timeZone: 'Europe/Madrid'}).slice(0, 16).replace(' ', 'T')

/** La sesión del panel, para demostrar a la base privada que quien pregunta es de la oficina. */
function pase(deCliente?: string) {
  if (deCliente) return deCliente
  try {
    return (JSON.parse(localStorage.getItem(`__studio_auth_token_${projectId}`) || '{}') as {token?: string}).token || ''
  } catch {
    return ''
  }
}

export function Visitas({visible = true, alContar}: {visible?: boolean; alContar?: (pendientes: number) => void}) {
  const client = useClient({apiVersion})
  const [visitas, setVisitas] = useState<Visita[] | null>(null)
  const [aviso, setAviso] = useState('')
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [abierta, setAbierta] = useState<{id: string; que: 'cambiar' | 'anular'; fecha: string; hora: string} | null>(null)

  const pedir = useCallback(
    async (orden?: Orden) => {
      const r = await fetch('/api/panel/visitas', {
        method: orden ? 'POST' : 'GET',
        headers: {authorization: `Bearer ${pase(client.config().token)}`, ...(orden ? {'content-type': 'application/json'} : {})},
        body: orden && JSON.stringify(orden),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'No se han podido cargar las visitas. Vuelve a intentarlo.')
      return j as {visitas: Visita[]}
    },
    [client],
  )
  const cargar = useCallback(async () => {
    try {
      const j = await pedir()
      setVisitas(j.visitas)
      setFallo('')
    } catch (e) {
      setFallo(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'No hay conexión. Comprueba internet y vuelve a intentarlo.')
    }
  }, [pedir])

  useEffect(() => {
    void cargar()
    const mirar = () => document.visibilityState === 'visible' && void cargar()
    const reloj = setInterval(mirar, 120000)
    document.addEventListener('visibilitychange', mirar)
    return () => {
      clearInterval(reloj)
      document.removeEventListener('visibilitychange', mirar)
    }
  }, [cargar])

  const hacer = async (orden: Orden, hecho: string) => {
    setOcupado(orden.id)
    setAviso('')
    setFallo('')
    try {
      await pedir(orden)
      setAbierta(null)
      setAviso(hecho)
      await cargar()
    } catch (e) {
      setFallo(e instanceof Error ? e.message : 'No se ha podido guardar. Vuelve a intentarlo.')
    } finally {
      setOcupado('')
    }
  }

  const ya = ahora()
  const porFecha = [...(visitas ?? [])].sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))
  const pasada = (v: Visita) => Boolean(v.fecha) && `${v.fecha}T${v.hora || '23:59'}` < ya
  const pendientes = porFecha.filter((v) => v.estado === 'pedida' && !pasada(v))
  const firmes = porFecha.filter((v) => (v.estado === 'confirmada' || v.estado === 'cambiada') && !pasada(v))
  const resto = porFecha.filter((v) => v.estado === 'anulada' || pasada(v)).reverse()
  const cuantas = pendientes.length
  useEffect(() => alContar?.(cuantas), [alContar, cuantas])

  const ficha = (v: Visita) => {
    const editando = abierta?.id === v.id ? abierta : null
    const espera = ocupado === v.id
    return (
      <Ficha key={v.id} $firme={v.estado === 'confirmada' || v.estado === 'cambiada'}>
        <p className="cuando">
          {dia(v.fecha)}
          {v.hora ? ` · ${v.hora}` : ''}
        </p>
        <p className="quien">
          <strong>{v.nombre}</strong> · {[v.telefono, v.email].filter(Boolean).join(' · ') || 'su mensaje está en el WhatsApp de la oficina. Si no ha escrito, anúlala.'}
          {IDIOMAS[v.idioma] ? ` · escribe en ${IDIOMAS[v.idioma]}` : ''}
        </p>
        {v.referencia ? (
          <p>
            <a href={enlaceWeb(v.referencia)} target="_blank" rel="noreferrer">
              {v.referencia}
            </a>{' '}
            {v.propiedad}
          </p>
        ) : null}
        {v.mensaje ? <p>{v.mensaje}</p> : null}
        {v.estado === 'cambiada' && v.antes ? <p className="nota">Cambiada. Había pedido: {v.antes.replace(/^(\d{4})-(\d\d)-(\d\d)/, '$3/$2/$1')}</p> : null}
        {v.estado === 'anulada' ? <p className="nota">Anulada</p> : null}
        <div className="botones">
          {v.telefono ? <a href={`tel:${v.telefono.replace(/[^\d+]/g, '')}`}>Llamar</a> : null}
          {pasada(v) ? null : v.estado === 'anulada' ? (
            <button type="button" disabled={espera} onClick={() => void hacer({id: v.id, accion: 'reabrir'}, 'Vuelve a estar por confirmar.')}>
              Recuperar
            </button>
          ) : (
            <>
              {v.estado === 'pedida' ? (
                <button type="button" className="si" disabled={espera} onClick={() => void hacer({id: v.id, accion: 'confirmar'}, `Confirmada. Esa hora ya no se ofrece en la web. A ${v.nombre} no le llega ningún aviso: díselo tú.`)}>
                  {espera ? 'Guardando…' : 'Confirmar'}
                </button>
              ) : null}
              <button type="button" aria-expanded={editando?.que === 'cambiar'} onClick={() => setAbierta(editando?.que === 'cambiar' ? null : {id: v.id, que: 'cambiar', fecha: v.fecha, hora: v.hora})}>
                Cambiar día u hora
              </button>
              <button type="button" aria-expanded={editando?.que === 'anular'} onClick={() => setAbierta(editando?.que === 'anular' ? null : {id: v.id, que: 'anular', fecha: '', hora: ''})}>
                Anular
              </button>
            </>
          )}
        </div>
        {editando?.que === 'cambiar' ? (
          <form
            className="editar"
            onSubmit={(e) => {
              e.preventDefault()
              void hacer({id: v.id, accion: 'cambiar', fecha: editando.fecha, hora: editando.hora}, `Cambiada al ${dia(editando.fecha)} a las ${editando.hora}. A ${v.nombre} no le llega ningún aviso: díselo tú.`)
            }}
          >
            <label>
              Día <input type="date" required min={ya.slice(0, 10)} value={editando.fecha} onChange={(e) => setAbierta({...editando, fecha: e.currentTarget.value})} />
            </label>
            <label>
              Hora <input type="time" required step={900} value={editando.hora} onChange={(e) => setAbierta({...editando, hora: e.currentTarget.value})} />
            </label>
            <button type="submit" className="si" disabled={espera}>
              Guardar y confirmar
            </button>
          </form>
        ) : null}
        {editando?.que === 'anular' ? (
          <div className="editar">
            <span>¿Anular la visita de {v.nombre}?</span>
            <button type="button" className="no" disabled={espera} onClick={() => void hacer({id: v.id, accion: 'anular'}, `Anulada. A ${v.nombre} no le llega ningún aviso: díselo tú.`)}>
              Sí, anular
            </button>
          </div>
        ) : null}
      </Ficha>
    )
  }

  return (
    <Pagina hidden={!visible}>
      <div className="dentro">
        <div role="status">{aviso ? <Mensaje>{aviso}</Mensaje> : null}</div>
        {fallo ? (
          <Mensaje $mal role="alert">
            {fallo}{' '}
            <button type="button" onClick={() => void cargar()}>
              Reintentar
            </button>
          </Mensaje>
        ) : null}
        {visitas === null ? (
          fallo ? null : <p>Cargando…</p>
        ) : (
          <>
            <h2>Por confirmar ({pendientes.length})</h2>
            {pendientes.length ? <ul>{pendientes.map(ficha)}</ul> : <p>No hay visitas por confirmar. Cuando alguien pida una en la web, sale aquí y te llega un correo.</p>}
            <h2>Confirmadas ({firmes.length})</h2>
            {firmes.length ? <ul>{firmes.map(ficha)}</ul> : <p>No hay visitas confirmadas.</p>}
            {resto.length ? (
              <details>
                <summary>Anuladas y pasadas ({resto.length})</summary>
                <ul>{resto.map(ficha)}</ul>
              </details>
            ) : null}
          </>
        )}
        <EditarHorario />
      </div>
    </Pagina>
  )
}

function EditarHorario() {
  const client = useClient({apiVersion})
  const [h, setH] = useState<Horario | null>(null)
  const [cambiado, setCambiado] = useState(false)
  const [nuevo, setNuevo] = useState('')
  const [estado, setEstado] = useState<{txt: string; mal?: boolean} | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    client
      .fetch<Horario | null>('*[_id == "ajustes"][0].visitas', {}, {perspective: 'published'})
      .then((v) => setH(v?.semana ? {...EJEMPLO, ...v, cerrados: v.cerrados ?? []} : EJEMPLO))
      .catch(() => setEstado({txt: 'No se ha podido cargar el horario. Vuelve a entrar en esta pantalla.', mal: true}))
  }, [client])

  if (!h) return estado ? <Mensaje $mal>{estado.txt}</Mensaje> : null
  const poner = (c: Partial<Horario>) => {
    setH({...h, ...c})
    setCambiado(true)
    setEstado(null)
  }
  const tocar = (d: number, hora: string) => {
    const suyas = h.semana.find((s) => s.dia === d)?.horas ?? []
    const horas = suyas.includes(hora) ? suyas.filter((x) => x !== hora) : [...suyas, hora].sort()
    poner({semana: [...h.semana.filter((s) => s.dia !== d), {_key: `d${d}`, dia: d, horas}].sort((a, b) => a.dia - b.dia)})
  }
  const guardar = async () => {
    setGuardando(true)
    try {
      const listo = {...h, ejemplo: false, cerrados: h.cerrados.filter((f) => f >= ahora().slice(0, 10)).sort()}
      await guardarEnAjustes(client, {visitas: listo})
      setH(listo)
      setCambiado(false)
      setEstado({txt: 'Horario guardado. En un par de minutos es el que se ofrece en la web.'})
    } catch {
      setEstado({txt: 'No se ha podido guardar el horario. Vuelve a intentarlo.', mal: true})
    } finally {
      setGuardando(false)
    }
  }
  const elegir = (nombre: string, campo: 'duracion' | 'antelacion' | 'dias', opciones: [number, string][]) => (
    <label>
      {nombre}
      <select value={h[campo]} onChange={(e) => poner({[campo]: Number(e.currentTarget.value)})}>
        {(opciones.some(([v]) => v === h[campo]) ? opciones : [...opciones, [h[campo], String(h[campo])] as [number, string]]).map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <Horas>
      <h2>Horario de visitas</h2>
      {h.ejemplo ? (
        <Mensaje $ojo>Este horario es de EJEMPLO: nadie lo ha decidido todavía. Marca las horas en las que de verdad enseñas propiedades y pulsa «Guardar horario».</Mensaje>
      ) : null}
      <p>Marca las horas a las que puede empezar una visita. Lo que no esté marcado no se ofrece en la web.</p>
      {DIAS.map((nombre, i) => {
        const suyas = h.semana.find((s) => s.dia === i + 1)?.horas ?? []
        return (
          <fieldset key={nombre}>
            <legend>{nombre}</legend>
            {[...new Set([...HORAS, ...suyas])].sort().map((hora) => (
              <button key={hora} type="button" aria-pressed={suyas.includes(hora)} aria-label={`${nombre} a las ${hora}`} onClick={() => tocar(i + 1, hora)}>
                {hora}
              </button>
            ))}
          </fieldset>
        )
      })}
      <div className="ajustes">
        {elegir('Cada visita ocupa', 'duracion', [[30, 'Media hora'], [60, '1 hora'], [90, 'Hora y media'], [120, '2 horas']])}
        {elegir('Pedir con al menos', 'antelacion', [[2, '2 horas de antelación'], [24, '1 día de antelación'], [48, '2 días de antelación'], [72, '3 días de antelación']])}
        {elegir('Se puede pedir hasta', 'dias', [[14, '2 semanas vista'], [21, '3 semanas vista'], [30, '1 mes vista'], [60, '2 meses vista']])}
      </div>
      <h3>Días cerrados</h3>
      <p>Festivos, vacaciones o días en los que no puedes.</p>
      <div className="cerrados">
        {h.cerrados.map((f) => (
          <span key={f}>
            {dia(f)}{' '}
            <button type="button" aria-label={`Quitar ${dia(f)}`} onClick={() => poner({cerrados: h.cerrados.filter((x) => x !== f)})}>
              Quitar
            </button>
          </span>
        ))}
        <input type="date" aria-label="Día cerrado" min={ahora().slice(0, 10)} value={nuevo} onChange={(e) => setNuevo(e.currentTarget.value)} />
        <button
          type="button"
          disabled={!nuevo || h.cerrados.includes(nuevo)}
          onClick={() => {
            poner({cerrados: [...h.cerrados, nuevo].sort()})
            setNuevo('')
          }}
        >
          Añadir día
        </button>
      </div>
      <button type="button" className="guardar" disabled={guardando || (!cambiado && !h.ejemplo)} onClick={() => void guardar()}>
        {guardando ? 'Guardando…' : cambiado || h.ejemplo ? 'Guardar horario' : 'Horario guardado'}
      </button>
      <div role="status">{estado ? <Mensaje $mal={estado.mal}>{estado.txt}</Mensaje> : null}</div>
    </Horas>
  )
}

const AZUL = '#285f82'
const FUENTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

const Pagina = styled.div`
  height: 100%;
  overflow: auto;
  box-sizing: border-box;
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
  summary {
    margin-top: 26px;
    min-height: 44px;
    font-weight: 700;
    cursor: pointer;
  }
  button,
  .botones a,
  input,
  select {
    box-sizing: border-box;
    min-height: 46px;
    border-radius: 8px;
    font: 600 16px/1.2 ${FUENTE};
  }
  button,
  .botones a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 16px;
    border: 2px solid #8b9aa5;
    background: #fff;
    color: #1f2a30;
    text-decoration: none;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.55;
    cursor: default;
  }
  button.si,
  button.guardar {
    border-color: ${AZUL};
    background: ${AZUL};
    color: #fff;
  }
  button.no {
    border-color: #a92a1c;
    background: #a92a1c;
    color: #fff;
  }
  input,
  select {
    padding: 0 10px;
    border: 1px solid #8b9aa5;
    background: #fff;
    color: inherit;
  }
  :focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`

const Ficha = styled.li<{$firme?: boolean}>`
  display: grid;
  gap: 6px;
  padding: 14px;
  border: 1px solid #d5dee4;
  border-left: 5px solid ${(p) => (p.$firme ? '#12804c' : '#e8762c')};
  border-radius: 10px;
  background: #fff;
  overflow-wrap: anywhere;
  p {
    margin: 0;
  }
  .cuando {
    font-size: 19px;
    font-weight: 700;
  }
  .cuando::first-letter {
    text-transform: uppercase;
  }
  p a {
    color: ${AZUL};
    font-weight: 700;
  }
  .nota {
    color: #96450c;
    font-weight: 600;
  }
  .botones,
  .editar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }
`

const Mensaje = styled.p<{$mal?: boolean; $ojo?: boolean}>`
  margin: 14px 0 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: ${(p) => (p.$mal ? '#fde8e6' : p.$ojo ? '#fdeedd' : '#e2f3e8')};
  color: ${(p) => (p.$mal ? '#8a1c12' : p.$ojo ? '#7a3506' : '#0b5130')};
  font-weight: 600;
`

const Horas = styled.section`
  margin-top: 34px;
  padding-top: 6px;
  border-top: 2px solid #d5dee4;
  h3 {
    margin: 22px 0 0;
    font-size: 17px;
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0 0 12px;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 6px;
    font-weight: 700;
  }
  fieldset button {
    min-height: 44px;
    padding: 0 9px;
    border-width: 1px;
  }
  fieldset button[aria-pressed='true'] {
    border-color: ${AZUL};
    background: ${AZUL};
    color: #fff;
  }
  .ajustes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
    margin-top: 18px;
  }
  .ajustes label {
    display: grid;
    gap: 4px;
    font-weight: 700;
  }
  .cerrados {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .cerrados span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding-left: 12px;
    border-radius: 8px;
    background: #dce5eb;
  }
  .guardar {
    width: 100%;
    margin-top: 22px;
    min-height: 56px;
    font-size: 18px;
  }
`
