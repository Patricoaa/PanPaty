import type { ReactNode } from 'react'

export interface Area {
  ruta: string
  nombre: string
  /** Silueta rellena en 32 x 32. Lo marcado "hueco" toma el color del fondo. */
  dibujo: ReactNode
}

// El orden de esta lista es el orden del menú.
export const areas: Area[] = [
  {
    ruta: '/inicio',
    nombre: 'Inicio',
    // Casa
    dibujo: (
      <>
        <path d="M16 2L1 15.5h4V30h22V15.5h4z" />
        <path className="hueco" d="M12.5 30v-9h7v9z" />
      </>
    ),
  },
  {
    ruta: '/inventario',
    nombre: 'Inventario',
    // Saco de harina
    dibujo: (
      <>
        <path d="M9 2l3 2 4-2 4 2 3-2-2 7c5 2 8 7 8 13 0 5-2 8-6 8H9c-4 0-6-3-6-8C3 16 6 11 11 9z" />
        <path className="hueco linea" d="M11 9.500h10" />
        <path className="hueco" d="M16 13c3 2 4 4 4 6s-1.5 4-4 6c-2.5-2-4-4-4-6s1-4 4-6z" />
      </>
    ),
  },
  {
    ruta: '/recetas',
    nombre: 'Recetas',
    // Cuaderno
    dibujo: (
      <>
        <path d="M7 2h20v28H7zM3 6h6v3H3zM3 14.500h6v3H3zM3 23h6v3H3z" />
        <path className="hueco linea" d="M13 10h9M13 16h9M13 22h5" />
      </>
    ),
  },
  {
    ruta: '/horneados',
    nombre: 'Horneados',
    // Horno de barro
    dibujo: (
      <>
        <path d="M20 1h6v9h-6z" />
        <path d="M16 5C8 5 2 11 2 20v5h28v-5C30 11 24 5 16 5zM1 26h30v4H1z" />
        <path className="hueco" d="M10 25v-4a6 6.5 0 0 1 12 0v4z" />
        <path d="M13 25c0-3 3-3 2.5-6 3 1.5 4 4 3.5 6z" />
      </>
    ),
  },
  {
    ruta: '/ventas',
    nombre: 'Ventas',
    // Moneda
    dibujo: (
      <>
        <circle cx="16" cy="16" r="14" />
        <path
          className="hueco linea"
          d="M20.5 12c-.5-2-2.3-2.8-4.5-2.8-2.6 0-4.5 1.2-4.5 3.3 0 4.7 9.2 2.2 9.2 7 0 2.2-2 3.4-4.7 3.4-2.5 0-4.4-1-4.9-3.200M16 6.500v19"
        />
      </>
    ),
  },
  {
    ruta: '/compras',
    nombre: 'Compras',
    // Canasto
    dibujo: (
      <>
        <path className="linea" d="M8 14C8 7 11 3.5 16 3.500S24 7 24 14" />
        <path d="M1 12h30v5h-1.500L26 30H6L2.5 17H1z" />
        <path className="hueco linea" d="M11 20l1 6M16 20v6M21 20l-1 6" />
      </>
    ),
  },
]

export const Dibujo = ({ area }: { area: string }) => (
  <svg className="dibujo" viewBox="0 0 32 32" aria-hidden="true">
    {areas.find(({ ruta }) => ruta === area)?.dibujo}
  </svg>
)
