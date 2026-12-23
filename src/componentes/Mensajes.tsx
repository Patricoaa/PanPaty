import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Icono } from './Icono'

/** Algo salió mal al guardar, o falta un dato. */
export function MensajeError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="mensaje error">
      <Icono nombre="alerta" />
      <div>{children}</div>
    </div>
  )
}

/** No se pudieron traer los datos. La app instalada no tiene botón de recargar. */
export function ErrorCarga({ children }: { children: string }) {
  return (
    <MensajeError>
      <p>{children} Revisa si tienes internet.</p>
      <button type="button" className="secundario" onClick={() => location.reload()}>
        Intentar de nuevo
      </button>
    </MensajeError>
  )
}

export const Cargando = () => (
  <p role="status" className="vacio">
    Cargando…
  </p>
)

/** Confirma lo que se acaba de hacer. Se queda hasta cambiar de pantalla. */
export function Hecho({ children }: { children: ReactNode }) {
  return (
    <div className="mensaje hecho">
      <Icono nombre="listo" />
      <div>{children}</div>
    </div>
  )
}

/** Muestra arriba de la pantalla lo que se avisó con `useAvisar`. */
export function Aviso() {
  const { state } = useLocation()
  return <div role="status">{state?.aviso && <Hecho>{state.aviso}</Hecho>}</div>
}

/** Avisa que algo quedó hecho, en esta misma pantalla o en otra. */
export function useAvisar() {
  const navegar = useNavigate()
  return (aviso: string, ruta = '.') => navegar(ruta, { replace: true, state: { aviso } })
}
