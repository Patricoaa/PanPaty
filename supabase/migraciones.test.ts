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
