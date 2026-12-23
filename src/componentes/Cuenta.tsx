import { useState } from 'react'
import { Link } from 'react-router'
import { salir } from '../supabase'
import { Confirmar } from './Confirmar'
import { Ventana } from './Ventana'

/** Ícono de arriba a la derecha, en todas las pantallas: quién está usando la app, quiénes más pueden entrar, y salir. */
export function Cuenta({ correo }: { correo?: string }) {
  const [ventana, setVentana] = useState<'cuenta' | 'salir'>()
  const cerrar = () => setVentana(undefined)
  return (
    <>
      <button className="cuenta" aria-label="Tu cuenta" onClick={() => setVentana('cuenta')}>
        <svg className="dibujo" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="9" r="7" />
          <path d="M2 30c0-8 5-12 14-12s14 4 14 12z" />
        </svg>
      </button>
      {ventana === 'cuenta' && (
        <Ventana titulo="Tu cuenta" cerrar={cerrar}>
          <p>Entraste con {correo}</p>
          <div className="acciones">
            <Link to="/personas" className="boton" onClick={cerrar}>
              Personas con acceso
            </Link>
            <button className="peligro" onClick={() => setVentana('salir')}>
              Salir de la app
            </button>
            <button className="secundario" onClick={cerrar}>
              Cerrar
            </button>
          </div>
        </Ventana>
      )}
      {ventana === 'salir' && (
        <Confirmar titulo="¿Salir de la app?" accion="salir" confirmar={salir} cerrar={cerrar}>
          No se borra nada. Para volver a entrar tendrás que usar tu cuenta de Google.
        </Confirmar>
      )}
    </>
  )
}
