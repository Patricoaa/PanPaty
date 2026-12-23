import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Ventana } from '../componentes/Ventana'
import { mostrarCantidad, mostrarFecha, mostrarPesos } from '../formato'
import { supabase } from '../supabase'

interface Horneado {
  id: string
  fecha: string
  tandas: number
  unidades_producidas: number
  costo_total: number
  recetas: { productos: { nombre: string } }
}

interface Producto {
  id: string
  nombre: string
  stock: number
}

const ULTIMOS = 50

export function Horneados() {
  const [horneados, setHorneados] = useState<Horneado[]>()
  const [productos, setProductos] = useState<Producto[]>([])
  const [porBorrar, setPorBorrar] = useState<Horneado>()
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [deHorneados, deProductos] = await Promise.all([
      supabase
        .from('horneados')
        .select('id, fecha, tandas, unidades_producidas, costo_total, recetas(productos(nombre))')
        .order('fecha', { ascending: false })
        .limit(ULTIMOS)
        .overrideTypes<Horneado[], { merge: false }>(),
      supabase.from('productos_con_stock').select('id, nombre, stock').order('nombre'),
    ])
    if (deHorneados.error || deProductos.error) {
      return setError('No se pudieron cargar los horneados. Revisa tu conexión y recarga.')
    }
    setHorneados(deHorneados.data)
    setProductos(deProductos.data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function borrar(id: string) {
    setPorBorrar(undefined)
    setError('')
    const { error } = await supabase.from('horneados').delete().eq('id', id)
    if (error) setError('No se pudo borrar el horneado. Revisa tu conexión e intenta de nuevo.')
    else await cargar()
  }

  return (
    <>
      <title>Horneados | PanPaty</title>
      <h1>Horneados</h1>
      <p className="descripcion">Cada horneado descuenta los insumos y suma lo que salió.</p>
      {error && <p role="alert">{error}</p>}
      <Link to="/horneados/nuevo" className="boton">
        Anotar horneado
      </Link>

      {productos.length > 0 && (
        <>
          <h2>Listo para vender</h2>
          <ul className="lista">
            {productos.map(({ id, nombre, stock }) => (
              <li key={id} className="fila">
                <span>{nombre}</span>
                <span className="cifra">{mostrarCantidad(stock, 'un')}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {horneados && <h2>Anotados</h2>}
      {horneados?.length === 0 && <p className="vacio">Aún no hay horneados anotados.</p>}
      <ul className="lista">
        {horneados?.map((horneado) => {
          const { id, fecha, tandas, unidades_producidas, costo_total, recetas } = horneado
          return (
            <li key={id}>
              <div className="fila">
                <span>
                  {recetas.productos.nombre}
                  <small>
                    {mostrarFecha(fecha)}. {tandas.toLocaleString('es-CL')}{' '}
                    {tandas === 1 ? 'tanda' : 'tandas'}
                  </small>
                </span>
                <span className="cifra">
                  {mostrarCantidad(unidades_producidas, 'un')}
                  <small>
                    {unidades_producidas > 0
                      ? `${mostrarPesos(costo_total / unidades_producidas)} por unidad`
                      : `${mostrarPesos(costo_total)} en insumos`}
                  </small>
                </span>
              </div>
              <button className="enlace" onClick={() => setPorBorrar(horneado)}>
                Borrar
              </button>
            </li>
          )
        })}
      </ul>
      {horneados?.length === ULTIMOS && <p className="vacio">Se muestran los últimos {ULTIMOS}.</p>}

      {porBorrar && (
        <Ventana titulo="¿Borrar este horneado?" cerrar={() => setPorBorrar(undefined)}>
          <p>
            Es el de {mostrarCantidad(porBorrar.unidades_producidas, 'un')} del{' '}
            {mostrarFecha(porBorrar.fecha)}. Los insumos volverán al inventario y se restarán las
            unidades. No se puede deshacer.
          </p>
          <div className="acciones">
            <button onClick={() => borrar(porBorrar.id)}>Borrar horneado</button>
            <button className="secundario" onClick={() => setPorBorrar(undefined)}>
              Cancelar
            </button>
          </div>
        </Ventana>
      )}
    </>
  )
}
