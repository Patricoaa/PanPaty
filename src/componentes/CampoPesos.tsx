import type { ReactNode } from 'react'
import { escribirPesos, leerPesos } from '../formato'

interface Props {
  etiqueta: string
  valor: string
  cambiar: (valor: string) => void
  /** Aclaración bajo el monto. */
  children?: ReactNode
}

/** Un monto en pesos. Al salir del campo pone los puntos, para notar un cero de más. */
export function CampoPesos({ etiqueta, valor, cambiar, children }: Props) {
  return (
    <label>
      {etiqueta}
      <span className="pesos">
        <input
          inputMode="numeric"
          autoComplete="off"
          value={valor}
          onChange={(e) => cambiar(e.target.value)}
          onBlur={() => {
            const pesos = leerPesos(valor)
            if (pesos !== null) cambiar(escribirPesos(pesos))
          }}
        />
      </span>
      {children}
    </label>
  )
}
