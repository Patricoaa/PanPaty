import { type FormEvent, useState } from 'react'
import {
  CampoCantidad,
  type Cantidad,
  cantidadVacia,
  leerCantidad,
} from '../componentes/CampoCantidad'
import { CampoFecha } from '../componentes/CampoFecha'
import { CampoPesos } from '../componentes/CampoPesos'
import { ElegirInsumo } from '../componentes/ElegirInsumo'
import { FormInsumo } from '../componentes/FormInsumo'
import { Icono } from '../componentes/Icono'
import { ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { conHoraActual, hoy } from '../fecha'
import { leerPesos, mostrarCantidad, mostrarCosto, mostrarPesos, type Unidad } from '../formato'
import { supabase } from '../supabase'
import { type Insumo, useInsumos } from '../useInsumos'

interface Linea {
  clave: string
  insumoId: string
  cantidad: Cantidad
  pagado: string
}

const lineaVacia = (): Linea => ({
  clave: crypto.randomUUID(),
  insumoId: '',
  cantidad: cantidadVacia('g'),
  pagado: '',
})

export function NuevaCompra() {
  const { insumos, error: errorInsumos, cargar } = useInsumos()
  const avisar = useAvisar()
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
      if (!insumo) return setError('Elige qué compraste.')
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

      <form onSubmit={guardar} onChange={() => setError('')}>
        {lineas.map((linea, i) => {
          const insumo = insumos?.find(({ id }) => id === linea.insumoId)
          return (
            <fieldset key={linea.clave}>
              <legend>Insumo {i + 1}</legend>
              <ElegirInsumo
                etiqueta="Qué compraste"
                insumos={insumos}
                valor={linea.insumoId}
                elegir={(insumoId) => elegir(linea.clave, insumoId)}
                crear={() => setCreandoPara(linea.clave)}
              />
              <CampoCantidad
                etiqueta="Cuánto compraste en total"
                unidad={insumo?.unidad ?? 'g'}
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

        <CampoFecha valor={fecha} cambiar={setFecha} />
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
