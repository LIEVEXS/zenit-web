export type Pieza = {
  _id: string
  ref?: string
  titulo?: string
  zona?: string
  precio?: number
  ocultarPrecio?: boolean
  destacado?: boolean
  orden?: number
  estado?: string
  publicado?: boolean
  fecha?: string
  foto?: string
}
export const seVe = (p: Pieza) => p.publicado !== false && p.estado !== 'vendido'

/** El mismo orden que usa la web (web/src/lib/cms.ts, «ordenar»): si cambia uno, cambia el otro. */
export function ordenWeb(piezas: Pieza[], aMano?: string[] | null): Pieza[] {
  const sitio = new Map((aMano ?? []).map((id, i) => [id, i]))
  return [...piezas].sort((a, b) => {
    if (sitio.size) return (sitio.get(a._id) ?? -1) - (sitio.get(b._id) ?? -1) || (b.fecha ?? '').localeCompare(a.fecha ?? '')
    if (Boolean(a.destacado) !== Boolean(b.destacado)) return a.destacado ? -1 : 1
    if (a.destacado) return (a.orden ?? 99) - (b.orden ?? 99)
    return ((b.ocultarPrecio ? 0 : b.precio) ?? 0) - ((a.ocultarPrecio ? 0 : a.precio) ?? 0)
  })
}

/** Lista para guardar: los que se ven, en su orden nuevo; los que hoy no se ven conservan su hueco para cuando vuelvan. */
export function listaParaGuardar(todas: Pieza[], nuevo: string[], aMano?: string[] | null): string[] {
  const cola = [...nuevo]
  const puestos = new Set(nuevo)
  return ordenWeb(todas, aMano).map((p) => (puestos.has(p._id) ? cola.shift()! : p._id))
}
