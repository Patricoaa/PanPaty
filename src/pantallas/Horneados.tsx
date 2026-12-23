import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Confirmar } from '../componentes/Confirmar'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { mostrarCantidad, mostrarDia, mostrarFecha, mostrarPesos } from '../formato'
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
  const [errorCarga, setErrorCarga] = useState(false)
  const avisar = useAvisar()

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
      return setErrorCarga(true)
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
    if (error) setError('No se pudo borrar el horneado. Revisa si tienes internet e intenta de nuevo.')
    else {
      await cargar()
      avisar('Horneado borrado.')
    }
  }

  return (
    <>
      <title>Horneados | PanPaty</title>
      <h1>Horneados</h1>
      <p className="descripcion">Lo que sale del horno. Los insumos usados se descuentan solos.</p>
      {errorCarga && <ErrorCarga>No se pudieron cargar los horneados.</ErrorCarga>}
      {error && <MensajeError>{error}</MensajeError>}
      <Link to="/horneados/nuevo" className="boton">
        Anotar horneado
      </Link>

      {!horneados && !errorCarga && <Cargando />}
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

      {horneados && <h2>Horneados anotados</h2>}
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
                    {mostrarDia(fecha)}. {tandas.toLocaleString('es-CL')}{' '}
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
              <button
                className="enlace peligro"
                aria-label={`Borrar horneado de ${recetas.productos.nombre}`}
                onClick={() => setPorBorrar(horneado)}
              >
                <Icono nombre="borrar" />
                Borrar
              </button>
            </li>
          )
        })}
      </ul>
      {horneados?.length === ULTIMOS && <p className="vacio">Se muestran los últimos {ULTIMOS}.</p>}

      {porBorrar && (
        <Confirmar
          titulo="¿Borrar este horneado?"
          accion="borrar el horneado"
          confirmar={() => borrar(porBorrar.id)}
          cerrar={() => setPorBorrar(undefined)}
        >
            Es el de {mostrarCantidad(porBorrar.unidades_producidas, 'un')} del{' '}
            {mostrarFecha(porBorrar.fecha)}. Los insumos volverán al inventario y se restarán las
            unidades. No se puede deshacer.
          </Confirmar>
      )}
    </>
  )
}
