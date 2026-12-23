import { useEffect, useState } from 'react'
import type { Provisoria } from '../areas'
import { supabase } from '../supabase'

/** Pantalla provisoria. Cada área la reemplazará por la suya al construirse. */
export function PantallaArea({ nombre, area }: { nombre: string; area: Provisoria }) {
  return (
    <>
      <title>{`${nombre} | PanPaty`}</title>
      <h1>{nombre}</h1>
      <p className="descripcion">{area.descripcion}</p>

      <section className="pendiente">
        <h2>En construcción</h2>
        <p>Todavía no se puede anotar nada aquí. Cuando esté lista podrás:</p>
        <ul>
          {area.pendientes.map((texto) => (
            <li key={texto}>{texto}</li>
          ))}
        </ul>
      </section>

      <Contador key={area.tabla} area={area} />
    </>
  )
}

/** Muestra cuántos registros hay, y de paso si la base de datos responde. */
function Contador({ area }: { area: Provisoria }) {
  const [texto, setTexto] = useState('')

  useEffect(() => {
    let vigente = true
    async function contar() {
      const { count, error } = await supabase
        .from(area.tabla)
        .select('*', { count: 'exact', head: true })
      if (!vigente) return
      const [singular, plural] = area.registro
      setTexto(
        error || count === null
          ? 'No se pudo leer la base de datos. Revisa tu conexión a internet y recarga la página.'
          : `${count} ${count === 1 ? singular : plural}`,
      )
    }
    contar()
    return () => {
      vigente = false
    }
  }, [area])

  return (
    <p className="contador" role="status">
      {texto}
    </p>
  )
}
