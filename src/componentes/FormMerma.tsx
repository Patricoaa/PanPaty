import { type FormEvent, useState } from 'react'
import { mostrarCantidad, type Unidad } from '../formato'
import { supabase } from '../supabase'
import { CampoCantidad, cantidadVacia, leerCantidad } from './CampoCantidad'
import { BotonesVentana } from './Confirmar'
import { Opciones } from './Elegir'
import { MensajeError } from './Mensajes'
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

const MOTIVOS = [
  ['merma', 'Se perdió o se echó a perder'],
  ['salida', 'Se usó en otra cosa'],
] as const

const GRUPOS = [
  { tipo: 'insumo', etiqueta: 'Insumos' },
  { tipo: 'producto', etiqueta: 'Listo para vender' },
] as const

export function FormMerma({ articulos, cerrar, alGuardar }: Props) {
  const [articulo, setArticulo] = useState(articulos.length === 1 ? articulos[0] : undefined)
  const [cantidad, setCantidad] = useState(() => cantidadVacia(articulo?.unidad ?? 'g'))
  const [motivo, setMotivo] = useState<(typeof MOTIVOS)[number][0]>('merma')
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
    if (error) return setError('No se pudo guardar. Revisa si tienes internet e intenta de nuevo.')
    alGuardar({
      movimientoId: data.id,
      resumen: `Se descontó de ${nombre}: ${mostrarCantidad(valor, unidad)}.`,
    })
  }

  return (
    <Ventana titulo="Anotar pérdida o merma" cerrar={cerrar}>
      <form onSubmit={guardar} onChange={() => setError('')}>
        {articulos.length === 1 ? (
          <p>
            {articulos[0].nombre}. Hay {mostrarCantidad(articulos[0].stock, articulos[0].unidad)}.
          </p>
        ) : (
          <label>
            Qué se perdió
            <select value={articulo?.id ?? ''} onChange={(e) => elegir(e.target.value)}>
              <option value="" disabled>
                Toca para elegir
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
        <Opciones etiqueta="Qué pasó" opciones={MOTIVOS} valor={motivo} elegir={setMotivo} />
        <label>
          Nota (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        {error && <MensajeError>{error}</MensajeError>}
        <BotonesVentana guardando={guardando} texto="Guardar pérdida" cerrar={cerrar} />
      </form>
    </Ventana>
  )
}
