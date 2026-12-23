import { useState } from 'react'
import { MensajeError } from '../componentes/Mensajes'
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
      <img src="./icono.svg" alt="" width="96" height="96" />
      <h1>PanPaty</h1>
      <p>Entra con tu cuenta de Google, la misma de tu correo Gmail. No necesitas otra contraseña.</p>
      {error && <MensajeError>No se pudo entrar. Intenta de nuevo.</MensajeError>}
      <button onClick={entrar}>Continuar con Google</button>
    </main>
  )
}
