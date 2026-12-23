import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormInsumo } from '../componentes/FormInsumo'
import { mostrarCantidad, mostrarCosto } from '../formato'
import { type Insumo, useInsumos } from '../useInsumos'

const convieneComprar = ({ stock, stock_minimo }: Insumo) =>
  stock < 0 || (stock_minimo > 0 && stock <= stock_minimo)

export function Inventario() {
  const { insumos, error } = useInsumos()
  const [creando, setCreando] = useState(false)
  const navegar = useNavigate()

  // Primero lo que falta comprar; dentro de cada grupo, por nombre.
  const ordenados = insumos && [...insumos].sort(
    (a, b) => Number(convieneComprar(b)) - Number(convieneComprar(a)),
  )

  return (
    <>
      <title>Inventario | PanPaty</title>
      <h1>Inventario</h1>
      <p className="descripcion">Lo que queda de cada insumo. Toca uno para anotar una salida.</p>
      {error && <p role="alert">No se pudo cargar el inventario. Revisa tu conexión y recarga.</p>}
      <button onClick={() => setCreando(true)}>Nuevo insumo</button>

      {ordenados?.length === 0 && (
        <p className="vacio">Aún no hay insumos. Crea el primero, por ejemplo la harina.</p>
      )}
      <ul className="lista">
        {ordenados?.map((insumo) => (
          <li key={insumo.id}>
            <Link to={`/inventario/${insumo.id}`} className="fila">
              <span>
                {insumo.nombre}
                <small>{mostrarCosto(insumo.costo_unitario, insumo.unidad)}</small>
              </span>
              <span className="cifra">
                {mostrarCantidad(insumo.stock, insumo.unidad)}
                {convieneComprar(insumo) && <small className="aviso">Conviene comprar</small>}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {creando && (
        <FormInsumo
          cerrar={() => setCreando(false)}
          alGuardar={(id) => navegar(`/inventario/${id}`)}
        />
      )}
    </>
  )
}
