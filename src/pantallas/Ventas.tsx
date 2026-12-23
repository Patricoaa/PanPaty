import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Ventana } from '../componentes/Ventana'
import { mostrarFecha, mostrarPesos } from '../formato'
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
    if (error) setError('No se pudieron cargar las ventas. Revisa tu conexión y recarga.')
    else setVentas(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function borrar(id: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('ventas').delete().eq('id', id)
    if (error) setError('No se pudo borrar la venta. Revisa tu conexión e intenta de nuevo.')
    else await Promise.all([cargar(), cargarClientes()])
  }

  return (
    <>
      <title>Ventas | PanPaty</title>
      <h1>Ventas</h1>
      <p className="descripcion">Lo que vendes y lo que te deben.</p>
      {error && <p role="alert">{error}</p>}
      {errorClientes && (
        <p role="alert">No se pudo cargar lo que te deben. Revisa tu conexión y recarga.</p>
      )}
      <Link to="/ventas/nueva" className="boton">
        Anotar venta
      </Link>

      {clientes && (
        <>
          <h2>Por cobrar</h2>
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

      {ventas && <h2>Anotadas</h2>}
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
                    {mostrarFecha(fecha)}
                    {cliente && (
                      <>
                        . <Link to={`/ventas/clientes/${cliente.id}`}>{cliente.nombre}</Link>
                      </>
                    )}
                  </small>
                </span>
                <span className="cifra">
                  {mostrarPesos(total)}
                  <small className={saldo > 0 ? 'aviso' : undefined}>
                    {saldo > 0 ? `Debe ${mostrarPesos(saldo)}` : 'Pagada'}
                  </small>
                </span>
              </div>
              <button className="enlace" onClick={() => setPorBorrar(venta)}>
                Borrar
              </button>
            </li>
          )
        })}
      </ul>
      {ventas?.length === ULTIMAS && <p className="vacio">Se muestran las últimas {ULTIMAS}.</p>}

      {porBorrar && (
        <Ventana titulo="¿Borrar esta venta?" cerrar={() => setPorBorrar(undefined)}>
          <p>
            Es la de {mostrarPesos(porBorrar.total)} del {mostrarFecha(porBorrar.fecha)}. Las
            unidades volverán a estar listas para vender
            {yaPagado > 0 && ` y se borrarán los ${mostrarPesos(yaPagado)} que ya se pagaron de ella`}
            . No se puede deshacer.
          </p>
          <div className="acciones">
            <button onClick={() => borrar(porBorrar.id)}>Borrar venta</button>
            <button className="secundario" onClick={() => setPorBorrar(undefined)}>
              Cancelar
            </button>
          </div>
        </Ventana>
      )}
    </>
  )
}
