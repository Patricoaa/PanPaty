import { type FormEvent, useState } from 'react'
import { medidas, type Unidad } from '../formato'
import { supabase } from '../supabase'
import type { Insumo } from '../useInsumos'
import { CampoCantidad, cantidadVacia, leerCantidad } from './CampoCantidad'
import { Ventana } from './Ventana'

interface Props {
  /** Vacío para crear uno nuevo. */
  insumo?: Insumo
  cerrar: () => void
  alGuardar: (id: string, unidad: Unidad) => void
}

const UNIDADES: [Unidad, string][] = [
  ['g', 'Por peso (kg)'],
  ['ml', 'Por volumen (litros)'],
  ['un', 'Por unidad'],
]

function minimoInicial(insumo?: Insumo) {
  if (!insumo) return cantidadVacia('g')
  const { factor, nombre } = medidas[insumo.unidad][0]
  return { texto: String(insumo.stock_minimo / factor).replace('.', ','), medida: nombre }
}

export function FormInsumo({ insumo, cerrar, alGuardar }: Props) {
  const [nombre, setNombre] = useState(insumo?.nombre ?? '')
  const [unidad, setUnidad] = useState<Unidad>(insumo?.unidad ?? 'g')
  const [minimo, setMinimo] = useState(() => minimoInicial(insumo))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const stock_minimo = minimo.texto.trim() ? leerCantidad(minimo, unidad) : 0
    if (!nombre.trim()) return setError('Escribe el nombre del insumo.')
    if (stock_minimo === null) return setError('El aviso debe ser un número, como 5 o 2,5.')

    setError('')
    setGuardando(true)
    const datos = { nombre: nombre.trim(), stock_minimo }
    const tabla = supabase.from('insumos')
    // La unidad no se cambia después: alteraría lo que ya está anotado.
    const cambio = insumo
      ? tabla.update(datos).eq('id', insumo.id)
      : tabla.insert({ ...datos, unidad })
    const { data, error } = await cambio.select('id').single()
    setGuardando(false)
    if (data) return alGuardar(data.id, unidad)
    setError(
      error?.code === '23505'
        ? 'Ya hay un insumo con ese nombre.'
        : 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.',
    )
  }

  return (
    <Ventana titulo={insumo ? 'Editar insumo' : 'Nuevo insumo'} cerrar={cerrar}>
      <form onSubmit={guardar}>
        <label>
          Nombre
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        {!insumo && (
          <label>
            Cómo se mide
            <select
              value={unidad}
              onChange={(e) => {
                const nueva = e.target.value as Unidad
                setUnidad(nueva)
                setMinimo({ ...cantidadVacia(nueva), texto: minimo.texto })
              }}
            >
              {UNIDADES.map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </label>
        )}
        <CampoCantidad
          etiqueta="Avisar cuando queden (opcional)"
          unidad={unidad}
          valor={minimo}
          cambiar={setMinimo}
        />
        {error && <p role="alert">{error}</p>}
        <div className="acciones">
          <button disabled={guardando}>Guardar</button>
          <button type="button" className="secundario" onClick={cerrar}>
            Cancelar
          </button>
        </div>
      </form>
    </Ventana>
  )
}
