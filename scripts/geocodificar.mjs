// Calcula coordenadas APROXIMADAS (nivel de zona o calle) para el mapa de la web, con OpenStreetMap Nominatim.
// No hace falta para el día a día: el resultado se guarda en web/src/data/zonas.json y la web lo usa al construirse.
// Uso: node geocodificar.mjs   (respeta el límite de Nominatim: 1 consulta por segundo)
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.resolve(aqui, '..', 'web', 'src', 'data', 'zonas.json')
const UA = 'zenit-web-build/1.0 (sitio inmobiliario estatico)'

// Por referencia: lugares concretos sacados de la descripción de cada anuncio (calle o playa, nunca el portal exacto).
const POR_REF = {
  P000337: 'Praia de Silgar, Sanxenxo', P000338: 'Praia de Silgar, Sanxenxo', P000341: 'Rúa Ourense, Sanxenxo',
  P000329: 'Rúa do Progreso, Sanxenxo', P000345: 'Rúa de Madrid, Sanxenxo', P000346: 'Rúa de Madrid, Sanxenxo',
  C000051: 'Miraflores, Sanxenxo', C000066: 'Praia da Lanzada, Sanxenxo', S000015: 'Dorrón, Sanxenxo',
  L000013: 'Rúa Constitución, Sanxenxo', S000019: 'Praia de Areas, Sanxenxo', C000059: 'Bordóns, Sanxenxo',
  C000064: 'Vilalonga, Sanxenxo', C000065: 'Praia de Major, Sanxenxo', C000041: 'Adina, Portonovo',
}
// Por zona (campo "Zona o parroquia" del panel) y por municipio: respaldo para las propiedades nuevas.
const ZONAS = {
  Portonovo: 'Portonovo, Sanxenxo', Sanxenxo: 'Sanxenxo, Pontevedra', Bordones: 'Bordóns, Sanxenxo', Bordóns: 'Bordóns, Sanxenxo',
  Villalonga: 'Vilalonga, Sanxenxo', Vilalonga: 'Vilalonga, Sanxenxo', Major: 'Praia de Major, Sanxenxo', 'A Granxa': 'A Lanzada, Sanxenxo',
  'A Lanzada': 'A Lanzada, Sanxenxo', Areas: 'Praia de Areas, Sanxenxo', Dorrón: 'Dorrón, Sanxenxo', Noalla: 'Noalla, Sanxenxo',
  Nantes: 'Nantes, Sanxenxo', Adina: 'Adina, Portonovo', Cuiña: 'Cuiña, Vilanova de Arousa', Simes: 'Simes, Meaño',
  Samieira: 'Samieira, Poio', Campaño: 'Campañó, Pontevedra', 'As Galanas': 'As Galanas, Teo', Grove: 'O Grove, Pontevedra',
}
const MUNICIPIOS = ['Sanxenxo', 'O Grove', 'Meaño', 'Meis', 'Cambados', 'Poio', 'Pontevedra', 'Ribadumia', 'Vilanova de Arousa',
  'Vilagarcía de Arousa', 'A Illa de Arousa', 'Catoira', 'Caldas de Reis', 'Portas', 'Barro', 'Marín', 'Bueu', 'Cangas', 'Moaña',
  'Vigo', 'Pontecesures', 'Valga', 'Teo', 'Santiago de Compostela', 'Padrón', 'Baiona', 'Nigrán', 'Tui', 'A Estrada', 'Lalín', 'Silleda']

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
async function buscar(q) {
  const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=es&q=' + encodeURIComponent(q + ', Galicia')
  const r = await fetch(url, {headers: {'User-Agent': UA, 'Accept-Language': 'es'}})
  const j = await r.json()
  await espera(1100)
  if (!j[0]) return null
  return [Math.round(+j[0].lat * 1e4) / 1e4, Math.round(+j[0].lon * 1e4) / 1e4]
}

const out = {ref: {}, zona: {}, municipio: {}, fuente: 'OpenStreetMap Nominatim', fecha: new Date().toISOString().slice(0, 10)}
for (const [k, q] of Object.entries(POR_REF)) { out.ref[k] = await buscar(q); console.log('ref', k, q, out.ref[k]) }
for (const [k, q] of Object.entries(ZONAS)) { out.zona[k] = await buscar(q); console.log('zona', k, out.zona[k]) }
for (const m of MUNICIPIOS) { out.municipio[m] = await buscar(m + ', Pontevedra'); console.log('municipio', m, out.municipio[m]) }
await fs.writeFile(SALIDA, JSON.stringify(out, null, 1))
console.log('Guardado en', SALIDA)
