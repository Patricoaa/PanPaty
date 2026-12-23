import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { CampoCantidad, cantidadVacia, leerCantidad } from '../componentes/CampoCantidad'
import { BotonesVentana, Confirmar } from '../componentes/Confirmar'
import { FormInsumo } from '../componentes/FormInsumo'
import { FormMerma } from '../componentes/FormMerma'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Ventana } from '../componentes/Ventana'
import { Volver } from '../componentes/Volver'
import { mostrarCantidad, mostrarCosto, mostrarDia } from '../formato'
import { supabase } from '../supabase'
import type { Insumo } from '../useInsumos'

interface Movimiento {
  id: string
  fecha: string
  cantidad: number
  motivo: string
  nota: string | null
}

const MOTIVOS: Record<string, string> = {
  compra: 'Compra',
  horneado: 'Horneado',
  merma: 'Pérdida o merma',
  salida: 'Uso u otra salida',
  ajuste: 'Corrección por conteo',
}

const SIN_CONEXION = 'No se pudo guardar. Revisa si tienes internet e intenta de nuevo.'
const ULTIMOS = 50

export function DetalleInsumo() {
  const { id } = useParams()
  const [insumo, setInsumo] = useState<Insumo>()
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [ventana, setVentana] = useState<'merma' | 'conteo' | 'editar' | 'borrar'>()
  const [errorCarga, setErrorCarga] = useState(false)
  const avisar = useAvisar()
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const [deInsumo, deMovimientos] = await Promise.all([
      supabase.from('insumos_con_stock').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('movimientos')
        .select('id, fecha, cantidad, motivo, nota')
        .eq('insumo_id', id)
        .order('fecha', { ascending: false })
        .limit(ULTIMOS),
    ])
    if (deInsumo.error || deMovimientos.error) {
      return setErrorCarga(true)
    }
    if (!deInsumo.data) return setError('Este insumo ya no existe.')
    setError('')
    setInsumo(deInsumo.data)
    setMovimientos(deMovimientos.data)
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function listo(aviso: string) {
    setVentana(undefined)
    await cargar()
    avisar(aviso)
  }

  async function borrar() {
    setVentana(undefined)
    const { error } = await supabase.from('insumos').delete().eq('id', id)
    if (error) setError('No se pudo borrar. Revisa si tienes internet e intenta de nuevo.')
    else avisar(`${insumo?.nombre} se borró.`, '/inventario')
  }

  const cerrar = () => setVentana(undefined)

  return (
    <>
      <title>{`${insumo?.nombre ?? 'Insumo'} | PanPaty`}</title>
      <Volver a="/inventario">Volver al inventario</Volver>
      {errorCarga && <ErrorCarga>No se pudo cargar el insumo.</ErrorCarga>}
      {!insumo && !error && !errorCarga && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      {insumo && (
        <>
          <h1>{insumo.nombre}</h1>
          <p className="stock">{mostrarCantidad(insumo.stock, insumo.unidad)}</p>
          <p className="descripcion">
            {insumo.costo_unitario > 0 && 'Costo promedio: '}
            {mostrarCosto(insumo.costo_unitario, insumo.unidad)}
            {insumo.stock_minimo > 0 &&
              `. Avisa cuando queden ${mostrarCantidad(insumo.stock_minimo, insumo.unidad)}`}
          </p>
          {insumo.stock < 0 && (
            <MensajeError>
              Salió más de lo que entró. Anota la compra que falta o corrige con un conteo.
            </MensajeError>
          )}
          <div className="acciones">
            <button onClick={() => setVentana('merma')}>Anotar pérdida o merma</button>
            <button className="secundario" onClick={() => setVentana('conteo')}>
              Corregir con conteo
            </button>
            <button className="secundario" onClick={() => setVentana('editar')}>
              Editar
            </button>
          </div>

          <h2>Lo que entró y salió</h2>
          {movimientos.length === 0 ? (
            <>
              <p className="vacio">
                Todavía no hay nada anotado. Si ya tienes de este insumo, toca “Corregir con conteo”.
              </p>
              <button className="peligro" onClick={() => setVentana('borrar')}>
                Borrar insumo
              </button>
            </>
          ) : (
            <ul className="lista">
              {movimientos.map(({ id, fecha, cantidad, motivo, nota }) => (
                <li key={id} className="fila">
                  <span>
                    {MOTIVOS[motivo] ?? motivo}
                    <small>
                      {mostrarDia(fecha)}
                      {nota && `. ${nota}`}
                    </small>
                  </span>
                  <span className="cifra">
                    {cantidad > 0 && '+'}
                    {mostrarCantidad(cantidad, insumo.unidad)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {movimientos.length === ULTIMOS && (
            <p className="vacio">Se muestran los últimos {ULTIMOS}.</p>
          )}

          {ventana === 'merma' && (
            <FormMerma
              articulos={[{ tipo: 'insumo', ...insumo }]}
              cerrar={cerrar}
              alGuardar={(merma) => listo(merma.resumen)}
            />
          )}
          {ventana === 'conteo' && <Conteo insumo={insumo} cerrar={cerrar} listo={() => listo('Cantidad corregida.')} />}
          {ventana === 'editar' && <FormInsumo insumo={insumo} cerrar={cerrar} alGuardar={() => listo('Cambios guardados.')} />}
          {ventana === 'borrar' && (
            <Confirmar titulo={`¿Borrar ${insumo.nombre}?`} accion="borrarlo" confirmar={borrar} cerrar={cerrar}>
              No se puede deshacer.
            </Confirmar>
          )}
        </>
      )}
    </>
  )
}

interface PropsVentana {
  insumo: Insumo
  cerrar: () => void
  listo: () => void
}

function Conteo({ insumo, cerrar, listo }: PropsVentana) {
  const [cantidad, setCantidad] = useState(() => cantidadVacia(insumo.unidad))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const valor = leerCantidad(cantidad, insumo.unidad)
    if (valor === null) return setError('Escribe cuánto hay, por ejemplo 12 o 0,5.')
    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('ajustar_stock', {
      p_insumo_id: insumo.id,
      p_contado: valor,
    })
    setGuardando(false)
    if (error) setError(SIN_CONEXION)
    else listo()
  }

  return (
    <Ventana titulo={`Contar ${insumo.nombre}`} cerrar={cerrar}>
      <p>
        La app dice que quedan {mostrarCantidad(insumo.stock, insumo.unidad)}. Escribe lo que
        contaste y se anotará la diferencia.
      </p>
      <form onSubmit={guardar} onChange={() => setError('')}>
        <CampoCantidad
          etiqueta="Cuánto hay de verdad"
          unidad={insumo.unidad}
          valor={cantidad}
          cambiar={setCantidad}
        />
        {error && <MensajeError>{error}</MensajeError>}
        <BotonesVentana guardando={guardando} texto="Guardar conteo" cerrar={cerrar} />
      </form>
    </Ventana>
  )
}
