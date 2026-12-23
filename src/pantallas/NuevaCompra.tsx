import { type FormEvent, useState } from 'react'
import { type Boleta, cantidadLeida, type ProductoLeido, unidadLeida } from '../boleta'
import {
  CampoCantidad,
  type Cantidad,
  cantidadVacia,
  leerCantidad,
} from '../componentes/CampoCantidad'
import { CampoFecha } from '../componentes/CampoFecha'
import { CampoPesos } from '../componentes/CampoPesos'
import { ElegirInsumo } from '../componentes/ElegirInsumo'
import { EscanearBoleta } from '../componentes/EscanearBoleta'
import { FormInsumo } from '../componentes/FormInsumo'
import { Icono } from '../componentes/Icono'
import { ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { conHoraActual, hoy } from '../fecha'
import {
  escribirPesos,
  leerPesos,
  medidas,
  mostrarCantidad,
  mostrarCosto,
  mostrarPesos,
  type Unidad,
} from '../formato'
import { supabase } from '../supabase'
import { type Insumo, useInsumos } from '../useInsumos'

interface Linea {
  clave: string
  insumoId: string
  cantidad: Cantidad
  pagado: string
  /** De la boleta, si no se anotó a mano. */
  leido?: ProductoLeido
}

const lineaVacia = (): Linea => ({
  clave: crypto.randomUUID(),
  insumoId: '',
  cantidad: cantidadVacia('g'),
  pagado: '',
})

const estaVacia = (l: Linea) => !l.insumoId && !l.cantidad.texto && !l.pagado

function lineaLeida(leido: ProductoLeido, insumos: Insumo[]): Linea {
  const insumo = insumos.find((i) => i.id === leido.insumo_id)
  return {
    clave: crypto.randomUUID(),
    insumoId: insumo?.id ?? '',
    cantidad: cantidadLeida(leido, insumo?.unidad ?? unidadLeida(leido)),
    pagado: leido.pagado === null ? '' : escribirPesos(leido.pagado),
    leido,
  }
}

export function NuevaCompra() {
  const { insumos, error: errorInsumos, cargar } = useInsumos()
  const avisar = useAvisar()
  // Se mantiene al reintentar, para que la compra no quede dos veces.
  const [id] = useState(() => crypto.randomUUID())
  const [fecha, setFecha] = useState(hoy)
  const [proveedor, setProveedor] = useState('')
  const [lineas, setLineas] = useState(() => [lineaVacia()])
  // La clave cambia con cada foto, para que el campo del día parta de nuevo.
  const [boleta, setBoleta] = useState<Boleta & { clave: string }>()
  const [creandoPara, setCreandoPara] = useState<Linea>()
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const total = lineas.reduce((suma, { pagado }) => suma + (leerPesos(pagado) ?? 0), 0)

  function cambiar(clave: string, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))
  }

  function elegir(clave: string, insumoId: string) {
    ponerInsumo(clave, insumoId, insumos?.find((i) => i.id === insumoId)?.unidad ?? 'g')
  }

  /** Conserva el número ya escrito, pero en la medida del insumo elegido. */
  function ponerInsumo(clave: string, insumoId: string, unidad: Unidad) {
    const linea = lineas.find((l) => l.clave === clave)
    if (!linea) return
    const sirve = medidas[unidad].some((m) => m.nombre === linea.cantidad.medida)
    // Lo leído trae su medida: 25 kilos no pasan a ser 25 unidades.
    const texto = linea.leido ? '' : linea.cantidad.texto
    cambiar(clave, {
      insumoId,
      cantidad: sirve ? linea.cantidad : { ...cantidadVacia(unidad), texto },
    })
  }

  /** Pone lo leído en el formulario. Reemplaza la boleta anterior, no lo anotado a mano. */
  function ponerBoleta(nueva: Boleta) {
    setError('')
    setLineas([
      ...lineas.filter((l) => !l.leido && !estaVacia(l)),
      ...nueva.productos.map((p) => lineaLeida(p, insumos ?? [])),
    ])
    setFecha(nueva.fecha && nueva.fecha <= hoy() ? nueva.fecha : hoy())
    if (nueva.proveedor) setProveedor(nueva.proveedor)
    setBoleta({ ...nueva, clave: crypto.randomUUID() })
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const listas = []
    for (const linea of lineas) {
      const insumo = insumos?.find((i) => i.id === linea.insumoId)
      if (!insumo) {
        return setError(
          linea.leido
            ? `Elige qué insumo es «${linea.leido.texto}», o quítalo.`
            : 'Elige qué compraste.',
        )
      }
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
    if (!error || error.code === '23505') avisar('Compra guardada. Ya se sumó al inventario.', '/compras')
    else setError('No se pudo guardar la compra. Revisa si tienes internet e intenta de nuevo.')
  }

  return (
    <>
      <title>Anotar compra | PanPaty</title>
      <Volver a="/compras">Volver a compras</Volver>
      <h1>Anotar compra</h1>
      {errorInsumos && (
        <ErrorCarga>No se pudieron cargar los insumos.</ErrorCarga>
      )}

      <EscanearBoleta leida={boleta !== undefined} alLeer={ponerBoleta} />
      {boleta ? <Leida boleta={boleta} total={total} /> : <p>O anótala a mano:</p>}

      <form onSubmit={guardar} onChange={() => setError('')}>
        {lineas.map((linea, i) => {
          const insumo = insumos?.find(({ id }) => id === linea.insumoId)
          return (
            <fieldset key={linea.clave}>
              <legend>Insumo {i + 1}</legend>
              {linea.leido && (
                <p>
                  En la boleta: <strong>{linea.leido.texto}</strong>
                </p>
              )}
              <ElegirInsumo
                etiqueta="Qué compraste"
                insumos={insumos}
                valor={linea.insumoId}
                elegir={(insumoId) => elegir(linea.clave, insumoId)}
                crear={() => setCreandoPara(linea)}
              />
              <CampoCantidad
                etiqueta="Cuánto compraste en total"
                unidad={insumo?.unidad ?? (linea.leido ? unidadLeida(linea.leido) : 'g')}
                valor={linea.cantidad}
                cambiar={(cantidad) => cambiar(linea.clave, { cantidad })}
              />
              <CampoPesos
                etiqueta="Cuánto pagaste por todo"
                valor={linea.pagado}
                cambiar={(pagado) => cambiar(linea.clave, { pagado })}
              />
              {insumo && <Resultado insumo={insumo} linea={linea} />}
              {lineas.length > 1 && (
                <button
                  type="button"
                  className="enlace peligro"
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
          <Icono nombre="mas" />
          Agregar otro insumo
        </button>

        <CampoFecha key={boleta?.clave} valor={fecha} cambiar={setFecha} />
        <label>
          Dónde compraste (opcional)
          <input value={proveedor} onChange={(e) => setProveedor(e.target.value)} />
        </label>

        <p className="total">
          Total <strong>{mostrarPesos(total)}</strong>
        </p>
        {error && <MensajeError>{error}</MensajeError>}
        <button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar compra'}</button>
      </form>

      {creandoPara && (
        <FormInsumo
          inicial={
            creandoPara.leido && {
              nombre: creandoPara.leido.nombre,
              unidad: unidadLeida(creandoPara.leido),
            }
          }
          cerrar={() => setCreandoPara(undefined)}
          alGuardar={async (insumoId, unidad) => {
            await cargar()
            ponerInsumo(creandoPara.clave, insumoId, unidad)
            setCreandoPara(undefined)
          }}
        />
      )}
    </>
  )
}

/** Pide revisar lo leído y dice qué no se pudo leer o no cuadra. */
function Leida({ boleta, total }: { boleta: Boleta; total: number }) {
  return (
    <div role="status" className="resultado leida">
      <p>
        <strong>Boleta leída. Revisa cada producto antes de guardar.</strong>
      </p>
      <p>Si algo no es para la amasandería, quítalo.</p>
      {boleta.iva_sumado && <p>Los precios venían sin IVA. Ya se lo sumamos.</p>}
      {!boleta.fecha && <p className="aviso">No se leyó la fecha. Elígela abajo.</p>}
      {boleta.total !== null && boleta.total !== total && (
        <p className="aviso">
          La boleta dice {mostrarPesos(boleta.total)} y lo anotado suma {mostrarPesos(total)}. Es
          normal si quitaste algo.
        </p>
      )}
    </div>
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
