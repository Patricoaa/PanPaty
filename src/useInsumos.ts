import { useCallback, useEffect, useState } from 'react'
import type { Unidad } from './formato'
import { supabase } from './supabase'

export interface Insumo {
  id: string
  nombre: string
  unidad: Unidad
  stock_minimo: number
  /** Costo de 1 g, 1 ml o 1 unidad en promedio, de lo que queda. */
  costo_unitario: number
  stock: number
}

/** Queda poco según el aviso que se puso, o ya está bajo cero. */
export const convieneComprar = ({ stock, stock_minimo }: Insumo) =>
  stock < 0 || (stock_minimo > 0 && stock <= stock_minimo)

/** Insumos con su stock actual. `undefined` mientras se cargan. */
export function useInsumos() {
  const [insumos, setInsumos] = useState<Insumo[]>()
  const [error, setError] = useState(false)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('insumos_con_stock').select('*').order('nombre')
    setError(error !== null)
    if (data) setInsumos(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { insumos, error, cargar }
}
