import { type Medio, medios } from '../ventas'

interface Props {
  valor: Medio
  elegir: (medio: Medio) => void
}

export function ElegirMedio({ valor, elegir }: Props) {
  return (
    <label>
      Cómo pagó
      <select value={valor} onChange={(e) => elegir(e.target.value as Medio)}>
        {medios.map(([medio, nombre]) => (
          <option key={medio} value={medio}>
            {nombre}
          </option>
        ))}
      </select>
    </label>
  )
}
