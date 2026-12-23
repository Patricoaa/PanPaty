import type { ReactNode } from 'react'
import { Ventana } from './Ventana'

interface Props {
  titulo: string
  /** Lo que se va a hacer, como "borrar la venta". */
  accion: string
  confirmar: () => void
  cerrar: () => void
  children: ReactNode
}

/** Pregunta antes de algo que no se puede deshacer. Primero va la salida segura. */
export function Confirmar({ titulo, accion, confirmar, cerrar, children }: Props) {
  return (
    <Ventana titulo={titulo} cerrar={cerrar}>
      <p>{children}</p>
      <div className="acciones">
        <button className="secundario" onClick={cerrar}>
          No, volver
        </button>
        <button className="peligro" onClick={confirmar}>
          Sí, {accion}
        </button>
      </div>
    </Ventana>
  )
}

/** Botones al final de un formulario que se abre en una ventana. */
export function BotonesVentana(props: { guardando: boolean; texto: string; cerrar: () => void }) {
  return (
    <div className="acciones">
      <button disabled={props.guardando}>{props.guardando ? 'Guardando…' : props.texto}</button>
      <button type="button" className="secundario" onClick={props.cerrar}>
        Cancelar
      </button>
    </div>
  )
}
