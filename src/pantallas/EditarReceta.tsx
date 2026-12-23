import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  CampoCantidad,
  type Cantidad,
  cantidadVacia,
  escribirCantidad,
  leerCantidad,
} from '../componentes/CampoCantidad'
import { CostoReceta } from '../componentes/CostoReceta'
import { ElegirInsumo } from '../componentes/ElegirInsumo'
import { FormInsumo } from '../componentes/FormInsumo'
import { Ventana } from '../componentes/Ventana'
import { escribirNumero, leerNumero, leerPesos, type Unidad } from '../formato'
import { supabase } from '../supabase'
import { type Insumo, useInsumos } from '../useInsumos'
import { type Ingrediente, type Receta, useRecetas } from '../useRecetas'

interface Linea {
  clave: string
  insumoId: string
  cantidad: Cantidad
}

const lineaVacia = (): Linea => ({
  clave: crypto.randomUUID(),
  insumoId: '',
  cantidad: cantidadVacia('g'),
})

/** Crea una receta en "/recetas/nueva" o cambia una que ya existe. */
export function EditarReceta() {
  const { id } = useParams()
  const { recetas, error } = useRecetas()
  const { insumos, error: errorInsumos, cargar } = useInsumos()
  const esNueva = id === 'nueva'
  const receta = recetas?.find((r) => r.id === id)
  const titulo = esNueva ? 'Nueva receta' : (receta?.productos.nombre ?? 'Receta')

  return (
    <>
      <title>{`${titulo} | PanPaty`}</title>
      <Link to="/recetas" className="volver">
        Volver a recetas
      </Link>
      <h1>{titulo}</h1>
      {(error || errorInsumos) && (
        <p role="alert">No se pudo cargar la receta. Revisa tu conexión y recarga.</p>
      )}
      {recetas && !receta && !esNueva && <p role="alert">Esta receta ya no existe.</p>}
      {insumos && (esNueva || receta) && (
        <Formulario receta={receta} insumos={insumos} recargarInsumos={cargar} />
      )}
    </>
  )
}

interface Props {
  receta?: Receta
  insumos: Insumo[]
  recargarInsumos: () => Promise<void>
}

function Formulario({ receta, insumos, recargarInsumos }: Props) {
  const navegar = useNavigate()
  // Se mantiene al reintentar, para que la receta no quede dos veces.
  const [id] = useState(() => receta?.id ?? crypto.randomUUID())
  const [nombre, setNombre] = useState(receta?.productos.nombre ?? '')
  const [rendimiento, setRendimiento] = useState(receta ? escribirNumero(receta.rendimiento) : '')
  const [precio, setPrecio] = useState(() => String(receta?.productos.precio_venta || ''))
  const [notas, setNotas] = useState(receta?.notas ?? '')
  const [lineas, setLineas] = useState<Linea[]>(
    () =>
      receta?.receta_ingredientes.map(({ insumo_id, cantidad }) => ({
        clave: insumo_id,
        insumoId: insumo_id,
        cantidad: escribirCantidad(cantidad, unidadDe(insumo_id)),
      })) ?? [lineaVacia()],
  )
  const [creandoPara, setCreandoPara] = useState<string>()
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  function unidadDe(insumoId: string): Unidad {
    return insumos.find((i) => i.id === insumoId)?.unidad ?? 'g'
  }

  // Lo que ya se entiende de lo escrito, para mostrar el costo al momento.
  const ingredientes = lineas.flatMap(({ insumoId, cantidad }): Ingrediente[] => {
    const valor = insumoId && leerCantidad(cantidad, unidadDe(insumoId))
    return valor ? [{ insumo_id: insumoId, cantidad: valor }] : []
  })
  const unidades = leerNumero(rendimiento)
  const precioVenta = precio.trim() ? leerPesos(precio) : 0

  function cambiar(clave: string, cambios: Partial<Linea>) {
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)))
  }

  /** Conserva el número ya escrito, pero en la medida del insumo elegido. */
  function ponerInsumo({ clave, cantidad }: Linea, insumoId: string, unidad: Unidad) {
    cambiar(clave, { insumoId, cantidad: { ...cantidadVacia(unidad), texto: cantidad.texto } })
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!nombre.trim()) return setError('Escribe el nombre de lo que haces con esta receta.')
    if (!unidades) return setError('Escribe cuántas unidades salen, por ejemplo 60.')
    if (precioVenta === null) return setError('Escribe el precio en pesos y sin decimales.')
    const usados = new Set<string>()
    for (const { insumoId, cantidad } of lineas) {
      const insumo = insumos.find((i) => i.id === insumoId)
      if (!insumo) return setError('Elige el insumo en cada línea.')
      if (!leerCantidad(cantidad, insumo.unidad)) {
        return setError(`Escribe cuánto lleva de ${insumo.nombre}.`)
      }
      if (usados.has(insumoId)) return setError(`${insumo.nombre} está dos veces. Deja una sola.`)
      usados.add(insumoId)
    }

    setError('')
    setGuardando(true)
    const { error } = await supabase.rpc('guardar_receta', {
      p_id: id,
      p_nombre: nombre,
      p_precio_venta: precioVenta,
      p_rendimiento: unidades,
      p_notas: notas,
      p_ingredientes: ingredientes,
    })
    setGuardando(false)
    if (!error) return navegar('/recetas', { replace: true })
    setError(
      error.code === '23505'
        ? 'Ya hay una receta con ese nombre.'
        : 'No se pudo guardar la receta. Revisa tu conexión e intenta de nuevo.',
    )
  }

  async function borrar() {
    setBorrando(false)
    const { error } = await supabase.rpc('borrar_receta', { p_id: id })
    if (!error) return navegar('/recetas', { replace: true })
    setError(
      error.code === '23503'
        ? 'No se puede borrar porque ya tiene horneados anotados.'
        : 'No se pudo borrar. Revisa tu conexión e intenta de nuevo.',
    )
  }

  return (
    <>
      <form onSubmit={guardar}>
        <label>
          Qué haces con esta receta
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label>
          Cuántas unidades salen de una tanda
          <input
            inputMode="decimal"
            autoComplete="off"
            value={rendimiento}
            onChange={(e) => setRendimiento(e.target.value)}
          />
        </label>

        {lineas.map((linea, i) => (
          <fieldset key={linea.clave}>
            <legend>Insumo {i + 1}</legend>
            <ElegirInsumo
              etiqueta="Qué lleva"
              insumos={insumos}
              valor={linea.insumoId}
              elegir={(insumoId) => ponerInsumo(linea, insumoId, unidadDe(insumoId))}
              crear={() => setCreandoPara(linea.clave)}
            />
            <CampoCantidad
              etiqueta="Cantidad para una tanda"
              unidad={unidadDe(linea.insumoId)}
              valor={linea.cantidad}
              cambiar={(cantidad) => cambiar(linea.clave, { cantidad })}
            />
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
        ))}
        <button
          type="button"
          className="secundario"
          onClick={() => setLineas([...lineas, lineaVacia()])}
        >
          Agregar otro insumo
        </button>

        <label>
          Precio de venta por unidad, en $ (opcional)
          <input
            inputMode="numeric"
            autoComplete="off"
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
          />
        </label>
        <label>
          Notas (opcional)
          <textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} />
        </label>

        {ingredientes.length > 0 && (
          <CostoReceta
            ingredientes={ingredientes}
            insumos={insumos}
            unidades={unidades ?? 0}
            precio={precioVenta ?? 0}
          />
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar receta'}</button>
        {receta && (
          <button type="button" className="enlace" onClick={() => setBorrando(true)}>
            Borrar receta
          </button>
        )}
      </form>

      {creandoPara && (
        <FormInsumo
          cerrar={() => setCreandoPara(undefined)}
          alGuardar={async (insumoId, unidad) => {
            await recargarInsumos()
            const linea = lineas.find((l) => l.clave === creandoPara)
            if (linea) ponerInsumo(linea, insumoId, unidad)
            setCreandoPara(undefined)
          }}
        />
      )}

      {borrando && (
        <Ventana titulo="¿Borrar esta receta?" cerrar={() => setBorrando(false)}>
          <p>No se puede deshacer.</p>
          <div className="acciones">
            <button onClick={borrar}>Borrar receta</button>
            <button className="secundario" onClick={() => setBorrando(false)}>
              Cancelar
            </button>
          </div>
        </Ventana>
      )}
    </>
  )
}
