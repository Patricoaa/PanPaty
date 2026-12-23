import { ayer, hoy } from './fecha'

/** Unidad en que se guarda un insumo. */
export type Unidad = 'g' | 'ml' | 'un'

interface Medida {
  nombre: string
  /** Cuántas unidades guardadas hay en una de estas. */
  factor: number
}

/** Medidas en que se puede escribir una cantidad. La primera es la habitual. */
export const medidas: Record<Unidad, Medida[]> = {
  g: [
    { nombre: 'kg', factor: 1000 },
    { nombre: 'g', factor: 1 },
  ],
  ml: [
    { nombre: 'litros', factor: 1000 },
    { nombre: 'ml', factor: 1 },
  ],
  un: [{ nombre: 'unidades', factor: 1 }],
}

// Punto para los miles, como en "18.000" o "1.250,5".
const CON_MILES = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/

/** Lee "1,5", "1.5" o "1.250,5". Devuelve `null` si no es una cantidad. */
export function leerNumero(texto: string): number | null {
  let limpio = texto.trim()
  if (CON_MILES.test(limpio)) limpio = limpio.replaceAll('.', '')
  limpio = limpio.replace(',', '.')
  return /^\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : null
}

/** Un número para poner en un campo, de modo que `leerNumero` lo lea igual. */
export const escribirNumero = (valor: number) => String(valor).replace('.', ',')

/** Un monto para poner en un campo, con puntos: "18.000". */
export const escribirPesos = (valor: number) => numero(valor, 0)

/** Lee pesos enteros: "18000", "18.000" o "$ 18.000". */
export function leerPesos(texto: string): number | null {
  const valor = leerNumero(texto.replace('$', ''))
  return Number.isInteger(valor) ? valor : null
}

function numero(valor: number, decimales: number) {
  return valor.toLocaleString('es-CL', { maximumFractionDigits: decimales, useGrouping: true })
}

export const mostrarPesos = (valor: number) => `$${numero(valor, 0)}`

export function mostrarCantidad(cantidad: number, unidad: Unidad): string {
  if (unidad === 'un') return `${numero(cantidad, 2)} ${cantidad === 1 ? 'unidad' : 'unidades'}`
  if (Math.abs(cantidad) < 1000) return `${numero(cantidad, 1)} ${unidad}`
  return `${numero(cantidad / 1000, 3)} ${unidad === 'g' ? 'kg' : 'L'}`
}

/** Costo por kilo, litro o unidad, que es como se compara en la tienda. */
export function mostrarCosto(costoUnitario: number, unidad: Unidad): string {
  if (costoUnitario === 0) return 'Sin costo'
  const valor = costoUnitario * medidas[unidad][0].factor
  const nombre = { g: 'kg', ml: 'litro', un: 'unidad' }[unidad]
  return `$${numero(valor, valor < 100 ? 1 : 0)} por ${nombre}`
}

/** "23 de diciembre", con el año solo si no es el actual. */
export function mostrarFecha(fecha: string): string {
  const dia = new Date(fecha)
  const esteAnio = dia.getFullYear() === new Date().getFullYear()
  return dia.toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'long',
    year: esteAnio ? undefined : 'numeric',
  })
}

/** Para listas: "Hoy", "Ayer" o la fecha. */
export function mostrarDia(fecha: string): string {
  const dia = new Date(fecha).toLocaleDateString('sv-SE')
  return dia === hoy() ? 'Hoy' : dia === ayer() ? 'Ayer' : mostrarFecha(fecha)
}
