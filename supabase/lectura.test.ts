import { afterEach, expect, test, vi } from 'vitest'
import { atender, ordenar, type Respuesta } from './functions/leer-boleta/lectura'

const INSUMOS = [
  { id: 'h', nombre: 'Harina' },
  { id: 'm', nombre: 'Manteca' },
]

const producto = (cambios: Partial<Respuesta['productos'][0]> = {}) => ({
  texto: 'HARINA 25KG',
  nombre: 'Harina',
  insumo: 'Harina',
  envases: 2,
  contenido: 25,
  medida: 'kg',
  pagado: 36000,
  ...cambios,
})

const respuesta = (cambios: Partial<Respuesta> = {}): Respuesta => ({
  es_boleta: true,
  proveedor: 'Distribuidora Sur',
  fecha: '2026-12-22',
  total: 36000,
  productos: [producto()],
  ...cambios,
})

test('multiplica los envases por lo que trae cada uno', () => {
  const boleta = ordenar(respuesta(), INSUMOS)
  expect(boleta.productos[0]).toMatchObject({ insumo_id: 'h', cantidad: 50, medida: 'kg', pagado: 36000 })
  expect(boleta.iva_sumado).toBe(false)
})

test('deja vacío lo que no se leyó o no tiene sentido', () => {
  const { fecha, productos } = ordenar(
    respuesta({
      fecha: '2026-02-31',
      productos: [producto({ insumo: 'Detergente', contenido: null, pagado: -5, medida: 'sacos' })],
    }),
    INSUMOS,
  )
  expect(fecha).toBeNull()
  expect(productos[0]).toMatchObject({ insumo_id: null, cantidad: null, medida: null, pagado: null })
})

test('suma el IVA cuando los productos vienen sin él, y cuadra con el total', () => {
  const productos = [producto({ pagado: 30252 }), producto({ insumo: 'Manteca', pagado: 8403 })]
  const boleta = ordenar(respuesta({ total: 45999, productos }), INSUMOS)
  expect(boleta.iva_sumado).toBe(true)
  expect(boleta.productos.reduce((s, p) => s + p.pagado!, 0)).toBe(45999)
})

test('no toca los precios si la diferencia con el total no es el IVA', () => {
  const boleta = ordenar(respuesta({ total: 40000 }), INSUMOS)
  expect(boleta.iva_sumado).toBe(false)
  expect(boleta.productos[0].pagado).toBe(36000)
})

// ---------- La función completa, con Supabase y Groq simulados ----------

afterEach(() => vi.unstubAllGlobals())

const ENTORNO = { supabase: 'https://base', clave: 'secreta' }
const FOTO = 'data:image/jpeg;base64,AAAA'

function simular({ miembro = true, estado = 200, leido = respuesta(), fin = 'stop' } = {}) {
  const falso = vi.fn(async (url: string, _opciones: RequestInit) => {
    if (url.includes('/miembros')) return Response.json(miembro ? [{ correo: 'a@b.cl' }] : [])
    if (url.includes('/insumos')) return Response.json(miembro ? INSUMOS : [])
    return Response.json(
      { choices: [{ finish_reason: fin, message: { content: JSON.stringify(leido) } }] },
      { status: estado },
    )
  })
  vi.stubGlobal('fetch', falso)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return falso
}

const pedir = (imagen: unknown = FOTO, entorno: Parameters<typeof atender>[1] = ENTORNO) =>
  atender(
    new Request('https://base/functions/v1/leer-boleta', {
      method: 'POST',
      headers: { apikey: 'publica', Authorization: 'Bearer sesion' },
      body: JSON.stringify({ imagen }),
    }),
    entorno,
  )

test('lee la boleta con la sesión de quien la manda', async () => {
  const falso = simular()
  const lectura = await pedir()
  expect(lectura.status).toBe(200)
  expect(await lectura.json()).toMatchObject({ total: 36000, productos: [{ insumo_id: 'h' }] })
  expect(falso.mock.calls[0][1].headers).toEqual({ apikey: 'publica', Authorization: 'Bearer sesion' })
  expect(falso.mock.calls[2][1].body).toContain(FOTO)
})

test('quien no fue aceptado no gasta lecturas', async () => {
  const falso = simular({ miembro: false })
  expect((await pedir()).status).toBe(403)
  expect(falso).toHaveBeenCalledTimes(2)
})

test('explica cada problema con su propio código', async () => {
  simular()
  expect((await pedir(FOTO, { supabase: 'https://base' })).status).toBe(503)
  expect((await pedir('https://otro.cl/foto.jpg')).status).toBe(400)
  simular({ leido: respuesta({ es_boleta: false }) })
  expect((await pedir()).status).toBe(422)
  simular({ estado: 429 })
  expect((await pedir()).status).toBe(429)
  simular({ fin: 'length' })
  expect((await pedir()).status).toBe(502)
})
