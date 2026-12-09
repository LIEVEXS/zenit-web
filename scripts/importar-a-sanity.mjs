// Sube a Sanity el contenido semilla (las 29 propiedades con sus 669 fotos, el blog, los seguros y los ajustes).
// Se ejecuta UNA vez, cuando ya existe el proyecto de Sanity. Es repetible: si se corta, vuelve a lanzarlo y continúa.
//
//   cd scripts && npm install
//   node --env-file=.env importar-a-sanity.mjs
//
// .env (en esta carpeta): SANITY_PROJECT_ID=xxxx  SANITY_DATASET=production  SANITY_WRITE_TOKEN=sk...  (token con permiso Editor)
import {createClient} from '@sanity/client'
import fs from 'node:fs/promises'
import {createReadStream, existsSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const WEB = path.resolve(aqui, '..', 'web')
const SEED = path.join(WEB, 'src', 'data', 'seed')
const FOTOS = path.join(WEB, 'public', 'fotos')
const CACHE = path.join(aqui, '.assets-cache.json')

const {SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset = 'production', SANITY_WRITE_TOKEN: token} = process.env
if (!projectId || !token) {
  console.error('Faltan SANITY_PROJECT_ID o SANITY_WRITE_TOKEN (ponlos en scripts/.env)')
  process.exit(1)
}
const client = createClient({projectId, dataset, token, apiVersion: '2026-07-01', useCdn: false})
const leer = async (f) => JSON.parse(await fs.readFile(path.join(SEED, f), 'utf8'))
const cache = existsSync(CACHE) ? JSON.parse(await fs.readFile(CACHE, 'utf8')) : {}
const guardarCache = () => fs.writeFile(CACHE, JSON.stringify(cache, null, 1))

async function subirFoto(ref, n) {
  const key = `${ref}/${n}`
  if (cache[key]) return cache[key]
  const file = path.join(FOTOS, ref, `${n}-1600.webp`)
  if (!existsSync(file)) return null
  const asset = await client.assets.upload('image', createReadStream(file), {filename: `${ref}-${n}.webp`})
  cache[key] = asset._id
  await guardarCache()
  return asset._id
}
const imagen = (id, key) => (id ? {_type: 'image', _key: key, asset: {_type: 'reference', _ref: id}} : undefined)
const unir = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([l, v]) => [l, Array.isArray(v) ? v.join('\n') : v]))
const limpiar = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined))

async function enParalelo(items, n, fn) {
  const cola = [...items]
  const trabajadores = Array.from({length: n}, async () => {
    while (cola.length) await fn(cola.shift())
  })
  await Promise.all(trabajadores)
}

// 1) Propiedades
const props = await leer('propiedades.json')
let hechas = 0
await enParalelo(props, 3, async (p) => {
  const fotos = []
  for (const f of p.fotos) {
    const id = await subirFoto(p.ref, f.n)
    if (id) fotos.push(imagen(id, `f${f.n}`))
  }
  const doc = limpiar({
    _id: `propiedad-${p.ref}`,
    _type: 'propiedad',
    ref: p.ref, tipo: p.tipo, operacion: p.operacion, estado: p.estado, destacado: p.destacado, orden: p.orden,
    titulo: p.titulo, gancho: p.gancho, entradilla: unir(p.entradilla), lomejor: p.lomejor, descripcion: unir(p.descripcion),
    lugar: p.lugar, municipio: p.municipio, provincia: p.provincia,
    precio: p.precio, superficie: p.superficie, superficieParcela: p.superficieParcela, dormitorios: p.dormitorios, banos: p.banos,
    caracteristicas: p.caracteristicas, tipoNegocio: p.tipoNegocio,
    energia: p.energia ? limpiar(p.energia) : undefined,
    fotos, urlAnterior: p.urlAnterior, fechaPublicacion: p.fechaPublicacion,
  })
  await client.createOrReplace(doc)
  hechas++
  console.log(`[${hechas}/${props.length}] ${p.ref} · ${fotos.length} fotos`)
})

// 2) Blog
for (const a of await leer('articulos.json')) {
  await client.createOrReplace(limpiar({
    _id: `articulo-${a.slug}`, _type: 'articulo', titulo: a.titulo, slug: {_type: 'slug', current: a.slug}, categoria: a.categoria,
    fecha: a.fecha, lectura: a.lectura, extracto: unir(a.extracto), cuerpo: unir(a.cuerpo),
  }))
  console.log('artículo', a.slug)
}

// 3) Seguros (la foto es una de la cartera, ya subida)
for (const s of await leer('seguros.json')) {
  const id = s.foto ? await subirFoto(s.foto.ref, s.foto.n) : null
  await client.createOrReplace(limpiar({
    _id: `seguro-${s.orden}`, _type: 'seguro', orden: s.orden, titulo: s.titulo, descripcion: s.descripcion,
    palabraWhatsApp: s.palabraWhatsApp, enlaceTipo: s.enlaceTipo, foto: imagen(id),
  }))
  console.log('seguro', s.titulo.es)
}

// 4) Ajustes (documento único)
const aj = await leer('ajustes.json')
const hero = await subirFoto('P000337', 2)
await client.createOrReplace(limpiar({
  _id: 'ajustes', _type: 'ajustes', nombre: aj.nombre, telefonos: aj.telefonos, whatsapp: aj.whatsapp, email: aj.email,
  localidad: aj.localidad, direccion: aj.direccion || undefined, horario: aj.horario || undefined,
  segurosNombre: aj.segurosNombre, segurosWhatsapp: aj.segurosWhatsapp, heroFoto: imagen(hero),
  faq: aj.faq.map((q, i) => ({_type: 'pregunta', _key: `q${i + 1}`, pregunta: q.pregunta, respuesta: unir(q.respuesta)})),
  sobre: unir(aj.sobre), metaDescripcion: unir(aj.metaDescripcion), avisoLegal: aj.avisoLegal.join('\n'), empresa: aj.empresa,
}))
console.log('ajustes listos. Importación completa.')
