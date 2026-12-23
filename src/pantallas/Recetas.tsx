import { Link } from 'react-router'
import { mostrarPesos } from '../formato'
import { useInsumos } from '../useInsumos'
import { calcularCosto, useRecetas } from '../useRecetas'

export function Recetas() {
  const { recetas, error } = useRecetas()
  const { insumos, error: errorInsumos } = useInsumos()

  return (
    <>
      <title>Recetas | PanPaty</title>
      <h1>Recetas</h1>
      <p className="descripcion">Qué lleva cada producto, cuánto rinde y cuánto cuesta.</p>
      {(error || errorInsumos) && (
        <p role="alert">No se pudieron cargar las recetas. Revisa tu conexión y recarga.</p>
      )}
      <Link to="/recetas/nueva" className="boton">
        Nueva receta
      </Link>

      {recetas?.length === 0 && (
        <p className="vacio">
          Aún no hay recetas. Por ejemplo, un pan amasado podría llevar 5 kg de harina, 750 g de
          manteca y 100 g de sal, y rendir 60 unidades.
        </p>
      )}
      <ul className="lista">
        {insumos &&
          recetas?.map(({ id, rendimiento, productos, receta_ingredientes }) => {
            const { total, sinCosto } = calcularCosto(receta_ingredientes, insumos)
            return (
              <li key={id}>
                <Link to={`/recetas/${id}`} className="fila">
                  <span>
                    {productos.nombre}
                    <small>
                      Rinde {rendimiento.toLocaleString('es-CL')}
                      {productos.precio_venta > 0 &&
                        `. Se vende a ${mostrarPesos(productos.precio_venta)}`}
                    </small>
                  </span>
                  <span className="cifra">
                    {mostrarPesos(total / rendimiento)}
                    {sinCosto.length > 0 ? (
                      <small className="aviso">Costo incompleto</small>
                    ) : (
                      <small>por unidad</small>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
      </ul>
    </>
  )
}
