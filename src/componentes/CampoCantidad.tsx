import { escribirNumero, leerNumero, medidas, type Unidad } from '../formato'

/** Lo que la persona escribió y en qué medida: "1,5" y "kg". */
export interface Cantidad {
  texto: string
  medida: string
}

export const cantidadVacia = (unidad: Unidad): Cantidad => ({
  texto: '',
  medida: medidas[unidad][0].nombre,
})

/** Una cantidad guardada, lista para editar: 750 g queda "750" en "g". */
export function escribirCantidad(cantidad: number, unidad: Unidad): Cantidad {
  const opciones = medidas[unidad]
  const { nombre, factor } = opciones.find((m) => cantidad >= m.factor) ?? opciones[0]
  return { texto: escribirNumero(cantidad / factor), medida: nombre }
}

/** Pasa lo escrito a la unidad en que se guarda, o `null` si no es un número. */
export function leerCantidad({ texto, medida }: Cantidad, unidad: Unidad): number | null {
  const valor = leerNumero(texto)
  const factor = medidas[unidad].find(({ nombre }) => nombre === medida)?.factor
  if (valor === null || factor === undefined) return null
  // Redondea a milésimas para no guardar 1100.0000000000002.
  return Math.round(valor * factor * 1000) / 1000
}

interface Props {
  etiqueta: string
  unidad: Unidad
  valor: Cantidad
  cambiar: (valor: Cantidad) => void
}

export function CampoCantidad({ etiqueta, unidad, valor, cambiar }: Props) {
  const opciones = medidas[unidad]
  return (
    <div className="campo">
      <label>
        {etiqueta}
        {opciones.length === 1 && ` (${opciones[0].nombre})`}
        <input
          inputMode="decimal"
          autoComplete="off"
          value={valor.texto}
          onChange={(e) => cambiar({ ...valor, texto: e.target.value })}
        />
      </label>
      {opciones.length > 1 && (
        <select
          aria-label={`Medida de ${etiqueta.toLowerCase()}`}
          value={valor.medida}
          onChange={(e) => cambiar({ ...valor, medida: e.target.value })}
        >
          {opciones.map(({ nombre }) => (
            <option key={nombre}>{nombre}</option>
          ))}
        </select>
      )}
    </div>
  )
}
