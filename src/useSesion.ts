import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** `undefined` mientras se averigua, `null` si nadie ha entrado. */
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null | undefined>()

  useEffect(() => {
    // Avisa también al empezar, con la sesión guardada en este aparato.
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva))
    return () => data.subscription.unsubscribe()
  }, [])

  return sesion
}
