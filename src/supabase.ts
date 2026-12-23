import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_CLAVE

/** `null` mientras no se configure .env.local; la app se puede recorrer igual. */
export const supabase = url && clave ? createClient(url, clave) : null
