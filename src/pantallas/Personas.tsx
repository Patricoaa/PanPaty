import { useCallback, useEffect, useState } from 'react'
import { Confirmar } from '../componentes/Confirmar'
import { Volver } from '../componentes/Volver'
import { ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { supabase } from '../supabase'

interface Miembro {
  correo: string
  aceptado: boolean
}

export function Personas({ miCorreo }: { miCorreo?: string }) {
  const [miembros, setMiembros] = useState<Miembro[]>([])
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState(false)
  const [porQuitar, setPorQuitar] = useState<Miembro>()
  const avisar = useAvisar()

  const cargar = useCallback(async () => {
    // Primero quienes esperan.
    const { data, error } = await supabase
      .from('miembros')
      .select('correo, aceptado')
      .order('aceptado')
      .order('correo')
    if (error) setErrorCarga(true)
    else setMiembros(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function cambiar(correo: string, accion: 'aceptar' | 'quitar') {
    setPorQuitar(undefined)
    setError('')
    const tabla = supabase.from('miembros')
    const cambio = accion === 'aceptar' ? tabla.update({ aceptado: true }) : tabla.delete()
    const { error } = await cambio.eq('correo', correo)
    if (error) setError(`No se pudo ${accion} a ${correo}. Intenta de nuevo.`)
    else {
      await cargar()
      avisar(accion === 'aceptar' ? `${correo} ya puede entrar.` : `${correo} ya no puede entrar.`)
    }
  }

  return (
    <>
      <title>Personas | PanPaty</title>
      <Volver a="/inicio">Volver al inicio</Volver>
      <h1>Personas con acceso</h1>
      <p className="descripcion">
        Quienes aceptes aquí podrán ver y cambiar todos los datos. Acepta solo a gente que conozcas.
      </p>
      {errorCarga && <ErrorCarga>No se pudo cargar la lista.</ErrorCarga>}
      {error && <MensajeError>{error}</MensajeError>}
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
              <button className="secundario" onClick={() => setPorQuitar({ correo, aceptado })}>
                {aceptado ? 'Quitar' : 'Rechazar'}
              </button>
            )}
          </li>
        ))}
      </ul>

      {porQuitar && (
        <Confirmar
          titulo={porQuitar.aceptado ? '¿Quitar a esta persona?' : '¿Rechazar a esta persona?'}
          accion={porQuitar.aceptado ? 'quitarla' : 'rechazarla'}
          confirmar={() => cambiar(porQuitar.correo, 'quitar')}
          cerrar={() => setPorQuitar(undefined)}
        >
          {porQuitar.correo} no podrá ver ni cambiar nada en la app.
        </Confirmar>
      )}
    </>
  )
}
