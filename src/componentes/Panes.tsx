// Los pinchazos del tenedor, en el orden en que se hacen.
const PINCHAZOS = [
  [-26, -10], [-13, -15], [0, -17], [13, -15], [26, -10],
  [-20, 3], [-7, -1], [7, -1], [20, 3],
]

/** Pan amasado: redondo, plano y pinchado con tenedor. */
function Pan({ x, y, giro }: { x: number; y: number; giro: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <path
        d="M-58-4c0-26 26-42 58-42s58 16 58 42v10c0 24-26 36-58 36s-58-12-58-36z"
        fill="#b9591a"
        stroke="#0e1f45"
        strokeWidth="6"
      />
      <ellipse cy="-6" rx="54" ry="36" fill="#ee9b3a" />
      <ellipse cy="-9" rx="44" ry="27" fill="#ffd27d" />
      {PINCHAZOS.map(([cx, cy]) => (
        <ellipse key={`${cx} ${cy}`} cx={cx} cy={cy} rx="3.6" ry="3" fill="#7c3a0c" />
      ))}
    </g>
  )
}

export const Panes = () => (
  <svg className="panes" viewBox="0 0 250 180" aria-hidden="true">
    <Pan x={66} y={130} giro={-3} />
    <Pan x={184} y={130} giro={4} />
    <Pan x={124} y={56} giro={-6} />
  </svg>
)
