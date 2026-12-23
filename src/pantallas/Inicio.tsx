import { useState } from 'react'
import { Link } from 'react-router'
import { areas } from '../areas'
import { Confirmar } from '../componentes/Confirmar'
import { Cargando, ErrorCarga } from '../componentes/Mensajes'
import { mostrarCantidad, mostrarPesos } from '../formato'
import { salir } from '../supabase'
import { useClientes } from '../useClientes'
import { convieneComprar, useInsumos } from '../useInsumos'
import { useProductos } from '../useProductos'

// Lo que se hace todos los días, a un toque de abrir la app.
const TAREAS = [
  { area: '/ventas', ruta: '/ventas/nueva', texto: 'Anotar venta' },
  { area: '/horneados', ruta: '/horneados/nuevo', texto: 'Anotar horneado' },
  { area: '/compras', ruta: '/compras/nueva', texto: 'Anotar compra' },
]

export function Inicio() {
  const { clientes, error: errorClientes } = useClientes()
  const { insumos, error: errorInsumos } = useInsumos()
  const { productos, error: errorProductos } = useProductos()
  const [saliendo, setSaliendo] = useState(false)

  const deuda = clientes?.reduce((suma, c) => suma + c.deuda, 0) ?? 0
  const porComprar = insumos?.filter(convieneComprar) ?? []
  const cargado = clientes && insumos && productos
  const conError = errorClientes || errorInsumos || errorProductos

  return (
    <>
      <title>Inicio | PanPaty</title>
      <h1>¿Qué quieres hacer?</h1>
      <ul className="tareas">
        {TAREAS.map(({ area, ruta, texto }) => (
          <li key={ruta}>
            <Link to={ruta}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {areas.find((a) => a.ruta === area)?.icono}
              </svg>
              {texto}
            </Link>
          </li>
        ))}
      </ul>

      <h2>Cómo va todo</h2>
      {conError && <ErrorCarga>No se pudieron cargar los datos.</ErrorCarga>}
      {!cargado && !conError && <Cargando />}
      {cargado && (
        <ul className="lista">
          <li>
            <Link to="/ventas" className="fila">
              <span>Te deben</span>
              <span className="cifra">{deuda > 0 ? mostrarPesos(deuda) : 'Nada'}</span>
            </Link>
          </li>
          {productos.map(({ id, nombre, stock }) => (
            <li key={id}>
              <Link to="/horneados" className="fila">
                <span>
                  {nombre}
                  <small>Listo para vender</small>
                </span>
                <span className="cifra">{mostrarCantidad(stock, 'un')}</span>
              </Link>
            </li>
          ))}
          <li>
            <Link to="/inventario" className="fila">
              <span>
                Conviene comprar
                <small className={porComprar.length > 0 ? 'aviso' : undefined}>
                  {porComprar.map(({ nombre }) => nombre).join(', ') || 'Nada por ahora'}
                </small>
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
