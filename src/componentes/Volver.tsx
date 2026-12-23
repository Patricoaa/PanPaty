import { Link } from 'react-router'
import { Icono } from './Icono'

export function Volver({ a, children }: { a: string; children: string }) {
  return (
    <Link to={a} className="volver">
      <Icono nombre="volver" />
      {children}
    </Link>
  )
}
