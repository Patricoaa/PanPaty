import { type FormEvent, useState } from 'react'
import { mostrarCantidad, type Unidad } from '../formato'
import { supabase } from '../supabase'
import { CampoCantidad, cantidadVacia, leerCantidad } from './CampoCantidad'
import { Ventana } from './Ventana'

/** Algo que se puede perder: un insumo o un producto listo para vender. */
export interface Articulo {
  tipo: 'insumo' | 'producto'
  id: string
  nombre: string
  unidad: Unidad
  stock: number
}

export interface Merma {
  movimientoId: string
  /** Lo que se hizo, para mostrarlo después de guardar. */
  resumen: string
}

interface Props {
  /** Con uno solo no se pregunta cuál. */
  articulos: Articulo[]
  cerrar: () => void
  alGuardar: (merma: Merma) => void
}

const GRUPOS = [
  { tipo: 'insumo', etiqueta: 'Insumos' },
  { tipo: 'producto', etiqueta: 'Listo para vender' },
] as const

export function FormMerma({ articulos, cerrar, alGuardar }: Props) {
  const [articulo, setArticulo] = useState(articulos.length === 1 ? articulos[0] : undefined)
  const [cantidad, setCantidad] = useState(() => cantidadVacia(articulo?.unidad ?? 'g'))
  const [motivo, setMotivo] = useState('merma')
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  function elegir(id: string) {
    const nuevo = articulos.find((a) => a.id === id)
    setArticulo(nuevo)
    if (nuevo) setCantidad({ ...cantidadVacia(nuevo.unidad), texto: cantidad.texto })
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!articulo) return setError('Elige qué se perdió.')
    const { tipo, id, nombre, unidad, stock } = articulo
    const valor = leerCantidad(cantidad, unidad)
    if (!valor) return setError('Escribe cuánto se perdió, por ejemplo 2 o 0,5.')
    if (valor > stock) {
      const corregir =
        tipo === 'insumo'
          ? 'Si hay más, abre el insumo y corrige primero con un conteo.'
          : 'Si hay más, anota primero el horneado que falta.'
      return setError(`Según la app hay ${mostrarCantidad(stock, unidad)}. ${corregir}`)
    }

    setError('')
    setGuardando(true)
    const { data, error } = await supabase
      .from('movimientos')
      .insert({
        [tipo === 'insumo' ? 'insumo_id' : 'producto_id']: id,
        cantidad: -valor,
        motivo,
        nota: nota.trim() || null,
      })
      .select('id')
      .single()
    setGuardando(false)
    if (error) return setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.')
    alGuardar({
      movimientoId: data.id,
      resumen: `Se descontó de ${nombre}: ${mostrarCantidad(valor, unidad)}.`,
    })
  }

  return (
    <Ventana titulo="Anotar pérdida o merma" cerrar={cerrar}>
      <form onSubmit={guardar}>
        {articulos.length === 1 ? (
          <p>
            {articulos[0].nombre}. Hay {mostrarCantidad(articulos[0].stock, articulos[0].unidad)}.
          </p>
        ) : (
          <label>
            Qué se perdió
            <select value={articulo?.id ?? ''} onChange={(e) => elegir(e.target.value)}>
              <option value="" disabled>
                Elige de la lista
              </option>
              {GRUPOS.map(({ tipo, etiqueta }) => {
                const delGrupo = articulos.filter((a) => a.tipo === tipo)
                return (
                  delGrupo.length > 0 && (
                    <optgroup key={tipo} label={etiqueta}>
                      {delGrupo.map(({ id, nombre, unidad, stock }) => (
                        <option key={id} value={id}>
                          {nombre} (hay {mostrarCantidad(stock, unidad)})
                        </option>
                      ))}
                    </optgroup>
                  )
                )
              })}
            </select>
          </label>
        )}
        <CampoCantidad
          etiqueta="Cuánto se perdió"
          unidad={articulo?.unidad ?? 'g'}
          valor={cantidad}
          cambiar={setCantidad}
        />
        <label>
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            <option value="merma">Pérdida o merma</option>
            <option value="salida">Uso u otra salida</option>
          </select>
        </label>
        <label>
          Nota (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="acciones">
          <button disabled={guardando}>Guardar</button>
          <button type="button" className="secundario" onClick={cerrar}>
            Cancelar
          </button>
        </div>
      </form>
    </Ventana>
  )
}
