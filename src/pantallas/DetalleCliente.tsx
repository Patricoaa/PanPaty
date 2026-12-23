import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FormPago } from '../componentes/FormPago'
import { Ventana } from '../componentes/Ventana'
import { mostrarFecha, mostrarPesos } from '../formato'
import { supabase } from '../supabase'
import { useClientes } from '../useClientes'
import { juntarPagos, type LineaVenta, type Medio, medios, resumirLineas, saldoDe } from '../ventas'

interface Pago {
  abono_id: string
  fecha: string
  monto: number
  medio: Medio
}

interface Venta {
  id: string
  fecha: string
  total: number
  pagos: Pago[]
  venta_lineas: LineaVenta[]
}

export function DetalleCliente() {
  const { id } = useParams()
  const { clientes, error: errorClientes, cargar: cargarClientes } = useClientes()
  const [ventas, setVentas] = useState<Venta[]>()
  const [pagando, setPagando] = useState(false)
  const [porBorrar, setPorBorrar] = useState<Pago>()
  const [error, setError] = useState('')

  const cliente = clientes?.find((c) => c.id === id)
  const pendientes = ventas?.filter((venta) => saldoDe(venta) > 0) ?? []
  const pagos = juntarPagos(ventas?.flatMap((venta) => venta.pagos) ?? [])

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from('ventas')
      .select(
        'id, fecha, total, pagos(abono_id, fecha, monto, medio), venta_lineas(id, cantidad, precio_unitario, productos(nombre))',
      )
      .eq('cliente_id', id)
      .order('fecha')
      .overrideTypes<Venta[], { merge: false }>()
    if (error) setError('No se pudieron cargar sus ventas. Revisa tu conexión y recarga.')
    else setVentas(data)
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  const recargar = () => Promise.all([cargar(), cargarClientes()])

  async function borrar(abonoId: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('pagos').delete().eq('abono_id', abonoId)
    if (error) setError('No se pudo borrar el pago. Revisa tu conexión e intenta de nuevo.')
    else await recargar()
  }

  return (
    <>
      <title>{`${cliente?.nombre ?? 'Cliente'} | PanPaty`}</title>
      <Link to="/ventas" className="volver">
        Volver a ventas
      </Link>
      <h1>{cliente?.nombre ?? 'Cliente'}</h1>
      {errorClientes && (
        <p role="alert">No se pudo cargar el cliente. Revisa tu conexión y recarga.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {clientes && !cliente && <p role="alert">Este cliente ya no existe.</p>}

      {cliente && (
        <>
          {cliente.telefono && (
            <a href={`tel:${cliente.telefono.replace(/[^\d+]/g, '')}`} className="telefono">
              {cliente.telefono}
            </a>
          )}
          <p className="stock">{mostrarPesos(cliente.deuda)}</p>
          <p className="descripcion">{cliente.deuda > 0 ? 'Por cobrar' : 'No debe nada'}</p>
          {cliente.deuda > 0 && <button onClick={() => setPagando(true)}>Anotar pago</button>}

          {pendientes.length > 0 && (
            <>
              <h2>Ventas sin pagar</h2>
              <ul className="lista">
                {pendientes.map((venta) => (
                  <li key={venta.id} className="fila">
                    <span>
                      {resumirLineas(venta.venta_lineas)}
                      <small>{mostrarFecha(venta.fecha)}</small>
                    </span>
                    <span className="cifra">
                      {mostrarPesos(saldoDe(venta))}
                      {saldoDe(venta) < venta.total && <small>de {mostrarPesos(venta.total)}</small>}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {pagos.length > 0 && (
            <>
              <h2>Pagos</h2>
              <ul className="lista">
                {pagos.map((pago) => (
                  <li key={pago.abono_id}>
                    <div className="fila">
                      <span>
                        {mostrarFecha(pago.fecha)}
                        <small>{medios.find(([medio]) => medio === pago.medio)?.[1]}</small>
                      </span>
                      <span className="cifra">{mostrarPesos(pago.monto)}</span>
                    </div>
                    <button className="enlace" onClick={() => setPorBorrar(pago)}>
                      Borrar
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {cliente && pagando && (
        <FormPago
          cliente={cliente}
          cerrar={() => setPagando(false)}
          alGuardar={async () => {
            await recargar()
            setPagando(false)
          }}
        />
      )}

      {porBorrar && (
        <Ventana titulo="¿Borrar este pago?" cerrar={() => setPorBorrar(undefined)}>
          <p>
            Es el de {mostrarPesos(porBorrar.monto)} del {mostrarFecha(porBorrar.fecha)}. Ese monto
            volverá a quedar por cobrar. No se puede deshacer.
          </p>
          <div className="acciones">
            <button onClick={() => borrar(porBorrar.abono_id)}>Borrar pago</button>
            <button className="secundario" onClick={() => setPorBorrar(undefined)}>
              Cancelar
            </button>
          </div>
        </Ventana>
      )}
    </>
  )
}
