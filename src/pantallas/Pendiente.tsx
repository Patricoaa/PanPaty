import { salir } from '../supabase'

interface Props {
  correo?: string
  error: boolean
  revisar: () => void
}

export function Pendiente({ correo, error, revisar }: Props) {
  return (
    <main className="entrar">
      <title>PanPaty</title>
      <h1>{error ? 'No se pudo conectar' : 'Ya estás registrado'}</h1>
      <p>
        {error
          ? 'Revisa tu conexión a internet e intenta de nuevo.'
          : `Falta que alguien de la amasandería acepte a ${correo} tocando el ícono de persona, arriba a la derecha.`}
      </p>
      <button onClick={revisar}>Revisar de nuevo</button>
      <button className="secundario" onClick={salir}>
        Salir
      </button>
    </main>
  )
}
