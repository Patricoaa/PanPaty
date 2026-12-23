import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Confirmar } from '../componentes/Confirmar'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { mostrarCantidad, mostrarDia, mostrarFecha, mostrarPesos, type Unidad } from '../formato'
import { supabase } from '../supabase'

interface Compra {
  id: string
  fecha: string
  proveedor: string | null
  total: number
  compra_lineas: {
    id: string
    cantidad: number
    costo_total: number
    insumos: { nombre: string; unidad: Unidad }
  }[]
}

const ULTIMAS = 50

export function Compras() {
  const [compras, setCompras] = useState<Compra[]>()
  const [porBorrar, setPorBorrar] = useState<Compra>()
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState(false)
  const avisar = useAvisar()

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from('compras')
      .select('id, fecha, proveedor, total, compra_lineas(id, cantidad, costo_total, insumos(nombre, unidad))')
      .order('fecha', { ascending: false })
      .limit(ULTIMAS)
      .overrideTypes<Compra[], { merge: false }>()
    if (error) setErrorCarga(true)
    else setCompras(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function borrar(id: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('compras').delete().eq('id', id)
    if (error) setError('No se pudo borrar la compra. Revisa si tienes internet e intenta de nuevo.')
    else {
      await cargar()
      avisar('Compra borrada.')
    }
  }

  return (
    <>
      <title>Compras | PanPaty</title>
      <h1>Compras</h1>
      <p className="descripcion">Lo que compras se suma solo al inventario.</p>
      {errorCarga && <ErrorCarga>No se pudieron cargar las compras.</ErrorCarga>}
      {error && <MensajeError>{error}</MensajeError>}
      <Link to="/compras/nueva" className="boton">
        Anotar compra
      </Link>

      {!compras && !errorCarga && <Cargando />}
      {compras?.length === 0 && <p className="vacio">Aún no hay compras anotadas.</p>}
      <ul className="lista">
        {compras?.map((compra) => (
          <li key={compra.id} className="compra">
            <div className="fila">
              <span>
                {mostrarDia(compra.fecha)}
                {compra.proveedor && <small>{compra.proveedor}</small>}
              </span>
              <span className="cifra">{mostrarPesos(compra.total)}</span>
            </div>
            <ul>
              {compra.compra_lineas.map(({ id, cantidad, costo_total, insumos }) => (
                <li key={id}>
                  {insumos.nombre}: {mostrarCantidad(cantidad, insumos.unidad)} por{' '}
                  {mostrarPesos(costo_total)}
                </li>
              ))}
            </ul>
            <button
                className="enlace peligro"
                aria-label={`Borrar compra de ${mostrarPesos(compra.total)}`}
                onClick={() => setPorBorrar(compra)}
              >
                <Icono nombre="borrar" />
              Borrar
            </button>
          </li>
        ))}
      </ul>
      {compras?.length === ULTIMAS && <p className="vacio">Se muestran las últimas {ULTIMAS}.</p>}

      {porBorrar && (
        <Confirmar
          titulo="¿Borrar esta compra?"
          accion="borrar la compra"
          confirmar={() => borrar(porBorrar.id)}
          cerrar={() => setPorBorrar(undefined)}
        >
            Es la de {mostrarPesos(porBorrar.total)} del {mostrarFecha(porBorrar.fecha)}. Se
            descontará del inventario y se recalculará el costo. No se puede deshacer.
          </Confirmar>
      )}
    </>
  )
}
