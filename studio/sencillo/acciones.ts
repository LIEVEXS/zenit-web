import type {DocumentActionComponent} from 'sanity'

// En la ficha sencilla solo queda un botón, con un nombre que dice lo que hace.
export function soloSubir(acciones: DocumentActionComponent[]): DocumentActionComponent[] {
  return acciones
    .filter((a) => a.action === 'publish')
    .map((original) => {
      const accion: DocumentActionComponent = (props) => {
        const r = original(props)
        if (!r) return r
        const fuera = (props.draft ?? props.published)?.publicado === false
        return r.label === 'Publicar' ? {...r, label: fuera ? 'Guardar' : 'Subir a la web'} : r
      }
      accion.action = 'publish'
      return accion
    })
}
