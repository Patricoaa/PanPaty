import { type Medio, medios } from '../ventas'
import { Opciones } from './Elegir'

interface Props {
  valor: Medio
  elegir: (medio: Medio) => void
}

export const ElegirMedio = (props: Props) => (
  <Opciones etiqueta="Cómo pagó" opciones={medios} {...props} />
)
