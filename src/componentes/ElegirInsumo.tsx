import type { Insumo } from '../useInsumos'
import { Lista } from './Elegir'

interface Props {
  etiqueta: string
  insumos?: Insumo[]
  valor: string
  elegir: (insumoId: string) => void
  crear: () => void
}

/** Lista de insumos, con la opción de crear uno sin salir de la pantalla. */
export function ElegirInsumo({ etiqueta, insumos = [], valor, elegir, crear }: Props) {
  return (
    <div className="con-crear">
      {insumos.length > 0 && (
        <Lista
          etiqueta={etiqueta}
          opciones={insumos.map(({ id, nombre }) => [id, nombre] as const)}
          valor={valor}
          elegir={elegir}
        />
      )}
      <button type="button" className="enlace" onClick={crear}>
        {insumos.length > 0 ? 'No está en la lista: crearlo' : 'Crear el primer insumo'}
      </button>
    </div>
  )
}
