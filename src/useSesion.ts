import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** `undefined` mientras se averigua, `null` si nadie ha entrado. */
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    // Avisa también al empezar, con la sesión guardada en este aparato.
    const suscripcion = supabase?.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva))
    return () => suscripcion?.data.subscription.unsubscribe()
  }, [])

  return sesion
}
