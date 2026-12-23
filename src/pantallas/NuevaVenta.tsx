import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ElegirMedio } from '../componentes/ElegirMedio'
import { FormCliente } from '../componentes/FormCliente'
import { conHoraActual, hoy } from '../fecha'
import { leerNumero, leerPesos, mostrarCantidad, mostrarPesos } from '../formato'
import { supabase } from '../supabase'
import { useClientes } from '../useClientes'
import { type Producto, useProductos } from '../useProductos'
import type { Medio } from '../ventas'

interface Linea {
  clave: string
  productoId: string
  cantidad: string
  /** Vacío mientras no se cambie el precio de la receta. */
  precio?: string
}

type Pago = 'todo' | 'parte' | 'nada'

const NUEVO = 'nuevo'

const lineaVacia = (): Linea => ({ clave: crypto.randomUUID(), productoId: '', cantidad: '' })

export function NuevaVenta() {
  const { productos, error: errorProductos } = useProductos()
  const { clientes, error: errorClientes, cargar: cargarClientes } = useClientes()
  const navegar = useNavigate()
  // Se mantiene al reintentar, para que la venta no quede dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [lineas, setLineas] = useState(() => [lineaVacia()])
  const [pago, setPago] = useState<Pago>('todo')
  const [abono, setAbono] = useState('')
  const [medio, setMedio] = useState<Medio>('efectivo')
  const [clienteId, setClienteId] = useState('')
  const [creandoCliente, setCreandoCliente] = useState(false)
  const [fecha, setFecha] = useState(hoy)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const leidas = lineas.map((linea) => {
    // Con un solo producto no hay nada que elegir.
    const producto =
      productos?.length === 1 ? productos[0] : productos?.find((p) => p.id === linea.productoId)
    const textoPrecio = linea.precio ?? (producto?.precio_venta ? String(producto.precio_venta) : '')
    return {
      linea,
      producto,
      textoPrecio,
      cantidad: leerNumero(linea.cantidad),
      precio: leerPesos(textoPrecio),
    }
  })
  const total = leidas.reduce((suma, l) => suma + Math.round((l.cantidad ?? 0) * (l.precio ?? 0)), 0)
  const pagado = pago === 'todo' ? total : pago === 'nada' ? 0 : leerPesos(abono)

  const vendidas = (producto: Producto) =>
    leidas.reduce((suma, l) => suma + (l.producto === producto ? (l.cantidad ?? 0) : 0), 0)
  const falta = productos?.some((p) => vendidas(p) > 0 && vendidas(p) > p.stock) ?? false

  function cambiar(clave: string, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const listas = []
    for (const { producto, cantidad, precio } of leidas) {
      if (!producto) return setError('Elige el producto en cada línea.')
      if (!cantidad || !Number.isInteger(cantidad)) {
        return setError(`Escribe cuántas unidades vendiste de ${producto.nombre}, sin decimales.`)
      }
      if (precio === null) {
        return setError(`Escribe el precio de ${producto.nombre}, en pesos y sin decimales.`)
      }
      listas.push({ producto_id: producto.id, cantidad, precio_unitario: precio })
    }
    if (!pagado && pago === 'parte') {
      return setError('Escribe cuánto pagó, en pesos y sin decimales.')
    }
    if (pagado === null || (pago === 'parte' && pagado >= total)) {
      return setError(`Lo que pagó debe ser menos que el total. Si pagó todo, elige “Pagó todo”.`)
    }
    if (pago !== 'todo' && !clienteId) return setError('Elige quién queda debiendo.')
    if (!fecha || fecha > hoy()) return setError('Elige una fecha que no sea futura.')

    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('registrar_venta', {
      p_id: id,
      p_fecha: conHoraActual(fecha),
      p_cliente_id: clienteId || null,
      p_lineas: listas,
      p_pagado: pagado,
      p_medio: medio,
    })
    setGuardando(false)
    // 23505: un intento anterior sí se guardó, aunque no llegó la respuesta.
    if (!error || error.code === '23505') navegar('/ventas', { replace: true })
    else setError('No se pudo guardar la venta. Revisa tu conexión e intenta de nuevo.')
  }

  return (
    <>
      <title>Anotar venta | PanPaty</title>
      <Link to="/ventas" className="volver">
        Volver a ventas
      </Link>
      <h1>Anotar venta</h1>
      {(errorProductos || errorClientes) && (
        <p role="alert">
          No se pudieron cargar los productos y clientes. Revisa tu conexión y recarga.
        </p>
      )}
      {productos?.length === 0 && (
        <>
          <p>Primero crea la receta de lo que vendes.</p>
          <Link to="/recetas/nueva" className="boton">
            Nueva receta
          </Link>
        </>
      )}

      {productos && productos.length > 0 && clientes && (
        <form onSubmit={guardar}>
          {leidas.map(({ linea, producto, textoPrecio }, i) => (
            <fieldset key={linea.clave}>
              <legend>Producto {i + 1}</legend>
              <label>
                Qué vendiste
                <select
                  value={producto?.id ?? ''}
                  onChange={(e) =>
                    // El precio escrito era del producto anterior.
                    cambiar(linea.clave, { productoId: e.target.value, precio: undefined })
                  }
                >
                  <option value="" disabled>
                    Elige un producto
                  </option>
                  {productos.map(({ id, nombre }) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
                {producto && (
                  <small className={vendidas(producto) > producto.stock ? 'aviso' : undefined}>
                    {vendidas(producto) > producto.stock && 'No alcanza. '}Según la app hay{' '}
                    {mostrarCantidad(producto.stock, 'un')}
                  </small>
                )}
              </label>
              <div className="par">
                <label>
                  Unidades
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    value={linea.cantidad}
                    onChange={(e) => cambiar(linea.clave, { cantidad: e.target.value })}
                  />
                </label>
                <label>
                  Precio c/u ($)
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    value={textoPrecio}
                    onChange={(e) => cambiar(linea.clave, { precio: e.target.value })}
                  />
                </label>
              </div>
              {lineas.length > 1 && (
                <button
                  type="button"
                  className="enlace"
                  onClick={() => setLineas(lineas.filter((l) => l !== linea))}
                >
                  Quitar producto {i + 1}
                </button>
              )}
            </fieldset>
          ))}
          {productos.length > 1 && (
            <button
              type="button"
              className="secundario"
              onClick={() => setLineas([...lineas, lineaVacia()])}
            >
              Agregar otro producto
            </button>
          )}

          <p className="total">
            Total <strong>{mostrarPesos(total)}</strong>
          </p>

          <label>
            Pago
            <select value={pago} onChange={(e) => setPago(e.target.value as Pago)}>
              <option value="todo">Pagó todo</option>
              <option value="parte">Pagó una parte</option>
              <option value="nada">Queda debiendo todo</option>
            </select>
          </label>
          {pago === 'parte' && (
            <label>
              Cuánto pagó ($)
              <input
                inputMode="numeric"
                autoComplete="off"
                value={abono}
                onChange={(e) => setAbono(e.target.value)}
              />
              {pagado !== null && pagado < total && (
                <small>Quedará debiendo {mostrarPesos(total - pagado)}</small>
              )}
            </label>
          )}
          {pago !== 'nada' && <ElegirMedio valor={medio} elegir={setMedio} />}
          <label>
            {pago === 'todo' ? 'Cliente (opcional)' : 'Quién queda debiendo'}
            <select
              value={clienteId}
              onChange={(e) =>
                e.target.value === NUEVO ? setCreandoCliente(true) : setClienteId(e.target.value)
              }
            >
              <option value="">{pago === 'todo' ? 'Sin cliente' : 'Elige un cliente'}</option>
              {clientes.map(({ id, nombre, deuda }) => (
                <option key={id} value={id}>
                  {nombre}
                  {deuda > 0 && ` (debe ${mostrarPesos(deuda)})`}
                </option>
              ))}
              <option value={NUEVO}>+ Nuevo cliente</option>
            </select>
          </label>
          <label>
            Fecha
            <input type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>

          {falta && (
            <p>
              Puedes guardar igual, y el producto quedará bajo cero hasta que anotes el horneado que
              falta.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={guardando}>
            {guardando ? 'Guardando…' : falta ? 'Guardar de todos modos' : 'Guardar venta'}
          </button>
        </form>
      )}

      {creandoCliente && (
        <FormCliente
          cerrar={() => setCreandoCliente(false)}
          alGuardar={async (nuevo) => {
            await cargarClientes()
            setClienteId(nuevo)
            setCreandoCliente(false)
          }}
        />
      )}
    </>
  )
}
