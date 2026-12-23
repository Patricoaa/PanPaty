import { expect, test } from 'vitest'
import type { Insumo } from './useInsumos'
import { calcularCosto } from './useRecetas'

const insumo = (id: string, costo_unitario: number): Insumo => ({
  id,
  nombre: id,
  unidad: 'g',
  stock_minimo: 0,
  costo_unitario,
  stock: 0,
})

test('suma el costo de los insumos y avisa cuáles no tienen', () => {
  const insumos = [insumo('Harina', 1.2), insumo('Manteca', 3), insumo('Sal', 0)]
  expect(
    calcularCosto(
      [
        { insumo_id: 'Harina', cantidad: 5000 },
        { insumo_id: 'Manteca', cantidad: 750 },
        { insumo_id: 'Sal', cantidad: 100 },
      ],
      insumos,
    ),
  ).toEqual({ total: 8250, sinCosto: ['Sal'] })
})
