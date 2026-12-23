import { type ReactNode, useId } from 'react'
import { escribirNumero, leerNumero } from '../formato'
import { Icono } from './Icono'

interface Props {
  etiqueta: string
  valor: string
  cambiar: (valor: string) => void
  /** Aclaración bajo el número. */
  children?: ReactNode
}

/** Un número que se escribe o se ajusta con los botones de menos y más. */
export function CampoNumero({ etiqueta, valor, cambiar, children }: Props) {
  const id = useId()
  const actual = leerNumero(valor) ?? 0
  return (
    <div className="numero">
      <label htmlFor={id}>{etiqueta}</label>
      <div>
        <button
          type="button"
          className="secundario"
          aria-label={`Quitar uno a: ${etiqueta}`}
          disabled={actual <= 0}
          onClick={() => cambiar(escribirNumero(Math.max(0, actual - 1)))}
        >
          <Icono nombre="menos" />
        </button>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={valor}
          onChange={(e) => cambiar(e.target.value)}
        />
        <button
          type="button"
          className="secundario"
          aria-label={`Sumar uno a: ${etiqueta}`}
          onClick={() => cambiar(escribirNumero(actual + 1))}
        >
          <Icono nombre="mas" />
        </button>
      </div>
      {children}
    </div>
  )
}
