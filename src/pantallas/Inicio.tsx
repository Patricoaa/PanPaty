import { useState } from 'react'
import { Link } from 'react-router'
import { Dibujo } from '../areas'
import { Confirmar } from '../componentes/Confirmar'
import { Cargando, ErrorCarga } from '../componentes/Mensajes'
import { Panes } from '../componentes/Panes'
import { mostrarPesos } from '../formato'
import { salir } from '../supabase'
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
  const [saliendo, setSaliendo] = useState(false)

  const deuda = clientes?.reduce((suma, c) => suma + c.deuda, 0) ?? 0
  const porComprar = insumos?.filter(convieneComprar) ?? []
  const listos = productos?.filter(({ stock }) => stock > 0)
  const cargado = clientes && insumos && productos
  const conError = errorClientes || errorInsumos || errorProductos

  return (
    <>
      <title>Inicio | PanPaty</title>
      {/* El cartel que se cuelga afuera, con lo que hay de verdad. */}
      <section className="cartel">
        {listos?.length === 0 ? (
          <h1 className="agotado">No hay pan</h1>
        ) : (
          <h1>Hay pan</h1>
        )}
        {listos && listos.length > 0 && <Panes />}
        {listos?.length === 0 && <p>Cuando hornees, anótalo y aparecerá aquí.</p>}
        <ul>
          {listos?.map(({ id, nombre, stock }) => (
            <li key={id}>
              <strong>{stock.toLocaleString('es-CL')}</strong> {nombre}
            </li>
          ))}
        </ul>
      </section>
      {conError && <ErrorCarga>No se pudieron cargar los datos.</ErrorCarga>}
      {!cargado && !conError && <Cargando />}

      <h2>¿Qué hiciste?</h2>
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

      {cargado && (
        <ul className="lista pendientes">
          <li>
            <Link to="/ventas" className="fila">
              <span>Te deben</span>
              <span className="cifra">{deuda > 0 ? mostrarPesos(deuda) : 'Nada'}</span>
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

      <h2>Tu cuenta</h2>
      <div className="acciones">
        <Link to="/personas" className="boton secundario">
          Personas con acceso
        </Link>
        <button className="secundario" onClick={() => setSaliendo(true)}>
          Salir de la app
        </button>
      </div>

      {saliendo && (
        <Confirmar
          titulo="¿Salir de la app?"
          accion="salir"
          confirmar={salir}
          cerrar={() => setSaliendo(false)}
        >
          No se borra nada. Para volver a entrar tendrás que usar tu cuenta de Google.
        </Confirmar>
      )}
    </>
  )
}
