import { useState } from 'react'
import { Link } from 'react-router'
import { salir } from '../supabase'
import { Confirmar } from './Confirmar'
import { Ventana } from './Ventana'

/** Quién está usando la app, quiénes más pueden entrar, y salir. */
export function Cuenta({ correo }: { correo?: string }) {
  const [ventana, setVentana] = useState<'cuenta' | 'salir'>()
  const cerrar = () => setVentana(undefined)
  return (
    <>
      <button className="cuenta secundario" onClick={() => setVentana('cuenta')}>
        Tu cuenta
      </button>
      {ventana === 'cuenta' && (
        <Ventana titulo="Tu cuenta" cerrar={cerrar}>
          <p>Entraste con {correo}</p>
          <div className="acciones">
            <Link to="/personas" className="boton">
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
