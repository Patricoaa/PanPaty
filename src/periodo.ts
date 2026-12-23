/** Meses y años como los escribe un campo de fecha: "2026-12" y "2026". */
const partes = (texto: string) => texto.split('-').map(Number)

/** "2026-12" más 1 es "2027-01". */
export function moverMes(mes: string, cuantos: number) {
  const [anio, numero] = partes(mes)
  return new Date(anio, numero - 1 + cuantos, 1).toLocaleDateString('sv-SE').slice(0, 7)
}

/** "Diciembre de 2026". */
export function nombreMes(mes: string) {
  const [anio, numero] = partes(mes)
  const nombre = new Date(anio, numero - 1, 1).toLocaleDateString('es-CL', { month: 'long' })
  return `${nombre[0].toUpperCase()}${nombre.slice(1)} de ${anio}`
}

interface Periodo {
  /** Primer instante que cuenta. */
  desde: string
  /** Primer instante que ya no cuenta. */
  hasta: string
}

// Medianoche en este aparato, para que una venta de la noche quede en su día.
const inicio = (anio: number, mes: number, dia: number) => new Date(anio, mes - 1, dia).toISOString()

export function periodoMes(mes: string): Periodo {
  const [anio, numero] = partes(mes)
  return { desde: inicio(anio, numero, 1), hasta: inicio(anio, numero + 1, 1) }
}

export function periodoAnio(anio: number): Periodo {
  return { desde: inicio(anio, 1, 1), hasta: inicio(anio + 1, 1, 1) }
}

/** Del primer al último día, ambos incluidos. `null` si falta uno o están al revés. */
export function periodoDias(primero: string, ultimo: string): Periodo | null {
  if (!primero || !ultimo || primero > ultimo) return null
  const [anio, mes, dia] = partes(primero)
  const [anioFin, mesFin, diaFin] = partes(ultimo)
  return { desde: inicio(anio, mes, dia), hasta: inicio(anioFin, mesFin, diaFin + 1) }
}
