import {set, unset, useFormValue, type StringInputProps} from 'sanity'
import styled from 'styled-components'
import {SUBTIPOS} from '../schemaTypes/tipologias'

// Botones con las tipologías del tipo elegido (casa → chalet, adosado…; negocio → hotel, bar…). Se marca una; volver a pulsarla la quita.
export function Tipologia(props: StringInputProps) {
  const tipo = useFormValue(['tipo']) as string | undefined
  const opciones = SUBTIPOS.filter((s) => (tipo && s.tipos.includes(tipo)) || s.value === props.value)
    // Primero las propias del tipo; después las que comparte con otro (un dúplex puede ser piso o casa).
    .sort((a, b) => Number(b.tipos[0] === tipo) - Number(a.tipos[0] === tipo))
  if (!opciones.length) return <p>Elige antes el tipo de inmueble.</p>
  return (
    <Botones role="group" aria-label="Tipología">
      {opciones.map((s, i) => (
        <button
          key={s.value}
          type="button"
          ref={i === 0 ? props.elementProps.ref : undefined}
          onFocus={props.elementProps.onFocus}
          onBlur={props.elementProps.onBlur}
          disabled={props.readOnly}
          aria-pressed={props.value === s.value}
          onClick={() => props.onChange(props.value === s.value ? unset() : set(s.value))}
        >
          {s.title}
        </button>
      ))}
    </Botones>
  )
}

const Botones = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  button {
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid #8b9aa5;
    border-radius: 22px;
    background: #fff;
    color: #1f2a30;
    font: 600 15px/1.2 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    cursor: pointer;
  }
  button:hover {
    border-color: #285f82;
  }
  button[aria-pressed='true'] {
    border-color: #285f82;
    background: #285f82;
    color: #fff;
  }
  button:focus-visible {
    outline: 3px solid #e8762c;
    outline-offset: 2px;
  }
`
