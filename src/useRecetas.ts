import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Insumo } from './useInsumos'

export interface Ingrediente {
  insumo_id: string
  /** Para una tanda, en la unidad del insumo. */
  cantidad: number
}

export interface Receta {
  id: string
  /** Unidades que salen de una tanda. */
  rendimiento: number
  notas: string | null
  productos: { nombre: string; precio_venta: number }
  receta_ingredientes: Ingrediente[]
}

/** Recetas por nombre. `undefined` mientras se cargan. */
export function useRecetas() {
  const [recetas, setRecetas] = useState<Receta[]>()
  const [error, setError] = useState(false)

  useEffect(() => {
    async function cargar() {
      const { data, error } = await supabase
        .from('recetas')
        .select(
          'id, rendimiento, notas, productos(nombre, precio_venta), receta_ingredientes(insumo_id, cantidad)',
        )
        .order('productos(nombre)')
        .overrideTypes<Receta[], { merge: false }>()
      setError(error !== null)
      if (data) setRecetas(data)
    }
    cargar()
  }, [])

  return { recetas, error }
}

/** Lo que cuestan esos ingredientes hoy, y cuáles aún no tienen costo. */
export function calcularCosto(ingredientes: Ingrediente[], insumos: Insumo[]) {
  let total = 0
  const sinCosto: string[] = []
  for (const { insumo_id, cantidad } of ingredientes) {
    const insumo = insumos.find(({ id }) => id === insumo_id)
    if (!insumo) continue
    total += cantidad * insumo.costo_unitario
    if (insumo.costo_unitario === 0) sinCosto.push(insumo.nombre)
  }
  return { total, sinCosto }
}
