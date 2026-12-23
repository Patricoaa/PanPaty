import { type FormEvent, useState } from 'react'
import { medidas, type Unidad } from '../formato'
import { supabase } from '../supabase'
import type { Insumo } from '../useInsumos'
import { CampoCantidad, cantidadVacia, leerCantidad } from './CampoCantidad'
import { BotonesVentana } from './Confirmar'
import { Opciones } from './Elegir'
import { MensajeError } from './Mensajes'
import { Ventana } from './Ventana'

interface Props {
  /** Vacío para crear uno nuevo. */
  insumo?: Insumo
  /** Con qué partir al crear uno nuevo. */
  inicial?: { nombre: string; unidad: Unidad }
  cerrar: () => void
  alGuardar: (id: string, unidad: Unidad) => void
}

const UNIDADES: [Unidad, string][] = [
  ['g', 'Por kilos'],
  ['ml', 'Por litros'],
  ['un', 'Por unidades'],
]

function minimoInicial(insumo?: Insumo, unidad: Unidad = 'g') {
  if (!insumo) return cantidadVacia(unidad)
  const { factor, nombre } = medidas[insumo.unidad][0]
  return { texto: String(insumo.stock_minimo / factor).replace('.', ','), medida: nombre }
}

export function FormInsumo({ insumo, inicial, cerrar, alGuardar }: Props) {
  const [nombre, setNombre] = useState(insumo?.nombre ?? inicial?.nombre ?? '')
  const [unidad, setUnidad] = useState<Unidad>(insumo?.unidad ?? inicial?.unidad ?? 'g')
  const [minimo, setMinimo] = useState(() => minimoInicial(insumo, inicial?.unidad))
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
        ? 'Ya hay un insumo con ese nombre. Búscalo en la lista o usa otro nombre.'
        : 'No se pudo guardar. Revisa si tienes internet e intenta de nuevo.',
    )
  }

  return (
    <Ventana titulo={insumo ? 'Editar insumo' : 'Nuevo insumo'} cerrar={cerrar}>
      <form onSubmit={guardar} onChange={() => setError('')}>
        <label>
          Nombre
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        {!insumo && (
          <Opciones
            etiqueta="Cómo lo cuentas"
            opciones={UNIDADES}
            valor={unidad}
            elegir={(nueva) => {
              setUnidad(nueva)
              setMinimo({ ...cantidadVacia(nueva), texto: minimo.texto })
            }}
          />
        )}
        <CampoCantidad
          etiqueta="Avísame cuando queden (opcional)"
          unidad={unidad}
          valor={minimo}
          cambiar={setMinimo}
        />
        {error && <MensajeError>{error}</MensajeError>}
        <BotonesVentana guardando={guardando} texto="Guardar insumo" cerrar={cerrar} />
      </form>
    </Ventana>
  )
}
