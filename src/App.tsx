import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { areas } from './areas'
import { Compras } from './pantallas/Compras'
import { DetalleInsumo } from './pantallas/DetalleInsumo'
import { Entrar } from './pantallas/Entrar'
import { EditarReceta } from './pantallas/EditarReceta'
import { Horneados } from './pantallas/Horneados'
import { Inventario } from './pantallas/Inventario'
import { NuevaCompra } from './pantallas/NuevaCompra'
import { NuevoHorneado } from './pantallas/NuevoHorneado'
import { PantallaArea } from './pantallas/PantallaArea'
import { Pendiente } from './pantallas/Pendiente'
import { Personas } from './pantallas/Personas'
import { Recetas } from './pantallas/Recetas'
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
            <Route path="/inventario" element={<Inventario />} />
            <Route path="/inventario/:id" element={<DetalleInsumo />} />
            <Route path="/recetas" element={<Recetas />} />
            <Route path="/recetas/:id" element={<EditarReceta />} />
            <Route path="/horneados" element={<Horneados />} />
            <Route path="/horneados/nuevo" element={<NuevoHorneado />} />
            <Route path="/compras" element={<Compras />} />
            <Route path="/compras/nueva" element={<NuevaCompra />} />
            {areas.map(
              ({ ruta, nombre, provisoria }) =>
                provisoria && (
                  <Route
                    key={ruta}
                    path={ruta}
                    element={<PantallaArea nombre={nombre} area={provisoria} />}
                  />
                ),
            )}
            <Route path="/personas" element={<Personas miCorreo={sesion.user.email} />} />
            <Route path="*" element={<Navigate to={areas[0].ruta} replace />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}
