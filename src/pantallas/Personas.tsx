import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'

interface Miembro {
  correo: string
  aceptado: boolean
}

export function Personas({ miCorreo }: { miCorreo?: string }) {
  const [miembros, setMiembros] = useState<Miembro[]>([])
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    // Primero quienes esperan.
    const { data, error } = await supabase
      .from('miembros')
      .select('correo, aceptado')
      .order('aceptado')
      .order('correo')
    if (error) setError('No se pudo cargar la lista. Revisa tu conexión a internet.')
    else setMiembros(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function cambiar(correo: string, accion: 'aceptar' | 'quitar') {
    setError('')
    const tabla = supabase.from('miembros')
    const cambio = accion === 'aceptar' ? tabla.update({ aceptado: true }) : tabla.delete()
    const { error } = await cambio.eq('correo', correo)
    if (error) setError(`No se pudo ${accion} a ${correo}. Intenta de nuevo.`)
    else await cargar()
  }

  return (
    <>
      <title>Personas | PanPaty</title>
      <h1>Personas</h1>
      <p className="descripcion">
        Quienes aceptes aquí podrán ver y cambiar todos los datos. Acepta solo a gente que conozcas.
      </p>
      {error && <p role="alert">{error}</p>}
      <ul className="personas">
        {miembros.map(({ correo, aceptado }) => (
          <li key={correo}>
            <span>
              {correo}
              <small>
                {correo === miCorreo?.toLowerCase() ? 'Tú' : aceptado ? 'Aceptada' : 'Espera que la aceptes'}
              </small>
            </span>
            {!aceptado && <button onClick={() => cambiar(correo, 'aceptar')}>Aceptar</button>}
            {correo !== miCorreo?.toLowerCase() && (
              <button className="secundario" onClick={() => cambiar(correo, 'quitar')}>
                {aceptado ? 'Quitar' : 'Rechazar'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
