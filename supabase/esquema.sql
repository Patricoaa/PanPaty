-- Base de datos de PanPaty. Se ejecuta una sola vez en un proyecto nuevo de
-- Supabase: SQL Editor > pegar todo > Run.
--
-- Cantidades: siempre en la unidad del insumo (gramos, mililitros o unidades).
-- Dinero: en pesos. Totales y precios son enteros; el costo por gramo o
-- mililitro puede llevar decimales.

begin;

-- ---------- Quién puede entrar ----------

-- Tener cuenta no basta: solo quienes están en esta lista ven los datos.
create table public.miembros (
  usuario_id uuid primary key references auth.users (id) on delete cascade
);

create schema privado;
grant usage on schema privado to authenticated;

create function privado.es_miembro() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.miembros where usuario_id = auth.uid()) $$;

revoke all on function privado.es_miembro() from public;
grant execute on function privado.es_miembro() to authenticated;

-- ---------- Inventario ----------

-- Materia prima y envases: harina, manteca, bolsas.
create table public.insumos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  unidad text not null check (unidad in ('g', 'ml', 'un')),
  stock_minimo numeric not null default 0 check (stock_minimo >= 0),
  -- Costo de 1 g, 1 ml o 1 unidad según la última compra.
  costo_unitario numeric not null default 0 check (costo_unitario >= 0)
);

-- Lo que se vende. El producto estrella es uno de ellos.
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  precio_venta integer not null check (precio_venta >= 0)
);

-- ---------- Recetas ----------

create table public.recetas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  producto_id uuid not null references public.productos (id),
  -- Unidades que salen al hacer la receta una vez.
  rendimiento numeric not null check (rendimiento > 0),
  notas text
);

create table public.receta_ingredientes (
  receta_id uuid not null references public.recetas (id) on delete cascade,
  insumo_id uuid not null references public.insumos (id),
  cantidad numeric not null check (cantidad > 0),
  primary key (receta_id, insumo_id)
);

-- ---------- Horneados ----------

create table public.horneados (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  receta_id uuid not null references public.recetas (id),
  -- Cuántas veces se hizo la receta: 1, 2, 0.5.
  tandas numeric not null check (tandas > 0),
  -- Lo que salió de verdad, que puede diferir del rendimiento.
  unidades_producidas numeric not null check (unidades_producidas >= 0),
  -- Costo de los insumos ese día. No cambia si después suben los precios.
  costo_total integer not null check (costo_total >= 0)
);

-- ---------- Ventas y cobranza ----------

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text
);

create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  -- Vacío en ventas al paso; hace falta para vender fiado.
  cliente_id uuid references public.clientes (id),
  total integer not null check (total >= 0)
);

create table public.venta_lineas (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  cantidad numeric not null check (cantidad > 0),
  -- Precio de ese día. No cambia si después sube el del producto.
  precio_unitario integer not null check (precio_unitario >= 0)
);

-- Abonos. Lo que falta por cobrar es el total de la venta menos sus pagos.
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  venta_id uuid not null references public.ventas (id) on delete cascade,
  monto integer not null check (monto > 0),
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta'))
);

-- ---------- Compras ----------

create table public.compras (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  proveedor text,
  total integer not null check (total >= 0)
);

create table public.compra_lineas (
  id uuid primary key default gen_random_uuid(),
  compra_id uuid not null references public.compras (id) on delete cascade,
  insumo_id uuid not null references public.insumos (id),
  cantidad numeric not null check (cantidad > 0),
  -- Lo pagado por toda la línea.
  costo_total integer not null check (costo_total >= 0)
);

-- ---------- Movimientos de inventario ----------

-- Toda entrada (positiva) o salida (negativa). El stock no se guarda aparte:
-- es la suma de los movimientos de cada insumo o producto. Si se borra una
-- compra, un horneado o una venta, sus movimientos se borran también.
create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  insumo_id uuid references public.insumos (id),
  producto_id uuid references public.productos (id),
  cantidad numeric not null check (cantidad <> 0),
  motivo text not null check (motivo in ('compra', 'horneado', 'venta', 'merma', 'ajuste')),
  compra_id uuid references public.compras (id) on delete cascade,
  horneado_id uuid references public.horneados (id) on delete cascade,
  venta_id uuid references public.ventas (id) on delete cascade,
  -- Es de un insumo o de un producto, nunca de ambos.
  check (num_nonnulls(insumo_id, producto_id) = 1),
  -- El origen debe calzar con el motivo; mermas y ajustes no tienen origen.
  check ((motivo = 'compra') = (compra_id is not null)),
  check ((motivo = 'horneado') = (horneado_id is not null)),
  check ((motivo = 'venta') = (venta_id is not null))
);

create index on public.movimientos (insumo_id);
create index on public.movimientos (producto_id);
create index on public.movimientos (compra_id);
create index on public.movimientos (horneado_id);
create index on public.movimientos (venta_id);
create index on public.venta_lineas (venta_id);
create index on public.compra_lineas (compra_id);
create index on public.pagos (venta_id);
create index on public.ventas (fecha);

-- ---------- Permisos ----------

-- Sin sesión no se ve nada. Con sesión, cada persona ve solo su propia fila
-- de `miembros`, y los miembros leen y escriben todo lo demás.
revoke all on all tables in schema public from anon, authenticated;

alter table public.miembros enable row level security;
grant select on public.miembros to authenticated;
create policy "cada quien ve su fila" on public.miembros
  for select to authenticated using (usuario_id = auth.uid());

do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'insumos', 'productos', 'recetas', 'receta_ingredientes', 'horneados',
    'clientes', 'ventas', 'venta_lineas', 'pagos', 'compras', 'compra_lineas',
    'movimientos'
  ] loop
    execute format('alter table public.%I enable row level security', tabla);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tabla);
    execute format(
      'create policy "solo miembros" on public.%I for all to authenticated
         using ((select privado.es_miembro())) with check ((select privado.es_miembro()))',
      tabla
    );
  end loop;
end $$;

commit;
