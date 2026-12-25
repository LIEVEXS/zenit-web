import type {SanityClient} from 'sanity'

// El orden de la web y las características borradas viven en «Ajustes de la web»: al cambiar ese documento, la web se reconstruye sola.
// Si alguien lo tiene a medio cambiar, se apunta también en su borrador para que al publicarlo no lo pise.
export async function guardarEnAjustes(client: SanityClient, cambio: {ordenWeb?: string[]; quitadas?: string[]}) {
  const t = client.transaction().patch('ajustes', (p) => p.set(cambio))
  const borrador = await client.fetch('defined(*[_id == "drafts.ajustes"][0]._id)', {}, {perspective: 'raw'})
  if (borrador) t.patch('drafts.ajustes', (p) => p.set(cambio))
  await t.commit({visibility: 'sync'})
}
