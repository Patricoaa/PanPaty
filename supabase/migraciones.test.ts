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

async function hornear(receta: string, tandas: number, unidades: number, id: string = crypto.randomUUID()) {
  await miembro(
    `select registrar_horneado('${id}', '2026-12-10', '${receta}', ${tandas}, ${unidades})`,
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
