import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Ventana } from '../componentes/Ventana'
import { mostrarCantidad, mostrarFecha, mostrarPesos, type Unidad } from '../formato'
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

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from('compras')
      .select('id, fecha, proveedor, total, compra_lineas(id, cantidad, costo_total, insumos(nombre, unidad))')
      .order('fecha', { ascending: false })
      .limit(ULTIMAS)
      .overrideTypes<Compra[], { merge: false }>()
    if (error) setError('No se pudieron cargar las compras. Revisa tu conexión y recarga.')
    else setCompras(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function borrar(id: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('compras').delete().eq('id', id)
    if (error) setError('No se pudo borrar la compra. Revisa tu conexión e intenta de nuevo.')
    else await cargar()
  }

  return (
    <>
      <title>Compras | PanPaty</title>
      <h1>Compras</h1>
      <p className="descripcion">Cada compra suma al inventario y actualiza el costo.</p>
      {error && <p role="alert">{error}</p>}
      <Link to="/compras/nueva" className="boton">
        Anotar compra
      </Link>

      {compras?.length === 0 && <p className="vacio">Aún no hay compras anotadas.</p>}
      <ul className="lista">
        {compras?.map((compra) => (
          <li key={compra.id} className="compra">
            <div className="fila">
              <span>
                {compra.proveedor ?? 'Sin proveedor'}
                <small>{mostrarFecha(compra.fecha)}</small>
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
            <button className="enlace" onClick={() => setPorBorrar(compra)}>
              Borrar
            </button>
          </li>
        ))}
      </ul>
      {compras?.length === ULTIMAS && <p className="vacio">Se muestran las últimas {ULTIMAS}.</p>}

      {porBorrar && (
        <Ventana titulo="¿Borrar esta compra?" cerrar={() => setPorBorrar(undefined)}>
          <p>
            Es la de {mostrarPesos(porBorrar.total)} del {mostrarFecha(porBorrar.fecha)}. Se
            descontará del inventario y se recalculará el costo. No se puede deshacer.
          </p>
          <div className="acciones">
            <button onClick={() => borrar(porBorrar.id)}>Borrar compra</button>
            <button className="secundario" onClick={() => setPorBorrar(undefined)}>
              Cancelar
            </button>
          </div>
        </Ventana>
      )}
    </>
  )
}
