import { useEffect, useState } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { areas } from './areas'
import { Entrar } from './pantallas/Entrar'
import { PantallaArea } from './pantallas/PantallaArea'
import { supabase } from './supabase'
import { useSesion } from './useSesion'

export function App() {
  const sesion = useSesion()

  if (sesion === undefined) return null
  if (!sesion) return <Entrar />

  return (
    <HashRouter>
      <div className="app">
        <header className="marca">
          PanPaty
          {/* "local": cierra la sesión solo en este aparato. */}
          <button onClick={() => supabase.auth.signOut({ scope: 'local' })}>Salir</button>
        </header>

        <nav className="menu" aria-label="Menú principal">
          {areas.map((area) => (
            <NavLink key={area.ruta} to={area.ruta}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {area.icono}
              </svg>
              {area.nombre}
            </NavLink>
          ))}
        </nav>

        <main>
          <AvisoSinPermiso correo={sesion.user.email} />
          <Routes>
            {areas.map((area) => (
              <Route key={area.ruta} path={area.ruta} element={<PantallaArea area={area} />} />
            ))}
            <Route path="*" element={<Navigate to={areas[0].ruta} replace />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}

/** Sin este aviso, quien no es miembro vería la app vacía sin saber por qué. */
function AvisoSinPermiso({ correo }: { correo?: string }) {
  const [sinPermiso, setSinPermiso] = useState(false)

  useEffect(() => {
    let vigente = true
    // La lista de miembros solo la ven los miembros: si llega vacía, no lo es.
    supabase
      .from('miembros')
      .select('correo')
      .limit(1)
      .then(({ data }) => {
        if (vigente) setSinPermiso(data?.length === 0)
      })
    return () => {
      vigente = false
    }
  }, [correo])

  return (
    sinPermiso && (
      <p className="aviso">
        El correo {correo} no tiene permiso para ver los datos. Pide a quien administra PanPaty que
        lo agregue, o sal y entra con otro.
      </p>
    )
  )
}
