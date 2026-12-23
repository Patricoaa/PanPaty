// Función de Supabase que lee la foto de una boleta. Está aquí y no en la app
// porque usa una clave secreta, y todo lo que va en la app se puede ver.
import { atender } from './lectura.ts'

declare const Deno: {
  env: { get(nombre: string): string | undefined }
  serve(atender: (pedido: Request) => Promise<Response>): void
}

Deno.serve((pedido) =>
  atender(pedido, {
    supabase: Deno.env.get('SUPABASE_URL') ?? '',
    clave: Deno.env.get('GROQ_API_KEY'),
    modelo: Deno.env.get('GROQ_MODELO'),
  }),
)
