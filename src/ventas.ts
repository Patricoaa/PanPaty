export type Medio = 'efectivo' | 'transferencia' | 'tarjeta'

export const medios: [Medio, string][] = [
  ['efectivo', 'Efectivo'],
  ['transferencia', 'Transferencia'],
  ['tarjeta', 'Tarjeta'],
]

export interface LineaVenta {
  id: string
  cantidad: number
  precio_unitario: number
  productos: { nombre: string }
}

/** Lo que falta por pagar de una venta. */
export const saldoDe = ({ total, pagos }: { total: number; pagos: { monto: number }[] }) =>
  pagos.reduce((queda, { monto }) => queda - monto, total)

/** "10 Pan amasado, 2 Queque". */
export const resumirLineas = (lineas: LineaVenta[]) =>
  lineas.map((l) => `${l.cantidad.toLocaleString('es-CL')} ${l.productos.nombre}`).join(', ')

interface Pago {
  abono_id: string
  fecha: string
  monto: number
  medio: Medio
}

/** Junta las partes de un mismo pago que cubrió varias ventas, del más nuevo al más antiguo. */
export function juntarPagos(partes: Pago[]): Pago[] {
  const pagos = new Map<string, Pago>()
  for (const parte of partes) {
    const { abono_id, fecha, monto, medio } = parte
    const anterior = pagos.get(abono_id)?.monto ?? 0
    pagos.set(abono_id, { abono_id, fecha, medio, monto: anterior + monto })
  }
  return [...pagos.values()].sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha))
}
