import { type FormEvent, useState } from 'react'
import { supabase } from '../supabase'
import { Ventana } from './Ventana'

interface Props {
  cerrar: () => void
  alGuardar: (id: string) => void
}

export function FormCliente({ cerrar, alGuardar }: Props) {
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!nombre.trim()) return setError('Escribe el nombre del cliente.')

    setError('')
    setGuardando(true)
    const { data, error } = await supabase
      .from('clientes')
      .insert({ nombre: nombre.trim(), telefono: telefono.trim() || null })
      .select('id')
      .single()
    setGuardando(false)
    if (data) return alGuardar(data.id)
    setError(
      error?.code === '23505'
        ? 'Ya hay un cliente con ese nombre. Elígelo de la lista o agrega su apellido.'
        : 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.',
    )
  }

  return (
    <Ventana titulo="Nuevo cliente" cerrar={cerrar}>
      <form onSubmit={guardar}>
        <label>
          Nombre
          <input autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label>
          Teléfono (opcional)
          <input
            type="tel"
            autoComplete="off"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
          />
        </label>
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
