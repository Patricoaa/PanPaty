import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormInsumo } from '../componentes/FormInsumo'
import { type Articulo, FormMerma, type Merma } from '../componentes/FormMerma'
import { Cargando, ErrorCarga, Hecho, MensajeError } from '../componentes/Mensajes'
import { mostrarCantidad, mostrarCosto } from '../formato'
import { supabase } from '../supabase'
import { convieneComprar, useInsumos } from '../useInsumos'
import { useProductos } from '../useProductos'

export function Inventario() {
  const { insumos, error: errorInsumos, cargar: cargarInsumos } = useInsumos()
  const { productos, error: errorProductos, cargar: cargarProductos } = useProductos()
  const [ventana, setVentana] = useState<'insumo' | 'merma'>()
  const [merma, setMerma] = useState<Merma>()
  const [errorDeshacer, setErrorDeshacer] = useState(false)
  const navegar = useNavigate()

  // Primero lo que falta comprar; dentro de cada grupo, por nombre.
  const ordenados = insumos && [...insumos].sort(
    (a, b) => Number(convieneComprar(b)) - Number(convieneComprar(a)),
  )

  const articulos: Articulo[] = [
    ...(insumos ?? []).map((insumo) => ({ tipo: 'insumo' as const, ...insumo })),
    ...(productos ?? []).map((producto) => ({
      tipo: 'producto' as const,
      unidad: 'un' as const,
      ...producto,
    })),
  ]

  const recargar = () => Promise.all([cargarInsumos(), cargarProductos()])

  async function deshacer({ movimientoId }: Merma) {
    const { error } = await supabase.from('movimientos').delete().eq('id', movimientoId)
    setErrorDeshacer(error !== null)
    if (error) return
    setMerma(undefined)
    await recargar()
  }

  return (
    <>
      <title>Inventario | PanPaty</title>
      <h1>Inventario</h1>
      <p className="descripcion">Lo que queda de cada insumo. Toca uno para ver el detalle.</p>
      {(errorInsumos || errorProductos) && <ErrorCarga>No se pudo cargar el inventario.</ErrorCarga>}
      <div className="acciones">
        <button onClick={() => setVentana('insumo')}>Nuevo insumo</button>
        {articulos.length > 0 && (
          <button className="secundario" onClick={() => setVentana('merma')}>
            Anotar pérdida o merma
          </button>
        )}
      </div>
      <div role="status">
        {merma && (
          <Hecho>
            <p>{merma.resumen}</p>
            <button className="secundario" onClick={() => deshacer(merma)}>
              Deshacer
            </button>
          </Hecho>
        )}
      </div>
      {errorDeshacer && (
        <MensajeError>No se pudo deshacer. Revisa si tienes internet e intenta de nuevo.</MensajeError>
      )}

      {!insumos && !errorInsumos && <Cargando />}
      {ordenados?.length === 0 && (
        <p className="vacio">Aún no hay insumos. Crea el primero, por ejemplo la harina.</p>
      )}
      <ul className="lista">
        {ordenados?.map((insumo) => (
          <li key={insumo.id}>
            <Link to={`/inventario/${insumo.id}`} className="fila">
              <span>
                {insumo.nombre}
                <small>{mostrarCosto(insumo.costo_unitario, insumo.unidad)}</small>
              </span>
              <span className="cifra">
                {mostrarCantidad(insumo.stock, insumo.unidad)}
                {convieneComprar(insumo) && <small className="aviso">Conviene comprar</small>}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {ventana === 'insumo' && (
        <FormInsumo
          cerrar={() => setVentana(undefined)}
          alGuardar={(id) => navegar(`/inventario/${id}`, { state: { aviso: 'Insumo creado.' } })}
        />
      )}
      {ventana === 'merma' && (
        <FormMerma
          articulos={articulos}
          cerrar={() => setVentana(undefined)}
          alGuardar={(nueva) => {
            setVentana(undefined)
            setErrorDeshacer(false)
            window.scrollTo(0, 0)
            setMerma(nueva)
            recargar()
          }}
        />
      )}
    </>
  )
}
