import type {FieldProps} from 'sanity'
import styled from 'styled-components'

// Título del anuncio y descripción: los dos textos que más se leen en la web, con el rótulo y la letra en grande.
export function RotuloGrande(props: FieldProps) {
  return <Grande>{props.renderDefault(props)}</Grande>
}

const Grande = styled.div`
  margin-top: 12px;
  /* solo el rótulo del campo, no el de «Traducciones» que lleva dentro */
  && fieldset[data-level='1'] > [data-ui='Flex'] legend [data-ui='Text'] {
    font-size: 26px;
    line-height: 1.25;
    font-weight: 700;
  }
  input {
    font-size: 20px;
    line-height: 1.4;
  }
  textarea {
    min-height: 320px;
    font-size: 18px;
    line-height: 1.5;
  }
`
