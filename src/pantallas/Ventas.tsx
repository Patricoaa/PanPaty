import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Confirmar } from '../componentes/Confirmar'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { mostrarDia, mostrarFecha, mostrarPesos } from '../formato'
import { supabase } from '../supabase'
import { useClientes } from '../useClientes'
import { type LineaVenta, resumirLineas, saldoDe } from '../ventas'

interface Venta {
  id: string
  fecha: string
  total: number
  clientes: { id: string; nombre: string } | null
  pagos: { monto: number }[]
  venta_lineas: LineaVenta[]
}

const ULTIMAS = 50

export function Ventas() {
  const { clientes, error: errorClientes, cargar: cargarClientes } = useClientes()
  const [ventas, setVentas] = useState<Venta[]>()
  const [porBorrar, setPorBorrar] = useState<Venta>()
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState(false)
  const avisar = useAvisar()

  const deudores = clientes?.filter(({ deuda }) => deuda > 0).sort((a, b) => b.deuda - a.deuda) ?? []
  const porCobrar = deudores.reduce((suma, { deuda }) => suma + deuda, 0)
  const yaPagado = porBorrar ? porBorrar.total - saldoDe(porBorrar) : 0

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from('ventas')
      .select(
        'id, fecha, total, clientes(id, nombre), pagos(monto), venta_lineas(id, cantidad, precio_unitario, productos(nombre))',
      )
      .order('fecha', { ascending: false })
      .limit(ULTIMAS)
      .overrideTypes<Venta[], { merge: false }>()
    if (error) setErrorCarga(true)
    else setVentas(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function borrar(id: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('ventas').delete().eq('id', id)
    if (error) setError('No se pudo borrar la venta. Revisa si tienes internet e intenta de nuevo.')
    else {
      await Promise.all([cargar(), cargarClientes()])
      avisar('Venta borrada.')
    }
  }

  return (
    <>
      <title>Ventas | PanPaty</title>
      <h1>Ventas</h1>
      <p className="descripcion">Lo que vendiste y lo que te deben.</p>
      {(errorCarga || errorClientes) && (
        <ErrorCarga>No se pudieron cargar las ventas.</ErrorCarga>
      )}
      {error && <MensajeError>{error}</MensajeError>}
      <Link to="/ventas/nueva" className="boton">
        Anotar venta
      </Link>

      {!ventas && !errorCarga && <Cargando />}
      {clientes && (
        <>
          <h2>Te deben</h2>
          {deudores.length === 0 ? (
            <p className="vacio">Nadie te debe.</p>
          ) : (
            <>
              <p className="stock">{mostrarPesos(porCobrar)}</p>
              <ul className="lista">
                {deudores.map(({ id, nombre, deuda, debe_desde }) => (
                  <li key={id}>
                    <Link to={`/ventas/clientes/${id}`} className="fila">
                      <span>
                        {nombre}
                        {debe_desde && <small>Debe desde el {mostrarFecha(debe_desde)}</small>}
                      </span>
                      <span className="cifra">{mostrarPesos(deuda)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {ventas && <h2>Ventas anotadas</h2>}
      {ventas?.length === 0 && <p className="vacio">Aún no hay ventas anotadas.</p>}
      <ul className="lista">
        {ventas?.map((venta) => {
          const { id, fecha, total, clientes: cliente, venta_lineas } = venta
          const saldo = saldoDe(venta)
          return (
            <li key={id}>
              <div className="fila">
                <span>
                  {resumirLineas(venta_lineas)}
                  <small>
                    {mostrarDia(fecha)}
                    {cliente && `. ${cliente.nombre}`}
                  </small>
                </span>
                <span className="cifra">
                  {mostrarPesos(total)}
                  <small className={saldo > 0 ? 'aviso' : undefined}>
                    {saldo > 0 ? `Debe ${mostrarPesos(saldo)}` : 'Pagada'}
                  </small>
                </span>
              </div>
              <div className="en-fila">
                {cliente && (
                  <Link to={`/ventas/clientes/${cliente.id}`} className="ir">
                    Ver a {cliente.nombre}
                  </Link>
                )}
                <button
                  className="enlace peligro"
                  aria-label={`Borrar venta de ${mostrarPesos(total)}`}
                  onClick={() => setPorBorrar(venta)}
                >
                  <Icono nombre="borrar" />
                  Borrar
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {ventas?.length === ULTIMAS && <p className="vacio">Se muestran las últimas {ULTIMAS}.</p>}

      {porBorrar && (
        <Confirmar
          titulo="¿Borrar esta venta?"
          accion="borrar la venta"
          confirmar={() => borrar(porBorrar.id)}
          cerrar={() => setPorBorrar(undefined)}
        >
            Es la de {mostrarPesos(porBorrar.total)} del {mostrarFecha(porBorrar.fecha)}. Las
            unidades volverán a estar listas para vender
            {yaPagado > 0 && ` y se borrarán los ${mostrarPesos(yaPagado)} que ya se pagaron de ella`}
            . No se puede deshacer.
          </Confirmar>
      )}
    </>
  )
}
