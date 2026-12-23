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
