import { type FormEvent, useState } from 'react'
import { useParams } from 'react-router'
import {
  CampoCantidad,
  type Cantidad,
  cantidadVacia,
  escribirCantidad,
  leerCantidad,
} from '../componentes/CampoCantidad'
import { CampoNumero } from '../componentes/CampoNumero'
import { CampoPesos } from '../componentes/CampoPesos'
import { Confirmar } from '../componentes/Confirmar'
import { CostoReceta } from '../componentes/CostoReceta'
import { ElegirInsumo } from '../componentes/ElegirInsumo'
import { FormInsumo } from '../componentes/FormInsumo'
import { Icono } from '../componentes/Icono'
import { Cargando, ErrorCarga, MensajeError, useAvisar } from '../componentes/Mensajes'
import { Volver } from '../componentes/Volver'
import { escribirNumero, escribirPesos, leerNumero, leerPesos, type Unidad } from '../formato'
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
      <Volver a="/recetas">Volver a recetas</Volver>
      <h1>{titulo}</h1>
      {(error || errorInsumos) && (
        <ErrorCarga>No se pudo cargar la receta.</ErrorCarga>
      )}
      {!(recetas && insumos) && !error && !errorInsumos && <Cargando />}
      {recetas && !receta && !esNueva && <MensajeError>Esta receta ya no existe.</MensajeError>}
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
  const avisar = useAvisar()
  // Se mantiene al reintentar, para que la receta no quede dos veces.
  const [id] = useState(() => receta?.id ?? crypto.randomUUID())
  const [nombre, setNombre] = useState(receta?.productos.nombre ?? '')
  const [rendimiento, setRendimiento] = useState(receta ? escribirNumero(receta.rendimiento) : '')
  const [precio, setPrecio] = useState(() => receta?.productos.precio_venta ? escribirPesos(receta.productos.precio_venta) : '')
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
    if (!error) return avisar('Receta guardada.', '/recetas')
    setError(
      error.code === '23505'
        ? 'Ya hay una receta con ese nombre. Usa otro.'
        : 'No se pudo guardar la receta. Revisa si tienes internet e intenta de nuevo.',
    )
  }

  async function borrar() {
    setBorrando(false)
    const { error } = await supabase.rpc('borrar_receta', { p_id: id })
    if (!error) return avisar('Receta borrada.', '/recetas')
    setError(
      error.code === '23503'
        ? 'No se puede borrar porque ya tiene horneados anotados.'
        : 'No se pudo borrar. Revisa si tienes internet e intenta de nuevo.',
    )
  }

  return (
    <>
      <form onSubmit={guardar} onChange={() => setError('')}>
        <label>
          Nombre de lo que haces
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <CampoNumero
          etiqueta="Cuántas unidades salen de una tanda"
          valor={rendimiento}
          cambiar={setRendimiento}
        />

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
                className="enlace peligro"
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
          <Icono nombre="mas" />
          Agregar otro insumo
        </button>

        <CampoPesos
          etiqueta="A cuánto vendes cada unidad (opcional)"
          valor={precio}
          cambiar={setPrecio}
        />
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
        {error && <MensajeError>{error}</MensajeError>}
        <button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar receta'}</button>
        {receta && (
          <button type="button" className="enlace peligro" onClick={() => setBorrando(true)}>
            <Icono nombre="borrar" />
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
        <Confirmar
          titulo="¿Borrar esta receta?"
          accion="borrar la receta"
          confirmar={borrar}
          cerrar={() => setBorrando(false)}
        >No se puede deshacer.</Confirmar>
      )}
    </>
  )
}
