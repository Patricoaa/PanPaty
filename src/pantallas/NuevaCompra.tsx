import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  CampoCantidad,
  type Cantidad,
  cantidadVacia,
  leerCantidad,
} from '../componentes/CampoCantidad'
import { FormInsumo } from '../componentes/FormInsumo'
import { leerPesos, mostrarCantidad, mostrarCosto, mostrarPesos, type Unidad } from '../formato'
import { supabase } from '../supabase'
import { type Insumo, useInsumos } from '../useInsumos'

interface Linea {
  clave: string
  insumoId: string
  cantidad: Cantidad
  pagado: string
}

const NUEVO = 'nuevo'

const lineaVacia = (): Linea => ({
  clave: crypto.randomUUID(),
  insumoId: '',
  cantidad: cantidadVacia('g'),
  pagado: '',
})

/** Fecha de hoy en este aparato, como "2026-12-23". */
const hoy = () => new Date().toLocaleDateString('sv-SE')

/** La hora actual en el día elegido, para ordenar bien las compras de un mismo día. */
function conHoraActual(dia: string) {
  const [anio, mes, numero] = dia.split('-').map(Number)
  const fecha = new Date()
  fecha.setFullYear(anio, mes - 1, numero)
  return fecha.toISOString()
}

export function NuevaCompra() {
  const { insumos, error: errorInsumos, cargar } = useInsumos()
  const navegar = useNavigate()
  // Se mantiene al reintentar, para que la compra no quede dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [fecha, setFecha] = useState(hoy)
  const [proveedor, setProveedor] = useState('')
  const [lineas, setLineas] = useState(() => [lineaVacia()])
  const [creandoPara, setCreandoPara] = useState<string>()
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const total = lineas.reduce((suma, { pagado }) => suma + (leerPesos(pagado) ?? 0), 0)

  function cambiar(clave: string, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))
  }

  function elegir(clave: string, insumoId: string) {
    if (insumoId === NUEVO) return setCreandoPara(clave)
    ponerInsumo(clave, insumoId, insumos?.find((i) => i.id === insumoId)?.unidad ?? 'g')
  }

  /** Conserva el número ya escrito, pero en la medida del insumo elegido. */
  function ponerInsumo(clave: string, insumoId: string, unidad: Unidad) {
    const texto = lineas.find((l) => l.clave === clave)?.cantidad.texto ?? ''
    cambiar(clave, { insumoId, cantidad: { ...cantidadVacia(unidad), texto } })
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const listas = []
    for (const linea of lineas) {
      const insumo = insumos?.find((i) => i.id === linea.insumoId)
      if (!insumo) return setError('Elige el insumo en cada línea.')
      const cantidad = leerCantidad(linea.cantidad, insumo.unidad)
      if (!cantidad) return setError(`Escribe cuánto compraste de ${insumo.nombre}.`)
      const costo_total = leerPesos(linea.pagado)
      if (costo_total === null) {
        return setError(`Escribe cuánto pagaste por ${insumo.nombre}, en pesos y sin decimales.`)
      }
      listas.push({ insumo_id: insumo.id, cantidad, costo_total })
    }
    if (!fecha || fecha > hoy()) return setError('Elige una fecha que no sea futura.')

    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('registrar_compra', {
      p_id: id,
      p_fecha: conHoraActual(fecha),
      p_proveedor: proveedor,
      p_lineas: listas,
    })
    setGuardando(false)
    // 23505: un intento anterior sí se guardó, aunque no llegó la respuesta.
    if (!error || error.code === '23505') navegar('/compras', { replace: true })
    else setError('No se pudo guardar la compra. Revisa tu conexión e intenta de nuevo.')
  }

  return (
    <>
      <title>Anotar compra | PanPaty</title>
      <Link to="/compras" className="volver">
        Volver a compras
      </Link>
      <h1>Anotar compra</h1>
      {errorInsumos && (
        <p role="alert">No se pudieron cargar los insumos. Revisa tu conexión y recarga.</p>
      )}

      <form onSubmit={guardar}>
        {lineas.map((linea, i) => {
          const insumo = insumos?.find(({ id }) => id === linea.insumoId)
          return (
            <fieldset key={linea.clave}>
              <legend>Insumo {i + 1}</legend>
              <label>
                Qué compraste
                <select
                  value={linea.insumoId}
                  onChange={(e) => elegir(linea.clave, e.target.value)}
                >
                  <option value="" disabled>
                    Elige un insumo
                  </option>
                  {insumos?.map(({ id, nombre }) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                  <option value={NUEVO}>+ Nuevo insumo</option>
                </select>
              </label>
              <CampoCantidad
                etiqueta="Cantidad en total"
                unidad={insumo?.unidad ?? 'g'}
                valor={linea.cantidad}
                cambiar={(cantidad) => cambiar(linea.clave, { cantidad })}
              />
              <label>
                Cuánto pagaste por todo ($)
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  value={linea.pagado}
                  onChange={(e) => cambiar(linea.clave, { pagado: e.target.value })}
                />
              </label>
              {insumo && <Resultado insumo={insumo} linea={linea} />}
              {lineas.length > 1 && (
                <button
                  type="button"
                  className="enlace"
                  onClick={() => setLineas(lineas.filter((l) => l !== linea))}
                >
                  Quitar insumo {i + 1}
                </button>
              )}
            </fieldset>
          )
        })}
        <button
          type="button"
          className="secundario"
          onClick={() => setLineas([...lineas, lineaVacia()])}
        >
          Agregar otro insumo
        </button>

        <label>
          Fecha
          <input type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label>
          Proveedor (opcional)
          <input value={proveedor} onChange={(e) => setProveedor(e.target.value)} />
        </label>

        <p className="total">
          Total <strong>{mostrarPesos(total)}</strong>
        </p>
        {error && <p role="alert">{error}</p>}
        <button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar compra'}</button>
      </form>

      {creandoPara && (
        <FormInsumo
          cerrar={() => setCreandoPara(undefined)}
          alGuardar={async (insumoId, unidad) => {
            await cargar()
            ponerInsumo(creandoPara, insumoId, unidad)
            setCreandoPara(undefined)
          }}
        />
      )}
    </>
  )
}

/** Muestra cómo se entendió lo escrito, para notar un punto o un cero de más. */
function Resultado({ insumo, linea }: { insumo: Insumo; linea: Linea }) {
  const cantidad = leerCantidad(linea.cantidad, insumo.unidad)
  const pagado = leerPesos(linea.pagado)
  if (!cantidad || !pagado) return null
  return (
    <p className="resultado">
      Entran {mostrarCantidad(cantidad, insumo.unidad)} a{' '}
      {mostrarCosto(pagado / cantidad, insumo.unidad)}
    </p>
  )
}
