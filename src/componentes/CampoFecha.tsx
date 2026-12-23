import { useState } from 'react'
import { ayer, hoy } from '../fecha'
import { Opciones } from './Elegir'

interface Props {
  valor: string
  cambiar: (valor: string) => void
}

const DIAS = [
  ['hoy', 'Hoy'],
  ['ayer', 'Ayer'],
  ['otro', 'Otro día'],
] as const

/** El día en que pasó. El calendario solo aparece si no fue hoy ni ayer. */
export function CampoFecha({ valor, cambiar }: Props) {
  const [dia, setDia] = useState<'hoy' | 'ayer' | 'otro'>(() =>
    valor === hoy() ? 'hoy' : valor === ayer() ? 'ayer' : 'otro',
  )
  return (
    <>
      <Opciones
        etiqueta="Qué día fue"
        opciones={DIAS}
        valor={dia}
        elegir={(nuevo) => {
          setDia(nuevo)
          if (nuevo !== 'otro') cambiar(nuevo === 'hoy' ? hoy() : ayer())
        }}
      />
      {dia === 'otro' && (
        <label>
          Elige el día
          <input
            type="date"
            max={hoy()}
            value={valor}
            onChange={(e) => cambiar(e.target.value)}
          />
        </label>
      )}
    </>
  )
}
