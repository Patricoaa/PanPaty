import { mostrarPesos } from '../formato'
import type { Insumo } from '../useInsumos'
import { calcularCosto, type Ingrediente } from '../useRecetas'

interface Props {
  ingredientes: Ingrediente[]
  insumos: Insumo[]
  /** Unidades que salen; 0 si aún no se sabe. */
  unidades: number
  /** Precio de venta por unidad; 0 si aún no se define. */
  precio?: number
}

/** Costo total y por unidad, con lo que se gana si hay precio de venta. */
export function CostoReceta({ ingredientes, insumos, unidades, precio = 0 }: Props) {
  const { total, sinCosto } = calcularCosto(ingredientes, insumos)
  const porUnidad = unidades > 0 ? total / unidades : null
  const ganancia = porUnidad === null || precio === 0 ? null : precio - porUnidad
  return (
    <div className="resultado">
      <p>
        Insumos: <strong>{mostrarPesos(total)}</strong>
        {porUnidad !== null && (
          <>
            {' '}
            en total, <strong>{mostrarPesos(porUnidad)}</strong> por unidad
          </>
        )}
      </p>
      {ganancia !== null && sinCosto.length === 0 && (
        <p>
          {ganancia >= 0
            ? `Quedan ${mostrarPesos(ganancia)} por unidad, sin contar gas ni trabajo.`
            : `Se pierden ${mostrarPesos(-ganancia)} por unidad con ese precio.`}
        </p>
      )}
      {sinCosto.length > 0 && (
        <p>Costo incompleto. Falta anotar una compra de: {sinCosto.join(', ')}.</p>
      )}
    </div>
  )
}
