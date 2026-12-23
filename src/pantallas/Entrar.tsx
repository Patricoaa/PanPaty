import type { SupabaseClient } from '@supabase/supabase-js'
import { type FormEvent, useState } from 'react'

export function Entrar({ supabase }: { supabase: SupabaseClient }) {
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    setError('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(datos.get('correo')),
      password: String(datos.get('clave')),
    })
    setEnviando(false)
    if (error) {
      setError(
        error.code === 'invalid_credentials'
          ? 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.'
          : 'No se pudo entrar. Revisa tu conexión a internet e intenta de nuevo.',
      )
    }
  }

  return (
    <main className="entrar">
      <title>Entrar | PanPaty</title>
      <h1>PanPaty</h1>
      <form onSubmit={entrar}>
        <label>
          Correo
          <input name="correo" type="email" autoComplete="username" required />
        </label>
        <label>
          Contraseña
          <input name="clave" type="password" autoComplete="current-password" required />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
