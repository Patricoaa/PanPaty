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
  if (supabase && !sesion) return <Entrar supabase={supabase} />

  return (
    <HashRouter>
      <div className="app">
        <header className="marca">
          PanPaty
          {supabase && (
            // "local": cierra la sesión solo en este aparato.
            <button onClick={() => supabase?.auth.signOut({ scope: 'local' })}>Salir</button>
          )}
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
          {!supabase && (
            <p className="aviso">
              Falta conectar la base de datos. Puedes recorrer la app, pero nada se guardará. Los
              pasos están en el README.
            </p>
          )}
          {sesion && <AvisoSinPermiso usuarioId={sesion.user.id} />}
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
function AvisoSinPermiso({ usuarioId }: { usuarioId: string }) {
  const [sinPermiso, setSinPermiso] = useState(false)

  useEffect(() => {
    let vigente = true
    supabase!
      .from('miembros')
      .select('usuario_id')
      .eq('usuario_id', usuarioId)
      .then(({ data }) => {
        if (vigente) setSinPermiso(data?.length === 0)
      })
    return () => {
      vigente = false
    }
  }, [usuarioId])

  return (
    sinPermiso && (
      <p className="aviso">
        Tu cuenta existe, pero aún no tiene permiso para ver los datos. Pide a quien administra
        PanPaty que te agregue.
      </p>
    )
  )
}
