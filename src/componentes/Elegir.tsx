import { useId } from 'react'

/** Lo que se guarda y lo que se lee. */
export type Opcion<T extends string> = readonly [T, string]

interface Props<T extends string> {
  etiqueta: string
  opciones: readonly Opcion<T>[]
  valor: T | ''
  elegir: (valor: T) => void
}

// Con más que esto, los botones obligan a deslizar demasiado.
const MAXIMO_A_LA_VISTA = 5

/** Pide una opción: todas a la vista si son pocas, o una lista si son muchas. */
export function Elegir<T extends string>(props: Props<T>) {
  return props.opciones.length > MAXIMO_A_LA_VISTA ? <Lista {...props} /> : <Opciones {...props} />
}

export function Opciones<T extends string>({ etiqueta, opciones, valor, elegir }: Props<T>) {
  const nombre = useId()
  return (
    <fieldset className="opciones">
      <legend>{etiqueta}</legend>
      {opciones.map(([opcion, texto]) => (
        <label key={opcion}>
          <input
            type="radio"
            name={nombre}
            checked={opcion === valor}
            onChange={() => elegir(opcion)}
          />
          {texto}
        </label>
      ))}
    </fieldset>
  )
}

export function Lista<T extends string>({ etiqueta, opciones, valor, elegir }: Props<T>) {
  return (
    <label>
      {etiqueta}
      <select value={valor} onChange={(e) => elegir(e.target.value as T)}>
        <option value="" disabled>
          Toca para elegir
        </option>
        {opciones.map(([opcion, texto]) => (
          <option key={opcion} value={opcion}>
            {texto}
          </option>
        ))}
      </select>
    </label>
  )
}
