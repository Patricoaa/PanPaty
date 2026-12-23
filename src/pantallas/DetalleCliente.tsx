import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { Confirmar } from '../componentes/Confirmar'
import { FormPago } from '../componentes/FormPago'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { mostrarDia, mostrarFecha, mostrarPesos } from '../formato'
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
  const [errorCarga, setErrorCarga] = useState(false)
  const avisar = useAvisar()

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
    if (error) setErrorCarga(true)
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
    if (error) setError('No se pudo borrar el pago. Revisa si tienes internet e intenta de nuevo.')
    else {
      await recargar()
      avisar('Pago borrado.')
    }
  }

  return (
    <>
      <title>{`${cliente?.nombre ?? 'Cliente'} | PanPaty`}</title>
      <Volver a="/ventas">Volver a ventas</Volver>
      <h1>{cliente?.nombre ?? 'Cliente'}</h1>
      {(errorClientes || errorCarga) && <ErrorCarga>No se pudo cargar el cliente.</ErrorCarga>}
      {!clientes && !errorClientes && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      {clientes && !cliente && <MensajeError>Este cliente ya no existe.</MensajeError>}

      {cliente && (
        <>
          {cliente.telefono && (
            <a href={`tel:${cliente.telefono.replace(/[^\d+]/g, '')}`} className="ir">
              Llamar al {cliente.telefono}
            </a>
          )}
          <p className="stock">{mostrarPesos(cliente.deuda)}</p>
          <p className="descripcion">{cliente.deuda > 0 ? 'Es lo que te debe' : 'No debe nada'}</p>
          {cliente.deuda > 0 && <button onClick={() => setPagando(true)}>Anotar pago</button>}

          {pendientes.length > 0 && (
            <>
              <h2>Ventas sin pagar</h2>
              <ul className="lista">
                {pendientes.map((venta) => (
                  <li key={venta.id} className="fila">
                    <span>
                      {resumirLineas(venta.venta_lineas)}
                      <small>{mostrarDia(venta.fecha)}</small>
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
                        {mostrarDia(pago.fecha)}
                        <small>{medios.find(([medio]) => medio === pago.medio)?.[1]}</small>
                      </span>
                      <span className="cifra">{mostrarPesos(pago.monto)}</span>
                    </div>
                    <button
                className="enlace peligro"
                aria-label={`Borrar pago de ${mostrarPesos(pago.monto)}`}
                onClick={() => setPorBorrar(pago)}
              >
                <Icono nombre="borrar" />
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
            avisar('Pago guardado.')
          }}
        />
      )}

      {porBorrar && (
        <Confirmar
          titulo="¿Borrar este pago?"
          accion="borrar el pago"
          confirmar={() => borrar(porBorrar.abono_id)}
          cerrar={() => setPorBorrar(undefined)}
        >
            Es el de {mostrarPesos(porBorrar.monto)} del {mostrarFecha(porBorrar.fecha)}. Ese monto
            volverá a quedar como deuda. No se puede deshacer.
          </Confirmar>
      )}
    </>
  )
}
