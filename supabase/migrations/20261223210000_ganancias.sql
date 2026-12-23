-- Ganancias: lo que se vendió en un período menos lo que costaron los insumos
-- de esas unidades.
begin;

create index on public.venta_lineas (producto_id);
create index on public.horneados (receta_id, fecha);

-- Cuenta las ventas desde p_desde y antes de p_hasta, estén pagadas o no.
--
-- Cada unidad vendida cuesta lo que costó en el último horneado anterior a la
-- venta. Si se vendió antes de anotar el horneado, vale el siguiente, y si
-- nunca se horneó, la receta con los costos de hoy. Se calcula al pedirlo: así,
-- corregir un horneado o una venta también corrige la ganancia.
--
-- sin_costo trae los productos vendidos de los que no se sabe cuánto costaron.
create function public.reporte_ganancias(p_desde timestamptz, p_hasta timestamptz)
returns table (
  ventas integer, vendido bigint, por_cobrar bigint, costo bigint, sin_costo text[]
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
    select p.nombre, l.cantidad, coalesce(horneado.costo, receta.costo) as costo_unidad
    from del_periodo v
    join public.venta_lineas l on l.venta_id = v.id
    join public.productos p on p.id = l.producto_id
    left join lateral (
      select h.costo_total / h.unidades_producidas as costo
      from public.horneados h join public.recetas r on r.id = h.receta_id
      where r.producto_id = l.producto_id and h.unidades_producidas > 0 and h.costo_total > 0
      order by h.fecha > v.fecha, abs(extract(epoch from h.fecha - v.fecha))
      limit 1
    ) horneado on true
    left join lateral (
      select nullif(sum(ri.cantidad * i.costo_unitario), 0) / r.rendimiento as costo
      from public.recetas r
      join public.receta_ingredientes ri on ri.receta_id = r.id
      join public.insumos i on i.id = ri.insumo_id
      where r.producto_id = l.producto_id
      group by r.id
    ) receta on true
  )
  select
    (select count(*) from del_periodo)::integer,
    (select coalesce(sum(total), 0) from del_periodo)::bigint,
    (select coalesce(sum(saldo), 0) from del_periodo)::bigint,
    (select coalesce(round(sum(cantidad * costo_unidad)), 0) from lineas)::bigint,
    (select coalesce(array_agg(distinct nombre order by nombre), '{}')
      from lineas where costo_unidad is null)
$$;

revoke all on function public.reporte_ganancias(timestamptz, timestamptz) from public, anon;
grant execute on function public.reporte_ganancias(timestamptz, timestamptz) to authenticated;

commit;
