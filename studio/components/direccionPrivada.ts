// La dirección exacta de cada inmueble. Los documentos cuyo identificador lleva un punto solo se leen con la sesión del
// panel, aunque el resto de la base sea pública. En la ficha (pública) solo queda el centro del círculo, movido al azar.
export type Punto = {lat: number; lng: number}
export const RADIO = 250
export const idPrivado = (id: string) => `privado.${id.replace(/^drafts\./, '')}`

export function metros(a: Punto, b: Punto): number {
  const x = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(x, (a.lat - b.lat) * 111_320)
}
/** Centro del círculo: entre 60 y 200 m de la casa, al azar. Si el que había aún vale, se conserva: cambiarlo cada vez daría pistas. */
export function centroPublico(casa: Punto, anterior?: Partial<Punto> | null, azar: () => number = Math.random): Punto {
  if (anterior?.lat != null && anterior?.lng != null) {
    const d = metros(casa, anterior as Punto)
    if (d >= 50 && d <= 210) return {lat: anterior.lat, lng: anterior.lng}
  }
  const ang = azar() * 2 * Math.PI
  const d = Math.sqrt(60 ** 2 + azar() * (200 ** 2 - 60 ** 2))
  return {
    lat: +(casa.lat + (d * Math.cos(ang)) / 111_320).toFixed(5),
    lng: +(casa.lng + (d * Math.sin(ang)) / (111_320 * Math.cos((casa.lat * Math.PI) / 180))).toFixed(5),
  }
}

export type Candidato = Punto & {texto: string; aproximado: boolean}
const BUSCADOR = 'https://www.cartociudad.es/geocoder/api/geocoder/candidates'
/** El callejero oficial no entiende comas ni «nº», y a veces falla por un «do» o una tilde: se prueba de varias formas. */
export function formas(calle: string, municipio: string): string[] {
  const limpia = `${calle} ${municipio}`.replace(/[,;.ºª°]/g, ' ').replace(/\b(n|num|numero|número|nº)\s+(?=\d)/gi, ' ').replace(/\s+/g, ' ').trim()
  const lisa = limpia.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const corta = lisa.replace(/ (do|da|dos|das|de|del|la|las|los|el|o|a|os|as) /gi, ' ').replace(/ (do|da|dos|das|de|del|la|las|los|el|o|a|os|as) /gi, ' ')
  const sinVia = corta.replace(/^(rua|calle|c\/|avenida|avda|av|plaza|praza|camino|camino|estrada|carretera|lugar)\s+/i, '')
  return [...new Set([limpia, lisa, corta, sinVia])]
}
export async function buscar(calle: string, municipio: string): Promise<Candidato[]> {
  const numero = Number(calle.match(/\d+/g)?.at(-1) ?? 0)
  let reserva: Candidato[] = []
  for (const q of formas(calle, municipio)) {
    const r = await fetch(`${BUSCADOR}?q=${encodeURIComponent(q)}&limit=10`)
    if (!r.ok) throw new Error(String(r.status))
    const lista = ((await r.json()) as any[]).filter((x) => x.lat && x.lng && /^(36|15|27|32)$/.test(x.provinceCode))
    const c = lista.map((x) => ({lat: x.lat, lng: x.lng, texto: [x.address, x.postalCode].filter(Boolean).join(' · '), aproximado: x.type !== 'portal' || (numero > 0 && x.portalNumber !== numero)}))
    const exactas = c.filter((x) => !x.aproximado)
    if (exactas.length) return exactas.slice(0, 5)
    if (!reserva.length) reserva = c.slice(0, 5)
  }
  return reserva
}
