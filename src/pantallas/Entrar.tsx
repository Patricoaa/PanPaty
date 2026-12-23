import { useState } from 'react'
import { supabase } from '../supabase'

// Google o Supabase vuelven con "?error=" si algo falla o la persona cancela.
const volvioConError = new URLSearchParams(location.search).has('error')

export function Entrar() {
  const [error, setError] = useState(volvioConError)

  async function entrar() {
    setError(false)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: location.origin + location.pathname,
        // Deja elegir la cuenta en vez de entrar siempre con la última.
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) setError(true)
  }

  return (
    <main className="entrar">
      <title>Entrar | PanPaty</title>
      <h1>PanPaty</h1>
      <p>Entra una vez con tu cuenta de Google. Este aparato te recordará.</p>
      {error && <p role="alert">No se pudo entrar. Intenta de nuevo.</p>}
      <button onClick={entrar}>Entrar con Google</button>
    </main>
  )
}
