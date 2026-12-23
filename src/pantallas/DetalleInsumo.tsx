import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CampoCantidad, cantidadVacia, leerCantidad } from '../componentes/CampoCantidad'
import { FormInsumo } from '../componentes/FormInsumo'
import { Ventana } from '../componentes/Ventana'
import { mostrarCantidad, mostrarCosto, mostrarFecha } from '../formato'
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
  merma: 'Merma',
  salida: 'Uso u otra salida',
  ajuste: 'Corrección por conteo',
}

const SIN_CONEXION = 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.'
const ULTIMOS = 50

export function DetalleInsumo() {
  const { id } = useParams()
  const navegar = useNavigate()
  const [insumo, setInsumo] = useState<Insumo>()
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [ventana, setVentana] = useState<'salida' | 'conteo' | 'editar'>()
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
      return setError('No se pudo cargar el insumo. Revisa tu conexión y recarga.')
    }
    if (!deInsumo.data) return setError('Este insumo ya no existe.')
    setError('')
    setInsumo(deInsumo.data)
    setMovimientos(deMovimientos.data)
  }, [id])

  useEffect(() => {
    cargar()
  }, [cargar])

  function listo() {
    setVentana(undefined)
    cargar()
  }

  async function borrar() {
    const { error } = await supabase.from('insumos').delete().eq('id', id)
    if (error) setError('No se pudo borrar. Revisa tu conexión e intenta de nuevo.')
    else navegar('/inventario', { replace: true })
  }

  const cerrar = () => setVentana(undefined)

  return (
    <>
      <title>{`${insumo?.nombre ?? 'Insumo'} | PanPaty`}</title>
      <Link to="/inventario" className="volver">
        Volver al inventario
      </Link>
      {error && <p role="alert">{error}</p>}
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
            <p role="alert">
              Salió más de lo que entró. Anota la compra que falta o corrige con un conteo.
            </p>
          )}
          <div className="acciones">
            <button onClick={() => setVentana('salida')}>Anotar salida</button>
            <button className="secundario" onClick={() => setVentana('conteo')}>
              Corregir con conteo
            </button>
            <button className="secundario" onClick={() => setVentana('editar')}>
              Editar
            </button>
          </div>

          <h2>Movimientos</h2>
          {movimientos.length === 0 ? (
            <>
              <p className="vacio">
                Todavía no hay movimientos. Si ya tienes de este insumo, anótalo con un conteo.
              </p>
              <button className="secundario" onClick={borrar}>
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
                      {mostrarFecha(fecha)}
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

          {ventana === 'salida' && <Salida insumo={insumo} cerrar={cerrar} listo={listo} />}
          {ventana === 'conteo' && <Conteo insumo={insumo} cerrar={cerrar} listo={listo} />}
          {ventana === 'editar' && <FormInsumo insumo={insumo} cerrar={cerrar} alGuardar={listo} />}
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

function Salida({ insumo, cerrar, listo }: PropsVentana) {
  const [cantidad, setCantidad] = useState(() => cantidadVacia(insumo.unidad))
  const [motivo, setMotivo] = useState('merma')
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const valor = leerCantidad(cantidad, insumo.unidad)
    if (!valor) return setError('Escribe cuánto salió, por ejemplo 2 o 0,5.')
    if (valor > insumo.stock) {
      const queda = mostrarCantidad(insumo.stock, insumo.unidad)
      return setError(`Según la app queda ${queda}. Si hay más, corrige primero con un conteo.`)
    }
    setError('')
    setGuardando(true)
    const { error } = await supabase
      .from('movimientos')
      .insert({ insumo_id: insumo.id, cantidad: -valor, motivo, nota: nota.trim() || null })
    setGuardando(false)
    if (error) setError(SIN_CONEXION)
    else listo()
  }

  return (
    <Ventana titulo={`Salida de ${insumo.nombre}`} cerrar={cerrar}>
      <form onSubmit={guardar}>
        <CampoCantidad
          etiqueta="Cuánto salió"
          unidad={insumo.unidad}
          valor={cantidad}
          cambiar={setCantidad}
        />
        <label>
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            <option value="merma">Merma: se perdió, venció o cayó</option>
            <option value="salida">Uso u otra salida</option>
          </select>
        </label>
        <label>
          Nota (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <Botones guardando={guardando} cerrar={cerrar} />
      </form>
    </Ventana>
  )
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
      <form onSubmit={guardar}>
        <CampoCantidad
          etiqueta="Cuánto hay de verdad"
          unidad={insumo.unidad}
          valor={cantidad}
          cambiar={setCantidad}
        />
        {error && <p role="alert">{error}</p>}
        <Botones guardando={guardando} cerrar={cerrar} />
      </form>
    </Ventana>
  )
}

function Botones({ guardando, cerrar }: { guardando: boolean; cerrar: () => void }) {
  return (
    <div className="acciones">
      <button disabled={guardando}>Guardar</button>
      <button type="button" className="secundario" onClick={cerrar}>
        Cancelar
      </button>
    </div>
  )
}
