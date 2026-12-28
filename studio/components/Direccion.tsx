import {useCallback, useEffect, useRef, useState, type KeyboardEvent} from 'react'
import {set, unset, useClient, useFormValue, type ObjectInputProps} from 'sanity'
import styled from 'styled-components'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {apiVersion} from '../env'
import {RADIO, buscar, centroPublico, idPrivado, type Candidato, type Punto} from './direccionPrivada'

// Dirección exacta del inmueble: se escribe o se marca en el mapa. Se guarda cerrada, solo para el panel;
// en la ficha pública queda el centro del círculo de 250 m, que nunca es la casa.
const SANXENXO: Punto = {lat: 42.401, lng: -8.806}

export function Direccion(props: ObjectInputProps) {
  const {onChange, readOnly} = props
  const circulo = props.value as Partial<Punto> | undefined
  const client = useClient({apiVersion})
  const id = idPrivado(String(useFormValue(['_id']) ?? ''))
  const municipio = String(useFormValue(['municipio']) ?? '')
  const [calle, setCalle] = useState('')
  const [casa, setCasa] = useState<Punto | null>(null)
  const [lista, setLista] = useState<Candidato[]>([])
  const [aviso, setAviso] = useState('')
  const [mal, setMal] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const mapa = useRef<{map: L.Map; capa: L.LayerGroup} | null>(null)
  const di = (t: string, error = false) => (setAviso(t), setMal(error))

  useEffect(() => {
    let vivo = true
    client
      .fetch<(Punto & {direccion?: string}) | null>('*[_id == $id][0]{direccion, lat, lng}', {id}, {perspective: 'raw'})
      .then((d) => {
        if (!vivo || !d) return
        setCalle(d.direccion ?? '')
        if (d.lat && d.lng) setCasa({lat: d.lat, lng: d.lng})
      })
      .catch(() => vivo && di('No se ha podido leer la dirección guardada. Recarga la página antes de cambiarla.', true))
    return () => {
      vivo = false
    }
  }, [client, id])

  const guardar = useCallback(
    async (p: Punto, texto: string) => {
      setOcupado(true)
      setLista([])
      try {
        // Primero lo privado: si esto falla, la web no cambia.
        await client.createOrReplace({_id: id, _type: 'direccionPrivada', direccion: texto, lat: p.lat, lng: p.lng})
        setCasa(p)
        const c = centroPublico(p, circulo)
        if (c.lat !== circulo?.lat || c.lng !== circulo?.lng) onChange(set({...circulo, ...c}))
        di('Dirección guardada. Pulsa «Subir a la web» para que salga el círculo. Si el punto no está justo encima, arrástralo.')
      } catch {
        di('No se ha podido guardar la dirección. Vuelve a intentarlo.', true)
      } finally {
        setOcupado(false)
      }
    },
    [client, id, circulo, onChange],
  )
  const quitar = async () => {
    setOcupado(true)
    try {
      await client.delete(id)
      onChange(unset())
      setCasa(null)
      setCalle('')
      di('Dirección quitada. La web usará solo la zona.')
    } catch {
      di('No se ha podido quitar. Vuelve a intentarlo.', true)
    } finally {
      setOcupado(false)
    }
  }
  const busca = async () => {
    if (calle.trim().length < 3) return di('Escribe la calle y el número.', true)
    setOcupado(true)
    di('Buscando…')
    try {
      const r = await buscar(calle, municipio)
      setLista(r)
      di(r.length ? 'Elige la que sea:' : 'No la encuentro. Acércate en el mapa y toca encima de la casa: vale igual.')
    } catch {
      di('El buscador no responde. Toca encima de la casa en el mapa: vale igual.', true)
    } finally {
      setOcupado(false)
    }
  }

  // El mapa llama siempre a la última versión de guardar
  const alMarcar = useRef<(p: Punto) => void>(() => undefined)
  alMarcar.current = (p) => {
    if (!readOnly && !ocupado) void guardar(p, calle.trim())
  }
  useEffect(() => {
    if (!caja.current || mapa.current) return
    const map = L.map(caja.current, {center: SANXENXO, zoom: 13, maxZoom: 19, scrollWheelZoom: false})
    map.attributionControl.setPrefix(false)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      referrerPolicy: 'strict-origin-when-cross-origin', // el panel no manda su dirección y OpenStreetMap la exige
    }).addTo(map)
    map.on('click', (e) => alMarcar.current({lat: e.latlng.lat, lng: e.latlng.lng}))
    mapa.current = {map, capa: L.layerGroup().addTo(map)}
    const ob = new ResizeObserver(() => map.invalidateSize())
    ob.observe(caja.current)
    return () => {
      ob.disconnect()
      map.remove()
      mapa.current = null
    }
  }, [])
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    m.capa.clearLayers()
    if (circulo?.lat && circulo?.lng) L.circle([circulo.lat, circulo.lng], {radius: RADIO, color: '#FF4800', weight: 2, fillOpacity: 0.12, interactive: false}).addTo(m.capa)
    if (casa) {
      const icon = L.divIcon({className: '', iconSize: [30, 30], html: '<span style="display:block;width:22px;height:22px;border:4px solid #fff;border-radius:50%;background:#285f82;box-shadow:0 2px 8px rgba(0,0,0,.5)"></span>'})
      const pin = L.marker(casa, {draggable: !readOnly, icon, alt: 'La casa'}).addTo(m.capa)
      pin.on('dragend', () => alMarcar.current({lat: pin.getLatLng().lat, lng: pin.getLatLng().lng}))
    }
  }, [casa, circulo?.lat, circulo?.lng, readOnly])
  useEffect(() => {
    if (casa) mapa.current?.map.setView(casa, Math.max(mapa.current.map.getZoom(), 16))
  }, [casa])

  return (
    <Caja>
      <div className="fila">
        <input
          type="text" aria-label="Calle y número" placeholder="Calle y número" value={calle} disabled={readOnly} autoComplete="off"
          onChange={(e) => setCalle(e.currentTarget.value)}
          onKeyDown={(e: KeyboardEvent) => e.key === 'Enter' && (e.preventDefault(), void busca())}
        />
        <button type="button" disabled={readOnly || ocupado} onClick={() => void busca()}>Buscar</button>
      </div>
      <p role="status" className={mal ? 'mal' : ''}>{aviso || (casa ? 'Dirección puesta. Puedes arrastrar el punto.' : 'Escribe la calle y el número, o toca encima de la casa en el mapa.')}</p>
      {lista.length ? (
        <ul>
          {lista.map((c) => (
            <li key={`${c.texto}${c.lat}`}>
              <button type="button" disabled={ocupado} onClick={() => void guardar({lat: c.lat, lng: c.lng}, calle.trim())}>{c.texto}{c.aproximado ? ' (sin número exacto)' : ''}</button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mapa" ref={caja} />
      <p>Azul: la casa, solo la ves tú. Naranja: lo que se ve en la web.</p>
      {casa ? <button type="button" className="quitar" disabled={readOnly || ocupado} onClick={() => void quitar()}>Quitar la dirección</button> : null}
    </Caja>
  )
}

const Caja = styled.div`
  display: grid;
  gap: 10px;
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: #1f2a30;
  p { margin: 0; font-size: 15px; }
  .mal { color: #8a1c12; font-weight: 600; }
  .fila { display: flex; gap: 8px; }
  input { flex: 1; min-width: 0; min-height: 46px; box-sizing: border-box; padding: 0 12px; border: 1px solid #8b9aa5; border-radius: 8px; background: #fff; color: inherit; font: inherit; }
  button { min-height: 46px; padding: 0 16px; border: 2px solid #285f82; border-radius: 8px; background: #285f82; color: #fff; font: 700 16px/1.2 inherit; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: default; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
  li button { width: 100%; background: #fff; color: #285f82; text-align: left; }
  .quitar { justify-self: start; border-color: #8b9aa5; background: #fff; color: #1f2a30; }
  .mapa { position: relative; z-index: 0; isolation: isolate; height: 340px; border-radius: 10px; overflow: hidden; background: #dce5eb; }
  :focus-visible { outline: 3px solid #e8762c; outline-offset: 2px; }
`
