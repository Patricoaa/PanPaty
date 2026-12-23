import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'

const MIEMBRO = '00000000-0000-0000-0000-000000000001'
const EXTRANO = '00000000-0000-0000-0000-000000000002'
const IMPOSTOR = '00000000-0000-0000-0000-000000000003'
const MIGRACIONES = new URL('./migrations/', import.meta.url)

const pg = new PGlite()

beforeAll(async () => {
  // Lo mínimo que Supabase ya trae y que las migraciones necesitan.
  await pg.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.identities (user_id uuid, provider text, email text);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `)
  for (const archivo of readdirSync(MIGRACIONES).sort()) {
    await pg.exec(readFileSync(new URL(archivo, MIGRACIONES), 'utf8'))
  }
  await pg.exec(`
    insert into auth.users values ('${MIEMBRO}'), ('${EXTRANO}'), ('${IMPOSTOR}');
    insert into auth.identities values
      ('${MIEMBRO}', 'google', 'Paty@ejemplo.cl'),
      ('${EXTRANO}', 'google', 'otra@ejemplo.cl'),
      ('${IMPOSTOR}', 'email', 'paty@ejemplo.cl');
  `)
  // La primera persona que se registra queda aceptada.
  await como('authenticated', MIEMBRO, 'select registrarme()')
})

/** Ejecuta como lo haría la app con la sesión de esa persona. */
function como(rol: 'anon' | 'authenticated', uid: string, sql: string) {
  return pg.transaction(async (tx) => {
    await tx.query(`select set_config('prueba.uid', $1, true)`, [uid])
    await tx.exec(`set local role ${rol}`)
    return (await tx.query<Record<string, unknown>>(sql)).rows
  })
}

test('un miembro guarda y lee datos', async () => {
  await como('authenticated', MIEMBRO, `insert into insumos (nombre, unidad) values ('Harina', 'g')`)
  expect(await como('authenticated', MIEMBRO, 'select nombre from insumos')).toEqual([
    { nombre: 'Harina' },
  ])
})

const registrarme = async (uid: string) =>
  (await como('authenticated', uid, 'select registrarme() as dentro'))[0].dentro

test('la segunda persona espera hasta que la acepten', async () => {
  expect(await registrarme(MIEMBRO)).toBe(true)
  expect(await registrarme(EXTRANO)).toBe(false)

  // No puede aceptarse sola ni ver quiénes están.
  await como('authenticated', EXTRANO, 'update miembros set aceptado = true')
  expect(await como('authenticated', EXTRANO, 'select * from miembros')).toEqual([])
  expect(await registrarme(EXTRANO)).toBe(false)

  const deOtra = `where correo = 'otra@ejemplo.cl'`
  await como('authenticated', MIEMBRO, `update miembros set aceptado = true ${deOtra}`)
  expect(await registrarme(EXTRANO)).toBe(true)

  await como('authenticated', MIEMBRO, `delete from miembros ${deOtra}`)
  expect(await como('authenticated', EXTRANO, 'select * from miembros')).toEqual([])
})

test('nadie puede quitarse a sí mismo', async () => {
  await como('authenticated', MIEMBRO, 'delete from miembros')
  expect(await registrarme(MIEMBRO)).toBe(true)
})

test('una cuenta que no es de Google no se registra', async () => {
  expect(await registrarme(IMPOSTOR)).toBe(false)
})

test('el correo de un miembro no sirve si la cuenta no es de Google', async () => {
  expect(await como('authenticated', IMPOSTOR, 'select * from insumos')).toEqual([])
})

test('alguien con cuenta que no es miembro no ve ni guarda nada', async () => {
  expect(await como('authenticated', EXTRANO, 'select * from insumos')).toEqual([])
  await expect(
    como('authenticated', EXTRANO, `insert into insumos (nombre, unidad) values ('Sal', 'g')`),
  ).rejects.toThrow(/row-level security/)
  await expect(
    como('authenticated', EXTRANO, `insert into miembros (correo, aceptado) values ('otra@ejemplo.cl', true)`),
  ).rejects.toThrow(/permission denied/)
})

test('sin sesión no se puede leer ninguna tabla', async () => {
  const { rows } = await pg.query<{ tablename: string }>(
    `select tablename from pg_tables where schemaname = 'public'`,
  )
  expect(rows).toHaveLength(13)
  for (const { tablename } of rows) {
    await expect(como('anon', '', `select * from ${tablename}`)).rejects.toThrow(/permission denied/)
  }
})

test('borrar una compra borra también su entrada de inventario', async () => {
  await pg.exec(`
    with i as (insert into insumos (nombre, unidad) values ('Manteca', 'g') returning id),
         c as (insert into compras (total) values (5000) returning id)
    insert into movimientos (insumo_id, cantidad, motivo, compra_id)
      select i.id, 1000, 'compra', c.id from i, c;
    delete from compras;
  `)
  expect((await pg.query('select * from movimientos')).rows).toEqual([])
})

// ---------- Compras e inventario ----------

const miembro = (sql: string) => como('authenticated', MIEMBRO, sql)

async function crearInsumo(nombre: string) {
  const [{ id }] = await miembro(
    `insert into insumos (nombre, unidad) values ('${nombre}', 'g') returning id`,
  )
  return id as string
}

type Linea = [insumo: string, cantidad: number, costo: number]

async function comprar(fecha: string, ...lineas: Linea[]) {
  const id = crypto.randomUUID()
  const json = JSON.stringify(
    lineas.map(([insumo_id, cantidad, costo_total]) => ({ insumo_id, cantidad, costo_total })),
  )
  await miembro(`select registrar_compra('${id}', '${fecha}', ' Molino ', '${json}')`)
  return id
}

async function ver(insumo: string) {
  const [fila] = await miembro(
    `select stock, costo_unitario from insumos_con_stock where id = '${insumo}'`,
  )
  return { stock: Number(fila.stock), costo: Number(fila.costo_unitario) }
}

test('una compra sube el stock y actualiza el costo de cada insumo', async () => {
  const azucar = await crearInsumo('Azúcar')
  const sal = await crearInsumo('Sal')
  const id = await comprar('2026-12-01', [azucar, 25000, 30000], [sal, 1000, 500])

  expect(await ver(azucar)).toEqual({ stock: 25000, costo: 1.2 })
  expect(await ver(sal)).toEqual({ stock: 1000, costo: 0.5 })
  expect(await miembro(`select total, proveedor from compras where id = '${id}'`)).toEqual([
    { total: 30500, proveedor: 'Molino' },
  ])

  // La segunda compra se promedia con lo que había: 40.000 pesos en 30 kg.
  await comprar('2026-12-05', [azucar, 5000, 10000])
  expect(await ver(azucar)).toEqual({ stock: 30000, costo: 1.333333 })
})

test('el promedio considera lo que queda y no lo que ya se usó', async () => {
  const id = await crearInsumo('Manteca vegetal')
  await comprar('2026-12-01', [id, 1000, 1000])
  await miembro(`insert into movimientos (fecha, insumo_id, cantidad, motivo)
    values ('2026-12-02', '${id}', -900, 'salida')`)
  await comprar('2026-12-03', [id, 100, 300])
  expect(await ver(id)).toEqual({ stock: 200, costo: 2 })
})

test('sin stock, el costo es el de la compra nueva', async () => {
  const id = await crearInsumo('Huevos')
  await comprar('2026-12-01', [id, 30, 6000])
  await miembro(`insert into movimientos (fecha, insumo_id, cantidad, motivo)
    values ('2026-12-02', '${id}', -30, 'merma')`)
  await comprar('2026-12-03', [id, 30, 9000])
  expect(await ver(id)).toEqual({ stock: 30, costo: 300 })
})

test('el stock inicial sin costo no abarata la primera compra', async () => {
  const id = await crearInsumo('Harina integral')
  await miembro(`select ajustar_stock('${id}', 10000)`)
  await comprar('2030-01-01', [id, 10000, 12000])
  expect(await ver(id)).toEqual({ stock: 20000, costo: 1.2 })
})

test('una boleta antigua anotada tarde da el mismo costo que anotada a tiempo', async () => {
  const id = await crearInsumo('Levadura')
  const salida = `insert into movimientos (fecha, insumo_id, cantidad, motivo)
    values ('2026-12-05', '${id}', -50, 'salida')`
  await comprar('2026-12-10', [id, 50, 150])
  await miembro(salida)
  await comprar('2026-12-02', [id, 100, 100])
  // Quedaban 50 a $1 y entraron 50 a $3.
  expect(await ver(id)).toEqual({ stock: 100, costo: 2 })
})

test('borrar una compra devuelve el stock y el costo anteriores', async () => {
  const id = await crearInsumo('Leche en polvo')
  const primera = await comprar('2026-12-01', [id, 1000, 4000])
  const segunda = await comprar('2026-12-02', [id, 1000, 6000])
  await miembro(`delete from compras where id = '${segunda}'`)
  expect(await ver(id)).toEqual({ stock: 1000, costo: 4 })
  await miembro(`delete from compras where id = '${primera}'`)
  expect(await ver(id)).toEqual({ stock: 0, costo: 0 })
})

test('el mismo insumo en dos líneas cuesta el promedio de esa compra', async () => {
  const id = await crearInsumo('Semillas')
  await comprar('2026-12-01', [id, 100, 100], [id, 300, 500])
  expect(await ver(id)).toEqual({ stock: 400, costo: 1.5 })
})

test('lo recibido gratis suma stock y no cambia el costo', async () => {
  const id = await crearInsumo('Avena')
  await comprar('2026-12-01', [id, 100, 200])
  await comprar('2026-12-02', [id, 100, 0])
  expect(await ver(id)).toEqual({ stock: 200, costo: 2 })
})

test('una compra con un error no guarda nada', async () => {
  const id = await crearInsumo('Miel')
  await expect(comprar('2026-12-01', [id, 1000, 9000], [id, 0, 100])).rejects.toThrow()
  await expect(comprar('2026-12-01')).rejects.toThrow('no tiene insumos')
  expect(await ver(id)).toEqual({ stock: 0, costo: 0 })
})

test('reintentar la misma compra no la duplica', async () => {
  const insumo = await crearInsumo('Canela')
  const id = await comprar('2026-12-01', [insumo, 100, 900])
  const json = JSON.stringify([{ insumo_id: insumo, cantidad: 100, costo_total: 900 }])
  await expect(
    miembro(`select registrar_compra('${id}', now(), null, '${json}')`),
  ).rejects.toMatchObject({ code: '23505' })
  expect((await ver(insumo)).stock).toBe(100)
})

test('mermas, salidas y conteos cambian el stock y no el costo', async () => {
  const id = await crearInsumo('Mantequilla')
  await comprar('2026-12-01', [id, 1000, 8000])
  await miembro(`insert into movimientos (insumo_id, cantidad, motivo, nota) values
    ('${id}', -200, 'merma', 'Se venció'), ('${id}', -300, 'salida', null)`)
  expect(await ver(id)).toEqual({ stock: 500, costo: 8 })

  await miembro(`select ajustar_stock('${id}', 450)`)
  expect(await ver(id)).toEqual({ stock: 450, costo: 8 })

  // Contar lo mismo que ya hay no anota nada.
  await miembro(`select ajustar_stock('${id}', 450)`)
  expect(
    await miembro(`select cantidad::int from movimientos where insumo_id = '${id}' and motivo = 'ajuste'`),
  ).toEqual([{ cantidad: -50 }])
  await expect(miembro(`select ajustar_stock('${id}', -1)`)).rejects.toThrow('no es válida')
})

test('no se repite un insumo cambiando mayúsculas', async () => {
  await crearInsumo('Chocolate')
  await expect(crearInsumo('chocolate')).rejects.toMatchObject({ code: '23505' })
})

test('quien no es miembro no ve el stock ni registra compras', async () => {
  const id = await crearInsumo('Nuez')
  const json = JSON.stringify([{ insumo_id: id, cantidad: 1, costo_total: 1 }])
  const compra = `select registrar_compra('${crypto.randomUUID()}', now(), null, '${json}')`

  expect(await como('authenticated', EXTRANO, 'select * from insumos_con_stock')).toEqual([])
  await expect(como('authenticated', EXTRANO, compra)).rejects.toThrow(/row-level security/)
  await como('authenticated', EXTRANO, `select ajustar_stock('${id}', 99)`)
  expect((await ver(id)).stock).toBe(0)

  for (const sql of ['select * from insumos_con_stock', compra, `select ajustar_stock('${id}', 1)`]) {
    await expect(como('anon', '', sql)).rejects.toThrow(/permission denied/)
  }
})

// ---------- Recetas y horneados (con datos de ejemplo) ----------

type Ingrediente = [insumo: string, cantidad: number]

async function guardarReceta(
  nombre: string,
  rendimiento: number,
  ingredientes: Ingrediente[],
  id: string = crypto.randomUUID(),
) {
  const json = JSON.stringify(ingredientes.map(([insumo_id, cantidad]) => ({ insumo_id, cantidad })))
  await miembro(`select guardar_receta('${id}', '${nombre}', 200, ${rendimiento}, '', '${json}')`)
  return id
}

async function hornear(
  receta: string,
  tandas: number,
  unidades: number,
  id: string = crypto.randomUUID(),
  fecha = '2026-12-10',
) {
  await miembro(
    `select registrar_horneado('${id}', '${fecha}', '${receta}', ${tandas}, ${unidades})`,
  )
  return id
}

async function listas(producto: string) {
  const [fila] = await miembro(`select stock from productos_con_stock where nombre = '${producto}'`)
  return fila && Number(fila.stock)
}

const costoDe = async (horneado: string) =>
  (await miembro(`select costo_total from horneados where id = '${horneado}'`))[0].costo_total

test('un horneado descuenta los insumos, suma las unidades y guarda su costo', async () => {
  const harina = await crearInsumo('Harina (ejemplo)')
  const manteca = await crearInsumo('Manteca (ejemplo)')
  await comprar('2026-12-01', [harina, 25000, 25000], [manteca, 2000, 6000])
  const receta = await guardarReceta('Pan amasado (ejemplo)', 60, [[harina, 5000], [manteca, 750]])

  // Dos tandas y media: salieron 148 en vez de 150.
  const horneado = await hornear(receta, 2.5, 148)
  expect(await ver(harina)).toEqual({ stock: 12500, costo: 1 })
  expect(await ver(manteca)).toEqual({ stock: 125, costo: 3 })
  expect(await listas('Pan amasado (ejemplo)')).toBe(148)
  expect(await costoDe(horneado)).toBe(18125)

  // Ni una compra más cara ni un cambio en la receta alteran lo ya horneado.
  await comprar('2026-12-11', [harina, 12500, 37500])
  await guardarReceta('Pan amasado (ejemplo)', 50, [[harina, 4000]], receta)
  expect(await costoDe(horneado)).toBe(18125)
  expect((await ver(harina)).stock).toBe(25000)
  expect(await listas('Pan amasado (ejemplo)')).toBe(148)

  await miembro(`delete from horneados where id = '${horneado}'`)
  expect((await ver(harina)).stock).toBe(37500)
  expect((await ver(manteca)).stock).toBe(2000)
  expect(await listas('Pan amasado (ejemplo)')).toBe(0)
})

test('reintentar el mismo horneado no lo duplica', async () => {
  const insumo = await crearInsumo('Harina A')
  const receta = await guardarReceta('Pan A', 10, [[insumo, 100]])
  const id = await hornear(receta, 1, 10)
  await expect(hornear(receta, 1, 10, id)).rejects.toMatchObject({ code: '23505' })
  expect((await ver(insumo)).stock).toBe(-100)
  expect(await listas('Pan A')).toBe(10)
})

test('una merma descuenta lo listo para vender, y deshacerla lo devuelve', async () => {
  const insumo = await crearInsumo('Harina merma')
  const receta = await guardarReceta('Pan merma', 10, [[insumo, 100]])
  await hornear(receta, 1, 10)
  const [{ id }] = await miembro(`
    insert into movimientos (producto_id, cantidad, motivo)
      select id, -3, 'merma' from productos where nombre = 'Pan merma' returning id`)
  expect(await listas('Pan merma')).toBe(7)
  await miembro(`delete from movimientos where id = '${id}'`)
  expect(await listas('Pan merma')).toBe(10)
})

test('una tanda perdida gasta los insumos y no suma unidades', async () => {
  const insumo = await crearInsumo('Harina B')
  const receta = await guardarReceta('Pan B', 10, [[insumo, 100]])
  await hornear(receta, 1, 0)
  expect((await ver(insumo)).stock).toBe(-100)
  expect(await listas('Pan B')).toBe(0)
})

test('un horneado con un error no guarda nada', async () => {
  const insumo = await crearInsumo('Harina C')
  const receta = await guardarReceta('Pan C', 10, [[insumo, 100]])
  await expect(hornear(receta, 0, 10)).rejects.toThrow()
  await expect(hornear(receta, 1, -1)).rejects.toThrow()
  await expect(hornear(crypto.randomUUID(), 1, 10)).rejects.toThrow('no existe')
  expect((await ver(insumo)).stock).toBe(0)
})

test('editar una receta cambia todo o nada, y reintentar no la duplica', async () => {
  const uno = await crearInsumo('Harina D')
  const dos = await crearInsumo('Agua D')
  const id = await guardarReceta('Pan D', 10, [[uno, 100]])
  await guardarReceta('Pan D', 10, [[uno, 100]], id)
  await expect(guardarReceta('Pan E', 5, [[dos, 1], [dos, 2]], id)).rejects.toThrow()
  await expect(guardarReceta('Pan E', 5, [], id)).rejects.toThrow('no tiene insumos')
  const leer = () =>
    miembro(`select p.nombre, r.rendimiento::int, i.insumo_id, i.cantidad::int
      from recetas r join productos p on p.id = r.producto_id
      join receta_ingredientes i on i.receta_id = r.id where r.id = '${id}'`)
  expect(await leer()).toEqual([{ nombre: 'Pan D', rendimiento: 10, insumo_id: uno, cantidad: 100 }])

  await guardarReceta('Pan E', 5, [[dos, 7]], id)
  expect(await leer()).toEqual([{ nombre: 'Pan E', rendimiento: 5, insumo_id: dos, cantidad: 7 }])
})

test('no hay dos recetas con el mismo nombre', async () => {
  const insumo = await crearInsumo('Harina F')
  await guardarReceta('Pan F', 10, [[insumo, 100]])
  await expect(guardarReceta('pan f', 10, [[insumo, 100]])).rejects.toMatchObject({ code: '23505' })
  const otra = await guardarReceta('Pan F2', 10, [[insumo, 100]])
  await expect(guardarReceta('PAN F', 10, [[insumo, 100]], otra)).rejects.toMatchObject({
    code: '23505',
  })
})

test('solo se borra una receta que nunca se horneó', async () => {
  const insumo = await crearInsumo('Harina G')
  const receta = await guardarReceta('Pan G', 10, [[insumo, 100]])
  const horneado = await hornear(receta, 1, 10)
  await expect(miembro(`select borrar_receta('${receta}')`)).rejects.toMatchObject({ code: '23503' })
  await miembro(`delete from horneados where id = '${horneado}'`)
  await miembro(`select borrar_receta('${receta}')`)
  expect(await listas('Pan G')).toBeUndefined()
})

test('quien no es miembro no usa recetas ni horneados', async () => {
  const insumo = await crearInsumo('Harina H')
  const receta = await guardarReceta('Pan H', 10, [[insumo, 100]])
  const json = JSON.stringify([{ insumo_id: insumo, cantidad: 1 }])
  const nueva = `select guardar_receta('${crypto.randomUUID()}', 'Intruso', 1, 1, '', '${json}')`
  const horneado = `select registrar_horneado('${crypto.randomUUID()}', now(), '${receta}', 1, 1)`
  const borrar = `select borrar_receta('${receta}')`

  expect(await como('authenticated', EXTRANO, 'select * from productos_con_stock')).toEqual([])
  await expect(como('authenticated', EXTRANO, nueva)).rejects.toThrow(/row-level security/)
  await expect(como('authenticated', EXTRANO, horneado)).rejects.toThrow('no existe')
  await como('authenticated', EXTRANO, borrar)
  expect(await listas('Pan H')).toBe(0)

  for (const sql of ['select * from productos_con_stock', nueva, horneado, borrar]) {
    await expect(como('anon', '', sql)).rejects.toThrow(/permission denied/)
  }
})

// ---------- Ventas y cobranza ----------

async function crearProducto(nombre: string, stock: number) {
  const insumo = await crearInsumo(`Insumo de ${nombre}`)
  await hornear(await guardarReceta(nombre, 10, [[insumo, 100]]), 1, stock)
  const [{ id }] = await miembro(`select id from productos where nombre = '${nombre}'`)
  return id as string
}

async function crearCliente(nombre: string) {
  const [{ id }] = await miembro(`insert into clientes (nombre) values ('${nombre}') returning id`)
  return id as string
}

type LineaVenta = [producto: string, cantidad: number, precio: number]
interface Venta {
  id?: string
  fecha?: string
  cliente?: string
  pagado: number
}

async function vender(venta: Venta, ...lineas: LineaVenta[]) {
  const { id = crypto.randomUUID(), fecha = '2026-12-11', cliente, pagado } = venta
  const json = JSON.stringify(
    lineas.map(([producto_id, cantidad, precio_unitario]) => ({ producto_id, cantidad, precio_unitario })),
  )
  const quien = cliente ? `'${cliente}'` : 'null'
  await miembro(
    `select registrar_venta('${id}', '${fecha}', ${quien}, '${json}', ${pagado}, 'efectivo')`,
  )
  return id
}

async function pagar(cliente: string, monto: number, id: string = crypto.randomUUID()) {
  await miembro(`select registrar_pago('${id}', '2026-12-20', '${cliente}', ${monto}, 'transferencia')`)
  return id
}

const deuda = async (cliente: string) =>
  (await miembro(`select deuda from clientes_con_deuda where id = '${cliente}'`))[0].deuda

const pagado = async (venta: string) =>
  (await miembro(`select coalesce(sum(monto), 0)::int as n from pagos where venta_id = '${venta}'`))[0].n

test('una venta pagada descuenta los productos y no deja deuda', async () => {
  const pan = await crearProducto('Pan V1', 50)
  const queque = await crearProducto('Queque V1', 5)
  const id = await vender({ pagado: 5000 }, [pan, 10, 200], [queque, 2, 1500])
  expect(await listas('Pan V1')).toBe(40)
  expect(await listas('Queque V1')).toBe(3)
  expect(await pagado(id)).toBe(5000)
  expect(await miembro(`select total from ventas where id = '${id}'`)).toEqual([{ total: 5000 }])

  // Borrarla devuelve los productos y quita el pago.
  await miembro(`delete from ventas where id = '${id}'`)
  expect(await listas('Pan V1')).toBe(50)
  expect(await pagado(id)).toBe(0)
})

test('lo que no se paga queda como deuda del cliente', async () => {
  const pan = await crearProducto('Pan V2', 50)
  const rosa = await crearCliente('Rosa')
  await vender({ cliente: rosa, pagado: 0 }, [pan, 10, 200])
  await vender({ cliente: rosa, pagado: 500, fecha: '2026-12-09' }, [pan, 5, 200])
  await vender({ cliente: rosa, pagado: 200, fecha: '2026-12-01' }, [pan, 1, 200])
  expect(await deuda(rosa)).toBe(2500)
  // La del 1 de diciembre ya está pagada, así que debe desde el 9.
  expect(
    await miembro(`select debe_desde::date::text as desde from clientes_con_deuda where id = '${rosa}'`),
  ).toEqual([{ desde: '2026-12-09' }])
})

test('un pago cubre primero la venta más antigua', async () => {
  const pan = await crearProducto('Pan V3', 50)
  const luis = await crearCliente('Luis')
  const nueva = await vender({ cliente: luis, pagado: 0, fecha: '2026-12-15' }, [pan, 10, 200])
  const vieja = await vender({ cliente: luis, pagado: 0, fecha: '2026-12-12' }, [pan, 5, 200])

  const id = await pagar(luis, 1300)
  expect(await pagado(vieja)).toBe(1000)
  expect(await pagado(nueva)).toBe(300)
  expect(await deuda(luis)).toBe(1700)

  // Reintentar no lo cobra dos veces, y borrarlo devuelve la deuda completa.
  await pagar(luis, 1300, id)
  expect(await deuda(luis)).toBe(1700)
  await expect(pagar(luis, 1701)).rejects.toThrow('mayor que la deuda')
  expect(await deuda(luis)).toBe(1700)
  await miembro(`delete from pagos where abono_id = '${id}'`)
  expect(await deuda(luis)).toBe(3000)

  // Pagarlo todo una vez guardado también se puede reintentar.
  const todo = await pagar(luis, 3000)
  await pagar(luis, 3000, todo)
  expect(await deuda(luis)).toBe(0)
  await expect(pagar(luis, 0)).rejects.toThrow('no es válido')
})

test('una venta con un error no guarda nada', async () => {
  const pan = await crearProducto('Pan V4', 50)
  const ana = await crearCliente('Ana')
  await expect(vender({ pagado: 0 }, [pan, 1, 200])).rejects.toThrow('quién queda debiendo')
  await expect(vender({ cliente: ana, pagado: 201 }, [pan, 1, 200])).rejects.toThrow('no es válido')
  await expect(vender({ cliente: ana, pagado: 0 })).rejects.toThrow('no tiene productos')
  await expect(vender({ cliente: ana, pagado: 0 }, [pan, 1, 200], [pan, 0, 200])).rejects.toThrow()
  expect(await listas('Pan V4')).toBe(50)
  expect(await deuda(ana)).toBe(0)
})

test('reintentar la misma venta no la duplica', async () => {
  const pan = await crearProducto('Pan V5', 50)
  const id = await vender({ pagado: 200 }, [pan, 1, 200])
  await expect(vender({ id, pagado: 200 }, [pan, 1, 200])).rejects.toMatchObject({ code: '23505' })
  expect(await listas('Pan V5')).toBe(49)
  expect(await pagado(id)).toBe(200)
})

test('se puede vender más de lo anotado, y cambiar el precio no altera la venta', async () => {
  const pan = await crearProducto('Pan V6', 5)
  const id = await vender({ pagado: 1600 }, [pan, 8, 200])
  expect(await listas('Pan V6')).toBe(-3)
  await miembro(`update productos set precio_venta = 300 where id = '${pan}'`)
  expect(await miembro(`select total from ventas where id = '${id}'`)).toEqual([{ total: 1600 }])
})

test('no se repite un cliente cambiando mayúsculas', async () => {
  await crearCliente('Marta')
  await expect(crearCliente('marta')).rejects.toMatchObject({ code: '23505' })
})

test('quien no es miembro no ve deudas ni anota ventas o pagos', async () => {
  const pan = await crearProducto('Pan V7', 5)
  const cliente = await crearCliente('Pedro')
  await vender({ cliente, pagado: 0 }, [pan, 1, 200])
  const json = JSON.stringify([{ producto_id: pan, cantidad: 1, precio_unitario: 200 }])
  const venta = `select registrar_venta('${crypto.randomUUID()}', now(), null, '${json}', 200, 'efectivo')`
  const pago = `select registrar_pago('${crypto.randomUUID()}', now(), '${cliente}', 200, 'efectivo')`

  expect(await como('authenticated', EXTRANO, 'select * from clientes_con_deuda')).toEqual([])
  await expect(como('authenticated', EXTRANO, venta)).rejects.toThrow(/row-level security/)
  await expect(como('authenticated', EXTRANO, pago)).rejects.toThrow('mayor que la deuda')
  expect(await deuda(cliente)).toBe(200)
  for (const sql of ['select * from clientes_con_deuda', venta, pago]) {
    await expect(como('anon', '', sql)).rejects.toThrow(/permission denied/)
  }
})

// ---------- Ganancias ----------

const reporte = (desde: string, hasta: string) =>
  `select ventas, vendido::int, por_cobrar::int, costo::int, sin_costo
    from reporte_ganancias('${desde}', '${hasta}')`

const ganancias = async (desde: string, hasta: string) =>
  (await miembro(reporte(desde, hasta)))[0]

const hornearEl = (fecha: string, receta: string, tandas: number, unidades: number) =>
  hornear(receta, tandas, unidades, crypto.randomUUID(), fecha)

const productoDe = async (receta: string) =>
  (await miembro(`select producto_id from recetas where id = '${receta}'`))[0].producto_id as string

test('la ganancia usa lo que costaba cada unidad cuando se vendió', async () => {
  const harina = await crearInsumo('Harina G1')
  const receta = await guardarReceta('Pan G1', 10, [[harina, 1000]])
  const pan = await productoDe(receta)
  const eva = await crearCliente('Eva')
  await comprar('2031-01-01', [harina, 1000, 1000])
  // Diez a $100 cada uno. La tanda quemada no cambia el costo de las demás.
  await hornearEl('2031-01-02', receta, 1, 10)
  await hornearEl('2031-01-03', receta, 1, 0)
  await vender({ pagado: 1000, fecha: '2031-01-10' }, [pan, 5, 200])
  // En febrero la harina cuesta el triple.
  await comprar('2031-02-01', [harina, 5000, 15000])
  await hornearEl('2031-02-02', receta, 1, 10)
  await vender({ cliente: eva, pagado: 300, fecha: '2031-02-10' }, [pan, 4, 400])

  expect(await ganancias('2031-01-01', '2031-02-01')).toEqual({
    ventas: 1, vendido: 1000, por_cobrar: 0, costo: 500, sin_costo: [],
  })
  expect(await ganancias('2031-02-01', '2031-03-01')).toEqual({
    ventas: 1, vendido: 1600, por_cobrar: 1300, costo: 1200, sin_costo: [],
  })
  expect(await ganancias('2031-01-01', '2032-01-01')).toEqual({
    ventas: 2, vendido: 2600, por_cobrar: 1300, costo: 1700, sin_costo: [],
  })
})

test('el período incluye su inicio y no su final', async () => {
  const pan = await crearProducto('Pan G2', 50)
  await vender({ pagado: 100, fecha: '2032-01-01' }, [pan, 1, 100])
  await vender({ pagado: 200, fecha: '2032-02-01' }, [pan, 1, 200])
  expect(await ganancias('2032-01-01', '2032-02-01')).toMatchObject({ ventas: 1, vendido: 100 })
})

test('sin ventas, el reporte queda en cero', async () => {
  expect(await ganancias('2033-01-01', '2033-02-01')).toEqual({
    ventas: 0, vendido: 0, por_cobrar: 0, costo: 0, sin_costo: [],
  })
})

test('lo vendido antes de anotar el horneado usa el siguiente, o la receta', async () => {
  const harina = await crearInsumo('Harina G4')
  await comprar('2034-01-01', [harina, 1000, 2000])
  const receta = await guardarReceta('Pan G4', 10, [[harina, 100]])
  await vender({ pagado: 1000, fecha: '2034-01-05' }, [await productoDe(receta), 5, 200])
  // Aún sin horneados: la receta cuesta $20 por unidad.
  expect(await ganancias('2034-01-01', '2034-02-01')).toMatchObject({ costo: 100, sin_costo: [] })
  // Salieron menos de los esperados: $40 por unidad.
  await hornearEl('2034-01-06', receta, 1, 5)
  expect(await ganancias('2034-01-01', '2034-02-01')).toMatchObject({ costo: 200, sin_costo: [] })
})

test('avisa de qué productos no se sabe el costo', async () => {
  const pan = await crearProducto('Pan G5', 50)
  await vender({ pagado: 400, fecha: '2035-01-05' }, [pan, 1, 200], [pan, 1, 200])
  expect(await ganancias('2035-01-01', '2035-02-01')).toMatchObject({
    vendido: 400, costo: 0, sin_costo: ['Pan G5'],
  })
})

test('quien no es miembro no ve las ganancias', async () => {
  const sql = reporte('2031-01-01', '2032-01-01')
  expect(await como('authenticated', EXTRANO, sql)).toMatchObject([{ ventas: 0, vendido: 0, costo: 0 }])
  await expect(como('anon', '', sql)).rejects.toThrow(/permission denied/)
})

const aparte = async (desde: string, hasta: string) =>
  (
    await miembro(`select compras, comprado::int, perdido::int, perdido_sin_costo
      from reporte_ganancias('${desde}', '${hasta}')`)
  )[0]

const perder = (de: 'insumo_id' | 'producto_id', id: string, cantidad: number, fecha: string) =>
  miembro(`insert into movimientos (fecha, ${de}, cantidad, motivo)
    values ('${fecha}', '${id}', ${-cantidad}, 'merma')`)

test('el reporte suma aparte lo comprado y lo perdido, sin cambiar la ganancia', async () => {
  const harina = await crearInsumo('Harina P1')
  const receta = await guardarReceta('Pan P1', 10, [[harina, 1000]])
  const pan = await productoDe(receta)
  await comprar('2036-01-01', [harina, 5000, 10000])
  await comprar('2036-01-31', [harina, 1000, 2000])
  await comprar('2036-02-01', [harina, 1000, 2000])
  await hornearEl('2036-01-02', receta, 1, 10)
  await vender({ pagado: 1500, fecha: '2036-01-03' }, [pan, 5, 300])

  // 100 g de harina a $2, 3 panes a $200 y una tanda quemada entera.
  await perder('insumo_id', harina, 100, '2036-01-04')
  await perder('producto_id', pan, 3, '2036-01-04')
  await hornearEl('2036-01-05', receta, 1, 0)
  await perder('producto_id', pan, 1, '2036-02-01')

  expect(await aparte('2036-01-01', '2036-02-01')).toEqual({
    compras: 2, comprado: 12000, perdido: 200 + 600 + 2000, perdido_sin_costo: [],
  })
  expect(await ganancias('2036-01-01', '2036-02-01')).toMatchObject({ vendido: 1500, costo: 1000 })
})

test('avisa de qué pérdidas no se sabe el costo', async () => {
  const insumo = await crearInsumo('Azúcar P2')
  await perder('insumo_id', insumo, 100, '2037-01-04')
  expect(await aparte('2037-01-01', '2037-02-01')).toEqual({
    compras: 0, comprado: 0, perdido: 0, perdido_sin_costo: ['Azúcar P2'],
  })
})
