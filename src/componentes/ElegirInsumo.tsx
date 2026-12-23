import type { Insumo } from '../useInsumos'

const NUEVO = 'nuevo'

interface Props {
  etiqueta: string
  insumos?: Insumo[]
  valor: string
  elegir: (insumoId: string) => void
  crear: () => void
}

/** Lista de insumos, con la opción de crear uno sin salir de la pantalla. */
export function ElegirInsumo({ etiqueta, insumos, valor, elegir, crear }: Props) {
  return (
    <label>
      {etiqueta}
      <select
        value={valor}
        onChange={(e) => (e.target.value === NUEVO ? crear() : elegir(e.target.value))}
      >
        <option value="" disabled>
          Elige un insumo
        </option>
        {insumos?.map(({ id, nombre }) => (
          <option key={id} value={id}>
            {nombre}
          </option>
        ))}
        <option value={NUEVO}>+ Nuevo insumo</option>
      </select>
    </label>
  )
}
