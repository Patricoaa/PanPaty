import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Producto {
  id: string
  nombre: string
  /** Por unidad. 0 si todavía no se define. */
  precio_venta: number
  /** Unidades listas para vender. */
  stock: number
}

/** Productos por nombre, con lo que hay listo. `undefined` mientras se cargan. */
export function useProductos() {
  const [productos, setProductos] = useState<Producto[]>()
  const [error, setError] = useState(false)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from('productos_con_stock')
      .select('id, nombre, precio_venta, stock')
      .order('nombre')
    setError(error !== null)
    if (data) setProductos(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { productos, error, cargar }
}
