import { expect, test } from 'vitest'
import { juntarPagos, saldoDe } from './ventas'

test('el saldo es el total menos sus pagos', () => {
  expect(saldoDe({ total: 5000, pagos: [] })).toBe(5000)
  expect(saldoDe({ total: 5000, pagos: [{ monto: 2000 }, { monto: 3000 }] })).toBe(0)
})

test('un pago que cubrió dos ventas se muestra una sola vez', () => {
  const parte = (abono_id: string, fecha: string, monto: number) => ({
    abono_id,
    fecha,
    monto,
    medio: 'efectivo' as const,
  })
  expect(
    juntarPagos([
      parte('a', '2026-12-01T10:00:00Z', 1000),
      parte('b', '2026-12-05T10:00:00Z', 500),
      parte('a', '2026-12-01T10:00:00Z', 300),
    ]),
  ).toEqual([parte('b', '2026-12-05T10:00:00Z', 500), parte('a', '2026-12-01T10:00:00Z', 1300)])
})
