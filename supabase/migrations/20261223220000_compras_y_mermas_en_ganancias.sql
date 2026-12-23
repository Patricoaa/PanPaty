-- El reporte de ganancias suma, aparte, lo comprado y lo perdido en el período.
begin;

-- Lo que costó una unidad en el último horneado anterior a p_fecha. Si no hay,
-- vale el siguiente, y si nunca se horneó, la receta con los costos de hoy.
-- null si no se sabe.
create function privado.costo_unidad(p_producto_id uuid, p_fecha timestamptz) returns numeric
language sql stable set search_path = ''
as $$
  select coalesce(
    (
      select h.costo_total / h.unidades_producidas
      from public.horneados h join public.recetas r on r.id = h.receta_id
      where r.producto_id = p_producto_id and h.unidades_producidas > 0 and h.costo_total > 0
      order by h.fecha > p_fecha, abs(extract(epoch from h.fecha - p_fecha))
      limit 1
    ),
    (
      select nullif(sum(ri.cantidad * i.costo_unitario), 0) / r.rendimiento
      from public.recetas r
      join public.receta_ingredientes ri on ri.receta_id = r.id
      join public.insumos i on i.id = ri.insumo_id
      where r.producto_id = p_producto_id
      group by r.id
    )
  )
$$;

revoke all on function privado.costo_unidad(uuid, timestamptz) from public;
grant execute on function privado.costo_unidad(uuid, timestamptz) to authenticated;

create index on public.compras (fecha);
create index on public.movimientos (fecha) where motivo = 'merma';

-- Cambia lo que devuelve, y eso obliga a crearla de nuevo.
drop function public.reporte_ganancias(timestamptz, timestamptz);

-- Cuenta lo anotado desde p_desde y antes de p_hasta. Las ventas cuentan estén
-- pagadas o no. Se calcula al pedirlo: así, corregir un horneado o una venta
-- también corrige la ganancia.
--
-- Lo perdido son las mermas y los horneados de los que no salió nada. Un insumo
-- perdido vale su costo promedio de hoy.
--
-- Los "sin_costo" traen los nombres de lo que no se sabe cuánto costó.
create function public.reporte_ganancias(p_desde timestamptz, p_hasta timestamptz)
returns table (
  ventas integer, vendido bigint, por_cobrar bigint, costo bigint, sin_costo text[],
  compras integer, comprado bigint, perdido bigint, perdido_sin_costo text[]
)
language sql stable set search_path = ''
as $$
  with del_periodo as (
    select v.id, v.fecha, v.total,
      v.total - coalesce((select sum(monto) from public.pagos where venta_id = v.id), 0) as saldo
    from public.ventas v
    where v.fecha >= p_desde and v.fecha < p_hasta
  ),
  lineas as (
    select p.nombre, l.cantidad, privado.costo_unidad(p.id, v.fecha) as costo_unidad
    from del_periodo v
    join public.venta_lineas l on l.venta_id = v.id
    join public.productos p on p.id = l.producto_id
  ),
  compradas as (
    select total from public.compras where fecha >= p_desde and fecha < p_hasta
  ),
  perdidas as (
    select coalesce(i.nombre, p.nombre) as nombre,
      -m.cantidad * coalesce(
        nullif(i.costo_unitario, 0), privado.costo_unidad(p.id, m.fecha)
      ) as valor
    from public.movimientos m
    left join public.insumos i on i.id = m.insumo_id
    left join public.productos p on p.id = m.producto_id
    where m.motivo = 'merma' and m.fecha >= p_desde and m.fecha < p_hasta
    union all
    select p.nombre, nullif(h.costo_total, 0)
    from public.horneados h
    join public.recetas r on r.id = h.receta_id
    join public.productos p on p.id = r.producto_id
    where h.unidades_producidas = 0 and h.fecha >= p_desde and h.fecha < p_hasta
  )
  select
    (select count(*) from del_periodo)::integer,
    (select coalesce(sum(total), 0) from del_periodo)::bigint,
    (select coalesce(sum(saldo), 0) from del_periodo)::bigint,
    (select coalesce(round(sum(cantidad * costo_unidad)), 0) from lineas)::bigint,
    (select coalesce(array_agg(distinct nombre order by nombre), '{}')
      from lineas where costo_unidad is null),
    (select count(*) from compradas)::integer,
    (select coalesce(sum(total), 0) from compradas)::bigint,
    (select coalesce(round(sum(valor)), 0) from perdidas)::bigint,
    (select coalesce(array_agg(distinct nombre order by nombre), '{}')
      from perdidas where valor is null)
$$;

revoke all on function public.reporte_ganancias(timestamptz, timestamptz) from public, anon;
grant execute on function public.reporte_ganancias(timestamptz, timestamptz) to authenticated;

commit;
