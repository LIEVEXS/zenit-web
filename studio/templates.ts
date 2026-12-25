import type {InitialValueResolverContext, SanityClient, Template} from 'sanity'
import {apiVersion} from './env'
import {TIPOS, PREFIJO} from './schemaTypes/propiedad'

// Plantillas "Nuevo piso", "Nueva casa"…: fijan el tipo y calculan la siguiente referencia libre (P000348, C000068…).
// Se usa la sesión del propio panel para que cuente también los borradores.
async function siguienteRef(client: SanityClient, tipo: string): Promise<string> {
  const pre = PREFIJO[tipo] || 'P'
  try {
    const ultima = await client.fetch<string | null>('*[_type == "propiedad" && ref match $pre] | order(ref desc)[0].ref', {pre: pre + '*'}, {perspective: 'raw'})
    const n = ultima ? parseInt(ultima.slice(1), 10) + 1 : 1
    return pre + String(n).padStart(6, '0')
  } catch {
    return ''
  }
}

const hoy = () => new Date().toISOString().slice(0, 10)

export const templates: Template[] = TIPOS.map((t) => ({
  id: `propiedad-${t.value}`,
  title: (t.value === 'casa' ? 'Nueva ' : 'Nuevo ') + t.title.toLowerCase(),
  schemaType: 'propiedad',
  value: async (_params: unknown, context: InitialValueResolverContext) => ({
    tipo: t.value,
    operacion: 'venta',
    estado: 'disponible',
    municipio: 'Sanxenxo',
    provincia: 'Pontevedra',
    fechaPublicacion: hoy(),
    publicado: true,
    destacado: false,
    orden: 99,
    ref: await siguienteRef(context.getClient({apiVersion}), t.value),
  }),
}))
