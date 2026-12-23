import { FunctionsHttpError } from '@supabase/supabase-js'
import type { Boleta, ProductoLeido } from '../supabase/functions/leer-boleta/lectura'
import { type Cantidad, cantidadVacia } from './componentes/CampoCantidad'
import { escribirNumero, medidas, type Unidad } from './formato'
import { supabase } from './supabase'

export type { Boleta, ProductoLeido }

/** Lado más largo de la foto que se manda. Más grande solo gasta datos. */
const LADO = 2000

/** Achica la foto y la endereza. Falla si el archivo no es una imagen. */
async function prepararFoto(archivo: File): Promise<string> {
  const foto = await createImageBitmap(archivo)
  const escala = Math.min(1, LADO / Math.max(foto.width, foto.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(foto.width * escala)
  lienzo.height = Math.round(foto.height * escala)
  lienzo.getContext('2d')!.drawImage(foto, 0, 0, lienzo.width, lienzo.height)
  foto.close()
  return lienzo.toDataURL('image/jpeg', 0.85)
}

const ERRORES: Record<number, string> = {
  422: 'No se ve una boleta en la foto. Ponla sobre una mesa, con luz y completa, y saca otra foto.',
  429: 'Ya se leyeron muchas boletas por ahora. Espera unos minutos o anótala a mano.',
  503: 'La lectura de boletas todavía no está activada. Por ahora, anota la compra a mano.',
}

/** Lee la foto de una boleta. Si no se puede, `error` dice qué hacer. */
export async function leerBoleta(
  archivo: File,
): Promise<{ boleta: Boleta; error?: undefined } | { boleta?: undefined; error: string }> {
  let imagen: string
  try {
    imagen = await prepararFoto(archivo)
  } catch {
    return { error: 'No se pudo abrir esa foto. Elige otra o saca una nueva.' }
  }
  const { data, error } = await supabase.functions.invoke<Boleta>('leer-boleta', {
    body: { imagen },
  })
  if (data) return { boleta: data }
  const estado = error instanceof FunctionsHttpError ? error.context.status : 0
  return {
    error:
      ERRORES[estado] ??
      'No se pudo leer la boleta. Revisa si tienes internet e intenta de nuevo, o anótala a mano.',
  }
}

/** Cómo se guarda un producto medido así: los kilos van en gramos. */
export const unidadLeida = ({ medida }: ProductoLeido): Unidad =>
  (Object.keys(medidas) as Unidad[]).find((u) => medidas[u].some((m) => m.nombre === medida)) ?? 'g'

/** Lo leído, listo para el campo. Vacío si no calza con cómo se cuenta el insumo. */
export function cantidadLeida({ cantidad, medida }: ProductoLeido, unidad: Unidad): Cantidad {
  const sirve = cantidad !== null && medidas[unidad].some((m) => m.nombre === medida)
  return sirve ? { texto: escribirNumero(cantidad), medida: medida! } : cantidadVacia(unidad)
}
