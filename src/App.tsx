import { useEffect } from 'react'
import {
  HashRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router'
import { areas, Dibujo } from './areas'
import { Icono } from './componentes/Icono'
import { Aviso, Cargando } from './componentes/Mensajes'
import { Compras } from './pantallas/Compras'
import { DetalleCliente } from './pantallas/DetalleCliente'
import { DetalleInsumo } from './pantallas/DetalleInsumo'
import { Entrar } from './pantallas/Entrar'
import { EditarReceta } from './pantallas/EditarReceta'
import { Ganancias } from './pantallas/Ganancias'
import { Horneados } from './pantallas/Horneados'
import { Inicio } from './pantallas/Inicio'
import { Inventario } from './pantallas/Inventario'
import { NuevaCompra } from './pantallas/NuevaCompra'
import { NuevoHorneado } from './pantallas/NuevoHorneado'
import { NuevaVenta } from './pantallas/NuevaVenta'
import { Pendiente } from './pantallas/Pendiente'
import { Personas } from './pantallas/Personas'
import { Recetas } from './pantallas/Recetas'
import { Ventas } from './pantallas/Ventas'
import { useRegistro } from './useRegistro'
import { useSesion } from './useSesion'

export function App() {
  const sesion = useSesion()
  const { registro, revisar } = useRegistro(sesion?.user.id)

  if (sesion === undefined) return <Cargando />
  if (!sesion) return <Entrar />
  if (registro === 'revisando') return <Cargando />
  if (registro !== 'aceptado') {
    return <Pendiente correo={sesion.user.email} error={registro === 'error'} revisar={revisar} />
  }

  return (
    <HashRouter>
      <Marco miCorreo={sesion.user.email} />
    </HashRouter>
  )
}

// Pantallas para llenar. En el celular se esconde el menú: da más espacio y
// evita salir sin querer y perder lo escrito.
const FORMULARIOS = /\/nuev[ao]$|^\/recetas\/./

function Marco({ miCorreo }: { miCorreo?: string }) {
  const { key, pathname } = useLocation()
  const tipo = useNavigationType()
  const esFormulario = FORMULARIOS.test(pathname)

  // Cada pantalla y cada aviso se ven desde arriba. Al volver atrás decide el navegador.
  useEffect(() => {
    if (tipo !== 'POP') window.scrollTo(0, 0)
  }, [key, tipo])

  return (
    <div className={esFormulario ? 'app formulario' : 'app'}>
      <header className="marca">
        PanPaty
        <NavLink to="/inicio">
          <Icono nombre="inicio" />
          Inicio
        </NavLink>
      </header>

      <nav className="menu" aria-label="Menú principal">
        {areas.map((area) => (
          <NavLink key={area.ruta} to={area.ruta}>
            <Dibujo area={area.ruta} />
            {area.nombre}
          </NavLink>
        ))}
      </nav>

      <main>
        <Aviso />
        <Routes>
          <Route path="/inicio" element={<Inicio />} />
          <Route path="/inventario" element={<Inventario />} />
          <Route path="/inventario/:id" element={<DetalleInsumo />} />
          <Route path="/recetas" element={<Recetas />} />
          <Route path="/recetas/:id" element={<EditarReceta />} />
          <Route path="/horneados" element={<Horneados />} />
          <Route path="/horneados/nuevo" element={<NuevoHorneado />} />
          <Route path="/ventas" element={<Ventas />} />
          <Route path="/ventas/nueva" element={<NuevaVenta />} />
          <Route path="/ventas/clientes/:id" element={<DetalleCliente />} />
          <Route path="/compras" element={<Compras />} />
          <Route path="/compras/nueva" element={<NuevaCompra />} />
          <Route path="/ganancias" element={<Ganancias />} />
          <Route path="/personas" element={<Personas miCorreo={miCorreo} />} />
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes>
      </main>
    </div>
  )
}
