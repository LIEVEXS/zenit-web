import {useEffect, useId, useState} from 'react'
import {useClient, type StringInputProps} from 'sanity'
import {apiVersion} from '../env'

// Al escribir la zona salen las que ya se han usado, para no acabar con «Portonovo» y «Porto Novo».
export function Zona(props: StringInputProps) {
  const client = useClient({apiVersion})
  const id = useId()
  const [zonas, setZonas] = useState<string[]>([])
  useEffect(() => {
    client
      .fetch<string[]>('array::unique(*[_type == "propiedad" && defined(lugar)].lugar)')
      .then((z) => setZonas([...z].sort((a, b) => a.localeCompare(b, 'es'))))
      .catch(() => undefined)
  }, [client])
  return (
    <>
      {props.renderDefault({...props, elementProps: {...props.elementProps, list: id} as StringInputProps['elementProps']})}
      <datalist id={id}>
        {zonas.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
    </>
  )
}
