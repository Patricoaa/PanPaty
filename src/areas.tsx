import type { ReactNode } from 'react'

export interface Area {
  ruta: string
  nombre: string
  descripcion: string
  /** Lo que se podrá hacer aquí cuando se construya el área. */
  pendientes: string[]
  /** Nombre de lo que se cuenta, en singular y plural. */
  registro: [string, string]
  /** Tabla principal del área en la base de datos. */
  tabla: string
  icono: ReactNode
}

// El orden de esta lista es el orden del menú.
export const areas: Area[] = [
  {
    ruta: '/inventario',
    nombre: 'Inventario',
    descripcion: 'Lo que tienes en insumos y en pan listo para vender.',
    pendientes: [
      'Ver cuánto queda de cada insumo y producto',
      'Anotar entradas, salidas y mermas',
      'Ver qué insumos conviene comprar',
    ],
    registro: ['insumo guardado', 'insumos guardados'],
    tabla: 'insumos',
    icono: <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
  },
  {
    ruta: '/recetas',
    nombre: 'Recetas',
    descripcion: 'Los ingredientes de cada producto y cuánto rinde.',
    pendientes: [
      'Crear recetas con sus ingredientes',
      'Indicar cuántas unidades salen',
      'Ver cuánto cuesta hacer cada unidad',
    ],
    registro: ['receta guardada', 'recetas guardadas'],
    tabla: 'recetas',
    icono: <path d="M6 4h12v16H6zM9 9h6M9 13h6M9 17h3" />,
  },
  {
    ruta: '/horneados',
    nombre: 'Horneados',
    descripcion: 'Cada tanda que sale del horno.',
    pendientes: [
      'Anotar una tanda a partir de una receta',
      'Descontar los insumos usados',
      'Sumar el pan listo al inventario',
    ],
    registro: ['horneado guardado', 'horneados guardados'],
    tabla: 'horneados',
    icono: <path d="M4 5h16v14H4zM4 9h16M7 7h.01M10 7h.01M8 16v-1a4 3 0 0 1 8 0v1z" />,
  },
  {
    ruta: '/ventas',
    nombre: 'Ventas',
    descripcion: 'Lo que vendes y lo que te deben.',
    pendientes: [
      'Anotar una venta, pagada o fiada',
      'Registrar abonos',
      'Ver quién debe y cuánto',
    ],
    registro: ['venta guardada', 'ventas guardadas'],
    tabla: 'ventas',
    icono: <path d="M3 7h18v10H3zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6 12h.01M18 12h.01" />,
  },
  {
    ruta: '/compras',
    nombre: 'Compras',
    descripcion: 'Lo que compras para hornear y a qué precio.',
    pendientes: [
      'Anotar una compra de insumos',
      'Sumar lo comprado al inventario',
      'Actualizar el costo de cada insumo',
    ],
    registro: ['compra guardada', 'compras guardadas'],
    tabla: 'compras',
    icono: <path d="M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3" />,
  },
]
