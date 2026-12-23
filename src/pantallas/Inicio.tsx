import { Link } from 'react-router'
import { Dibujo } from '../areas'
import { Cargando, ErrorCarga } from '../componentes/Mensajes'
import { Panes } from '../componentes/Panes'
import { mostrarPesos } from '../formato'
import { useClientes } from '../useClientes'
import { convieneComprar, useInsumos } from '../useInsumos'
import { useProductos } from '../useProductos'

// Lo que se hace todos los días. Vender va primero y más grande.
const TAREAS = [
  { area: '/ventas', ruta: '/ventas/nueva', hecho: 'Vendí', tarea: 'Anotar venta' },
  { area: '/horneados', ruta: '/horneados/nuevo', hecho: 'Horneé', tarea: 'Anotar horneado' },
  { area: '/compras', ruta: '/compras/nueva', hecho: 'Compré', tarea: 'Anotar compra' },
]

export function Inicio() {
  const { clientes, error: errorClientes } = useClientes()
  const { insumos, error: errorInsumos } = useInsumos()
  const { productos, error: errorProductos } = useProductos()

  const deuda = clientes?.reduce((suma, c) => suma + c.deuda, 0) ?? 0
  const porComprar = insumos?.filter(convieneComprar) ?? []
  const listos = productos?.filter(({ stock }) => stock > 0) ?? []
  const cargado = clientes && insumos && productos
  const conError = errorClientes || errorInsumos || errorProductos

  return (
    <>
      <title>Inicio | PanPaty</title>
      <h1 className="letrero">¿Qué hiciste?</h1>
      <ul className="tareas">
        {TAREAS.map(({ area, ruta, hecho, tarea }) => (
          <li key={ruta}>
            <Link to={ruta}>
              <Dibujo area={area} />
              <span>
                <strong>{hecho}</strong>
                <small>{tarea}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <h2>Resumen</h2>
      {conError && <ErrorCarga>No se pudieron cargar los datos.</ErrorCarga>}
      {!cargado && !conError && <Cargando />}
      {cargado && (
        <ul className="lista pendientes">
          <li>
            <Link to="/ventas" className="fila">
              <span>Te deben</span>
              <span className="cifra">{deuda > 0 ? mostrarPesos(deuda) : 'Nada'}</span>
            </Link>
          </li>
          <li>
            <Link to="/horneados" className="fila">
              <span>
                {listos.length > 0 ? 'Hay pan' : 'No hay pan'}
                {listos.length === 0 && <small>Anota un horneado cuando hagas más</small>}
                {listos.map(({ id, nombre, stock }) => (
                  <small key={id} className="listo">
                    <strong>{stock.toLocaleString('es-CL')}</strong> {nombre}
                  </small>
                ))}
              </span>
              {listos.length > 0 && <Panes />}
            </Link>
          </li>
          <li>
            <Link to="/inventario" className="fila">
              <span>
                Falta comprar
                <small>{porComprar.map(({ nombre }) => nombre).join(', ') || 'Nada por ahora'}</small>
              </span>
            </Link>
          </li>
          <li>
            <Link to="/ganancias" className="fila">
              <span>
                Cuánto ganaste
                <small>Por mes, por año o entre dos fechas</small>
              </span>
            </Link>
          </li>
        </ul>
      )}
    </>
  )
}
