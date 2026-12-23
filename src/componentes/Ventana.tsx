import { type ReactNode, useEffect, useRef } from 'react'

interface Props {
  titulo: string
  cerrar: () => void
  children: ReactNode
}

/** Ventana sobre la pantalla. Se cierra también con Escape o "atrás" en Android. */
export function Ventana({ titulo, cerrar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogo.current?.showModal()
  }, [])

  return (
    <dialog ref={dialogo} onClose={cerrar} aria-label={titulo}>
      <h2>{titulo}</h2>
      {children}
    </dialog>
  )
}
