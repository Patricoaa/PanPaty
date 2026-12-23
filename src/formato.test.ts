import { expect, test } from 'vitest'
import { escribirCantidad, leerCantidad } from './componentes/CampoCantidad'
import { leerNumero, leerPesos, mostrarCantidad, mostrarCosto, mostrarPesos, mostrarDia, mostrarFecha, escribirPesos } from './formato'

test.each([
  ['25', 25],
  ['1,5', 1.5],
  ['1.5', 1.5],
  ['0.500', 0.5],
  ['1.250', 1250],
  ['1.250,5', 1250.5],
  ['', null],
  ['-3', null],
  ['1,2,3', null],
  ['2 kg', null],
])('lee la cantidad "%s"', (texto, valor) => {
  expect(leerNumero(texto)).toBe(valor)
})

test.each([
  ['18000', 18000],
  ['18.000', 18000],
  ['$ 1.250.000', 1250000],
  ['1.5', null],
  ['gratis', null],
])('lee los pesos "%s"', (texto, valor) => {
  expect(leerPesos(texto)).toBe(valor)
})

test('muestra cantidades y costos como se dicen', () => {
  expect(mostrarCantidad(25000, 'g')).toBe('25 kg')
  expect(mostrarCantidad(-1500, 'ml')).toBe('-1,5 L')
  expect(mostrarCantidad(300, 'g')).toBe('300 g')
  expect(mostrarCantidad(1, 'un')).toBe('1 unidad')
  expect(mostrarCosto(0.72, 'g')).toBe('$720 por kg')
  expect(mostrarCosto(12.5, 'un')).toBe('$12,5 por unidad')
  expect(mostrarCosto(0, 'g')).toBe('Sin costo')
  expect(mostrarPesos(1250000)).toBe('$1.250.000')
})

test.each([
  [5000, 'g', '5', 'kg'],
  [1250.5, 'g', '1,2505', 'kg'],
  [750, 'g', '750', 'g'],
  [0.5, 'g', '0,0005', 'kg'],
  [2, 'un', '2', 'unidades'],
] as const)('editar %s %s no cambia la cantidad', (cantidad, unidad, texto, medida) => {
  const escrita = escribirCantidad(cantidad, unidad)
  expect(escrita).toEqual({ texto, medida })
  expect(leerCantidad(escrita, unidad)).toBe(cantidad)
})

test('dice hoy y ayer, y el año solo si no es el actual', () => {
  const ahora = new Date()
  const haceUnDia = new Date()
  haceUnDia.setDate(ahora.getDate() - 1)
  expect(mostrarDia(ahora.toISOString())).toBe('Hoy')
  expect(mostrarDia(haceUnDia.toISOString())).toBe('Ayer')
  expect(mostrarDia('2020-03-05T15:00:00Z')).toBe('5 de marzo de 2020')
  expect(mostrarFecha(ahora.toISOString())).not.toContain(String(ahora.getFullYear()))
})

test.each([0, 900, 1500, 18000, 1250000])('escribir $%s en un campo no cambia el monto', (monto) => {
  expect(leerPesos(escribirPesos(monto))).toBe(monto)
})
