import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_CLAVE,
  // Con PKCE la vuelta de Google llega en "?code=" y no choca con las rutas "#/".
  { auth: { flowType: 'pkce' } },
)

/** Cierra la sesión solo en este aparato. */
export const salir = () => supabase.auth.signOut({ scope: 'local' })
