import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Cliente {
  id: string
  nombre: string
  telefono: string | null
  /** Lo que falta por cobrarle, en pesos. */
  deuda: number
  /** Fecha de la venta más antigua sin pagar. */
  debe_desde: string | null
}

/** Clientes por nombre, con lo que deben. `undefined` mientras se cargan. */
export function useClientes() {
  const [clientes, setClientes] = useState<Cliente[]>()
  const [error, setError] = useState(false)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('clientes_con_deuda').select('*').order('nombre')
    setError(error !== null)
    if (data) setClientes(data)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { clientes, error, cargar }
}
