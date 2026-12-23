// Trazos en una cuadrícula de 24 x 24, igual que los íconos de las áreas.
const TRAZOS = {
  volver: 'M19 12H5M11 6l-6 6 6 6',
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  listo: 'M5 12.5l4.5 4.5L19 7.5',
  alerta: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  camara: 'M3 8h4l2-3h6l2 3h4v12H3zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  borrar: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5',
}

/** Dibujo que acompaña a un texto. Nunca va solo, así que no se lee en voz alta. */
export function Icono({ nombre }: { nombre: keyof typeof TRAZOS }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}
