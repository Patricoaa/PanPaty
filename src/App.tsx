import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { areas } from './areas'
import { Entrar } from './pantallas/Entrar'
import { PantallaArea } from './pantallas/PantallaArea'
import { Pendiente } from './pantallas/Pendiente'
import { Personas } from './pantallas/Personas'
import { salir } from './supabase'
import { useRegistro } from './useRegistro'
import { useSesion } from './useSesion'

export function App() {
  const sesion = useSesion()
  const { registro, revisar } = useRegistro(sesion?.user.id)

  if (sesion === undefined) return null
  if (!sesion) return <Entrar />
  if (registro === 'revisando') return null
  if (registro !== 'aceptado') {
    return <Pendiente correo={sesion.user.email} error={registro === 'error'} revisar={revisar} />
  }

  return (
    <HashRouter>
      <div className="app">
        <header className="marca">
          PanPaty
          <div>
            <NavLink to="/personas">Personas</NavLink>
            <button onClick={salir}>Salir</button>
          </div>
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
          <Routes>
            {areas.map((area) => (
              <Route key={area.ruta} path={area.ruta} element={<PantallaArea area={area} />} />
            ))}
            <Route path="/personas" element={<Personas miCorreo={sesion.user.email} />} />
            <Route path="*" element={<Navigate to={areas[0].ruta} replace />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}
