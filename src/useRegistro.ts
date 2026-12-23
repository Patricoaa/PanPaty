import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

type Registro = 'revisando' | 'aceptado' | 'pendiente' | 'error'

/** Registra a quien entra, si es su primera vez, y dice si ya fue aceptado. */
export function useRegistro(usuarioId: string | undefined) {
  const [registro, setRegistro] = useState<Registro>('revisando')

  const revisar = useCallback(async () => {
    const { data, error } = await supabase.rpc('registrarme')
    setRegistro(error ? 'error' : data ? 'aceptado' : 'pendiente')
  }, [])

  useEffect(() => {
    setRegistro('revisando')
    if (usuarioId) revisar()
  }, [usuarioId, revisar])

  return { registro, revisar }
}
