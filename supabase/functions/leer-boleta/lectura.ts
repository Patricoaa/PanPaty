/** Modelo abierto (Apache 2.0) que lee imágenes y está en el plan gratis de Groq. */
const MODELO = 'qwen/qwen3.8-27b'
const GROQ = 'https://api.groq.com/openai/v1/chat/completions'
const ESPERA = 45_000
/** Unos 6 MB. La app manda fotos de menos de 1 MB. */
const MAXIMO = 8_000_000
const IVA = 1.19

const MEDIDAS = ['kg', 'g', 'litros', 'ml', 'unidades'] as const

export interface ProductoLeido {
  /** Tal como sale en la boleta. */
  texto: string
  /** Nombre corto, por si hay que crear el insumo. */
  nombre: string
  /** A qué insumo de la app corresponde, si se reconoció. */
  insumo_id: string | null
  /** Lo comprado en total: 2 sacos de 25 kg son 50. */
  cantidad: number | null
  medida: (typeof MEDIDAS)[number] | null
  /** Lo pagado por todo, en pesos y con IVA. */
  pagado: number | null
}

export interface Boleta {
  proveedor: string | null
  /** "2026-12-23" */
  fecha: string | null
  total: number | null
  /** Los precios venían sin IVA y se les sumó. */
  iva_sumado: boolean
  productos: ProductoLeido[]
}

interface Insumo {
  id: string
  nombre: string
}

/** Lo que responde el modelo, según ESQUEMA. */
export interface Respuesta {
  es_boleta: boolean
  proveedor: string | null
  fecha: string | null
  total: number | null
  productos: {
    texto: string
    nombre: string
    insumo: string | null
    envases: number | null
    contenido: number | null
    medida: string | null
    pagado: number | null
  }[]
}

const o = (tipo: string) => ({ type: [tipo, 'null'] })
const objeto = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

const ESQUEMA = objeto({
  es_boleta: { type: 'boolean' },
  proveedor: o('string'),
  fecha: o('string'),
  total: o('number'),
  productos: {
    type: 'array',
    items: objeto({
      texto: { type: 'string' },
      nombre: { type: 'string' },
      insumo: o('string'),
      envases: o('number'),
      contenido: o('number'),
      medida: { type: ['string', 'null'], enum: [...MEDIDAS, null] },
      pagado: o('number'),
    }),
  },
})

const instrucciones = (insumos: Insumo[]) => `Lees boletas y facturas de compra de una amasandería en Chile.
Copia solo lo que se ve en la foto. Si un dato no está o no se lee bien, pon null. No adivines.

- es_boleta: false si la foto no es una boleta, factura o recibo de compra.
- proveedor: nombre del negocio que vende.
- fecha: fecha de la compra como AAAA-MM-DD. En Chile el día va antes que el mes.
- total: total final a pagar, en pesos.
- productos: uno por cada producto comprado. No incluyas subtotales, IVA, descuentos, vuelto ni formas de pago.
  - texto: el producto tal como está escrito.
  - nombre: nombre corto y común, como "Harina" o "Manteca".
  - insumo: el nombre exacto de esta lista que corresponde al mismo producto, o null si ninguno corresponde: ${JSON.stringify(insumos.map((i) => i.nombre))}
  - envases: cuántos envases o unidades se compraron. Si se vendió al peso, 1.
  - contenido: cuánto trae cada envase, en la medida indicada. Si se vendió al peso, lo que pesó. Si solo se cuenta por unidades, 1; una bandeja de 30 huevos trae 30.
  - medida: medida de "contenido". Usa null si el producto se vende por peso o volumen y no dice cuánto trae.
  - pagado: total pagado por ese producto, con su descuento ya restado, en pesos. No es el precio de cada uno.

Los montos son pesos chilenos, sin decimales: "$18.990" es 18990.`

const positivo = (n: number | null) => (n !== null && Number.isFinite(n) && n > 0 ? n : null)

function pesos(n: number | null) {
  const valor = positivo(n)
  return valor === null ? null : Math.round(valor)
}

function fechaValida(texto: string | null) {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
  const fecha = new Date(`${texto}T00:00:00Z`)
  // "2026-02-31" se corre a marzo: no es una fecha.
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== texto ? null : texto
}

/** Revisa lo que dijo el modelo y hace las cuentas, que no se le confían. */
export function ordenar(leido: Respuesta, insumos: Insumo[]): Boleta {
  const total = pesos(leido.total)
  const productos = leido.productos.map((p): ProductoLeido => {
    const buscado = p.insumo?.trim().toLowerCase()
    const envases = positivo(p.envases)
    const contenido = positivo(p.contenido)
    const medida = MEDIDAS.find((m) => m === p.medida) ?? null
    return {
      texto: p.texto.trim(),
      nombre: p.nombre.trim(),
      insumo_id: insumos.find((i) => i.nombre.toLowerCase() === buscado)?.id ?? null,
      cantidad:
        medida && envases && contenido ? Math.round(envases * contenido * 1000) / 1000 : null,
      medida,
      pagado: pesos(p.pagado),
    }
  })

  // Las facturas muestran cada producto sin IVA. Se nota en que solo al
  // sumarlo se llega al total.
  const suma = productos.reduce((s, p) => s + (p.pagado ?? 0), 0)
  const iva_sumado =
    total !== null &&
    suma > 0 &&
    productos.every((p) => p.pagado !== null) &&
    Math.abs(suma * IVA - total) <= productos.length + 1 &&
    // En montos de pocos pesos ambas cuentas calzarían.
    Math.abs(suma - total) > productos.length + 1
  if (iva_sumado) {
    for (const p of productos) p.pagado = Math.round(p.pagado! * IVA)
    // El redondeo puede dejar un peso de diferencia: va al producto más caro.
    const mayor = productos.reduce((a, b) => (b.pagado! > a.pagado! ? b : a))
    mayor.pagado! += total - productos.reduce((s, p) => s + p.pagado!, 0)
  }

  return {
    proveedor: leido.proveedor?.trim() || null,
    fecha: fechaValida(leido.fecha),
    total,
    iva_sumado,
    productos,
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const responder = (estado: number, cuerpo: unknown) =>
  Response.json(cuerpo, { status: estado, headers: CORS })

interface Entorno {
  supabase: string
  clave?: string
  modelo?: string
}

/**
 * Recibe `{ imagen: "data:image/jpeg;base64,…" }` y responde una `Boleta`. La
 * foto no se guarda. Errores: 403 sin acceso, 422 no es una boleta, 429 se
 * acabó lo gratis por ahora, 503 falta la clave.
 */
export async function atender(pedido: Request, entorno: Entorno): Promise<Response> {
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (pedido.method !== 'POST') return responder(405, { error: 'metodo' })

  try {
    // Se consulta con la sesión de quien llama, así deciden los permisos de la
    // base de datos: quien no fue aceptado no ve a ningún miembro.
    const consultar = async <T>(ruta: string): Promise<T[]> => {
      const respuesta = await fetch(`${entorno.supabase}/rest/v1/${ruta}`, {
        headers: {
          apikey: pedido.headers.get('apikey') ?? '',
          Authorization: pedido.headers.get('Authorization') ?? '',
        },
      })
      return respuesta.ok ? respuesta.json() : []
    }
    const [miembros, insumos] = await Promise.all([
      consultar('miembros?select=correo&limit=1'),
      consultar<Insumo>('insumos?select=id,nombre'),
    ])
    if (miembros.length === 0) return responder(403, { error: 'sin_acceso' })
    if (!entorno.clave) return responder(503, { error: 'sin_clave' })

    const { imagen } = await pedido.json().catch(() => ({}))
    if (
      typeof imagen !== 'string' ||
      imagen.length > MAXIMO ||
      !/^data:image\/(jpeg|png|webp);base64,/.test(imagen)
    ) {
      return responder(400, { error: 'imagen' })
    }

    const respuesta = await fetch(GROQ, {
      method: 'POST',
      signal: AbortSignal.timeout(ESPERA),
      headers: {
        Authorization: `Bearer ${entorno.clave}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: entorno.modelo || MODELO,
        temperature: 0,
        // Sin "pensar" antes: es más rápido y cabe en el límite por minuto.
        reasoning_effort: 'none',
        max_completion_tokens: 4000,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'boleta', strict: true, schema: ESQUEMA },
        },
        messages: [
          { role: 'system', content: instrucciones(insumos) },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Lee esta boleta.' },
              { type: 'image_url', image_url: { url: imagen } },
            ],
          },
        ],
      }),
    })
    if (!respuesta.ok) {
      console.error('Groq respondió', respuesta.status, await respuesta.text())
      return responder(respuesta.status === 429 ? 429 : 502, { error: 'modelo' })
    }

    const [eleccion] = (await respuesta.json()).choices
    // Una respuesta cortada dejaría productos afuera sin que se note.
    if (eleccion.finish_reason === 'length') return responder(502, { error: 'cortada' })
    const leido: Respuesta = JSON.parse(eleccion.message.content)
    if (!leido.es_boleta || leido.productos.length === 0) {
      return responder(422, { error: 'no_es_boleta' })
    }
    return responder(200, ordenar(leido, insumos))
  } catch (error) {
    console.error(error)
    return responder(502, { error: 'lectura' })
  }
}
