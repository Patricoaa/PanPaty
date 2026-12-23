import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { CampoFecha } from '../componentes/CampoFecha'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoPesos } from '../componentes/CampoPesos'
import { Elegir, Opciones } from '../componentes/Elegir'
import { ElegirMedio } from '../componentes/ElegirMedio'
import { FormCliente } from '../componentes/FormCliente'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { conHoraActual, hoy } from '../fecha'
import { escribirPesos, leerNumero, leerPesos, mostrarCantidad, mostrarPesos } from '../formato'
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

const PAGOS = [
  ['todo', 'Sí, pagó todo'],
  ['parte', 'Pagó una parte'],
  ['nada', 'No, queda debiendo'],
] as const

const lineaVacia = (): Linea => ({ clave: crypto.randomUUID(), productoId: '', cantidad: '' })

export function NuevaVenta() {
  const { productos, error: errorProductos } = useProductos()
  const { clientes, error: errorClientes, cargar: cargarClientes } = useClientes()
  const avisar = useAvisar()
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
    const textoPrecio = linea.precio ?? (producto?.precio_venta ? escribirPesos(producto.precio_venta) : '')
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
      if (!producto) return setError('Elige qué vendiste.')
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
      return setError(`Lo que pagó debe ser menos que el total. Si pagó todo, elige “Sí, pagó todo”.`)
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
    if (!error || error.code === '23505') avisar('Venta guardada.', '/ventas')
    else setError('No se pudo guardar la venta. Revisa si tienes internet e intenta de nuevo.')
  }

  return (
    <>
      <title>Anotar venta | PanPaty</title>
      <Volver a="/ventas">Volver a ventas</Volver>
      <h1>Anotar venta</h1>
      {(errorProductos || errorClientes) && (
        <ErrorCarga>No se pudieron cargar los productos y clientes.</ErrorCarga>
      )}
      {!(productos && clientes) && !errorProductos && !errorClientes && <Cargando />}
      {productos?.length === 0 && (
        <>
          <p>Primero crea la receta de lo que vendes.</p>
          <Link to="/recetas/nueva" className="boton">
            Nueva receta
          </Link>
        </>
      )}

      {productos && productos.length > 0 && clientes && (
        <form onSubmit={guardar} onChange={() => setError('')}>
          {leidas.map(({ linea, producto, textoPrecio }, i) => (
            <fieldset key={linea.clave}>
              <legend>Producto {i + 1}</legend>
              <Elegir
                etiqueta="Qué vendiste"
                opciones={productos.map(({ id, nombre }) => [id, nombre] as const)}
                valor={producto?.id ?? ''}
                elegir={(productoId) =>
                  // El precio escrito era del producto anterior.
                  cambiar(linea.clave, { productoId, precio: undefined })
                }
              />
              <CampoNumero
                etiqueta="Cuántas unidades"
                valor={linea.cantidad}
                cambiar={(cantidad) => cambiar(linea.clave, { cantidad })}
              >
                {producto && (
                  <small className={vendidas(producto) > producto.stock ? 'aviso' : undefined}>
                    {vendidas(producto) > producto.stock && 'No alcanza. '}Según la app hay{' '}
                    {mostrarCantidad(producto.stock, 'un')}
                  </small>
                )}
              </CampoNumero>
              <CampoPesos
                etiqueta="Precio de cada unidad"
                valor={textoPrecio}
                cambiar={(precio) => cambiar(linea.clave, { precio })}
              />
              {lineas.length > 1 && (
                <button
                  type="button"
                  className="enlace peligro"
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
              <Icono nombre="mas" />
              Agregar otro producto
            </button>
          )}

          <p className="total">
            Total <strong>{mostrarPesos(total)}</strong>
          </p>

          <Opciones etiqueta="¿Te pagó?" opciones={PAGOS} valor={pago} elegir={setPago} />
          {pago === 'parte' && (
            <CampoPesos etiqueta="Cuánto pagó" valor={abono} cambiar={setAbono}>
              {pagado !== null && pagado < total && (
                <small>Quedará debiendo {mostrarPesos(total - pagado)}</small>
              )}
            </CampoPesos>
          )}
          {pago !== 'nada' && <ElegirMedio valor={medio} elegir={setMedio} />}
          <div className="con-crear">
            <label>
              {pago === 'todo' ? 'Cliente (opcional)' : 'Quién queda debiendo'}
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                <option value="">{pago === 'todo' ? 'Sin cliente' : 'Toca para elegir'}</option>
                {clientes.map(({ id, nombre, deuda }) => (
                  <option key={id} value={id}>
                    {nombre}
                    {deuda > 0 && ` (debe ${mostrarPesos(deuda)})`}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="enlace" onClick={() => setCreandoCliente(true)}>
              Agregar cliente nuevo
            </button>
          </div>
          <CampoFecha valor={fecha} cambiar={setFecha} />

          {falta && (
            <p className="resultado">
              Puedes guardar igual, y el producto quedará bajo cero hasta que anotes el horneado que
              falta.
            </p>
          )}
          {error && <MensajeError>{error}</MensajeError>}
          <button disabled={guardando}>
            {guardando ? 'Guardando…' : falta ? 'Guardar igual' : 'Guardar venta'}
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
