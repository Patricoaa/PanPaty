import { expect, test } from 'vitest'
import { moverMes, nombreMes, periodoAnio, periodoDias, periodoMes } from './periodo'

const local = (anio: number, mes: number, dia: number) => new Date(anio, mes - 1, dia).toISOString()

test('moverMes cruza el fin de año', () => {
  expect(moverMes('2026-12', 1)).toBe('2027-01')
  expect(moverMes('2026-01', -1)).toBe('2025-12')
})

test('nombreMes se lee como una persona lo diría', () => {
  expect(nombreMes('2026-12')).toBe('Diciembre de 2026')
})

test('un mes y un año van de medianoche a medianoche', () => {
  expect(periodoMes('2026-12')).toEqual({ desde: local(2026, 12, 1), hasta: local(2027, 1, 1) })
  expect(periodoAnio(2026)).toEqual({ desde: local(2026, 1, 1), hasta: local(2027, 1, 1) })
})

test('un rango incluye completo su último día', () => {
  expect(periodoDias('2026-12-30', '2026-12-31')).toEqual({
    desde: local(2026, 12, 30),
    hasta: local(2027, 1, 1),
  })
  expect(periodoDias('2026-12-05', '2026-12-05')).toEqual({
    desde: local(2026, 12, 5),
    hasta: local(2026, 12, 6),
  })
})

test('un rango al revés o incompleto no es un período', () => {
  expect(periodoDias('2026-12-05', '2026-12-04')).toBeNull()
  expect(periodoDias('', '2026-12-04')).toBeNull()
})
