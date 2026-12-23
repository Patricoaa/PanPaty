-- Recetas y horneados: guardar una receta completa, y anotar un horneado que
-- saca los insumos y suma las unidades listas.
begin;

-- La receta se llama como el producto que hace, y cada producto tiene una sola.
alter table public.recetas drop column nombre;
create unique index recetas_una_por_producto on public.recetas (producto_id);
create unique index productos_nombre_sin_mayusculas on public.productos (lower(nombre));

comment on column public.productos.precio_venta is 'En pesos. 0 si todavía no se define.';
comment on column public.horneados.costo_total is
  'Costo de los insumos cuando se anotó. No cambia si después suben los precios.';

create view public.productos_con_stock with (security_invoker = true) as
  select p.*, coalesce(m.stock, 0) as stock
  from public.productos p
  left join (
    select producto_id, sum(cantidad) as stock from public.movimientos group by producto_id
  ) m on m.producto_id = p.id;

revoke all on public.productos_con_stock from anon, authenticated;
grant select on public.productos_con_stock to authenticated;

-- ---------- Acciones de la app ----------

-- Crea o cambia la receta y su producto, o nada si algo falla. La app elige el
-- id: si reintenta por mala señal, no queda duplicada.
-- p_ingredientes: [{"insumo_id": "...", "cantidad": 5000}]
create function public.guardar_receta(
  p_id uuid, p_nombre text, p_precio_venta integer, p_rendimiento numeric,
  p_notas text, p_ingredientes jsonb
) returns void
language plpgsql set search_path = ''
as $$
declare
  v_nombre text := nullif(trim(p_nombre), '');
  v_producto_id uuid;
begin
  if coalesce(jsonb_array_length(p_ingredientes), 0) = 0 then
    raise exception 'La receta no tiene insumos';
  end if;

  select producto_id into v_producto_id from public.recetas where id = p_id;
  if v_producto_id is null then
    -- Un producto que ya existe sin receta se aprovecha, con su stock.
    select id into v_producto_id from public.productos where lower(nombre) = lower(v_nombre);
  end if;

  if v_producto_id is null then
    insert into public.productos (nombre, precio_venta)
      values (v_nombre, p_precio_venta) returning id into v_producto_id;
  else
    update public.productos set nombre = v_nombre, precio_venta = p_precio_venta
      where id = v_producto_id;
  end if;

  insert into public.recetas (id, producto_id, rendimiento, notas)
    values (p_id, v_producto_id, p_rendimiento, nullif(trim(p_notas), ''))
    on conflict (id) do update set rendimiento = excluded.rendimiento, notas = excluded.notas;

  delete from public.receta_ingredientes where receta_id = p_id;
  insert into public.receta_ingredientes (receta_id, insumo_id, cantidad)
    select p_id, insumo_id, cantidad
    from jsonb_to_recordset(p_ingredientes) as i (insumo_id uuid, cantidad numeric);
end
$$;

-- Borra una receta sin horneados. El producto se va con ella si nunca se usó.
create function public.borrar_receta(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  v_producto_id uuid;
begin
  delete from public.recetas where id = p_id returning producto_id into v_producto_id;
  delete from public.productos p
  where p.id = v_producto_id
    and not exists (select 1 from public.movimientos where producto_id = p.id)
    and not exists (select 1 from public.venta_lineas where producto_id = p.id);
end
$$;

-- Anota el horneado, la salida de cada insumo y la entrada del producto.
-- No exige que alcance el stock: el pan ya se hizo, y si un insumo queda bajo
-- cero es porque falta anotar una compra. La app lo avisa antes de guardar.
create function public.registrar_horneado(
  p_id uuid, p_fecha timestamptz, p_receta_id uuid, p_tandas numeric, p_unidades numeric
) returns void
language plpgsql set search_path = ''
as $$
declare
  v_costo numeric;
begin
  select sum(ri.cantidad * p_tandas * i.costo_unitario) into v_costo
  from public.receta_ingredientes ri join public.insumos i on i.id = ri.insumo_id
  where ri.receta_id = p_receta_id;
  if v_costo is null then
    raise exception 'La receta no existe o no tiene insumos';
  end if;

  insert into public.horneados (id, fecha, receta_id, tandas, unidades_producidas, costo_total)
    values (p_id, p_fecha, p_receta_id, p_tandas, p_unidades, round(v_costo));

  insert into public.movimientos (fecha, insumo_id, cantidad, motivo, horneado_id)
    select p_fecha, insumo_id, -cantidad * p_tandas, 'horneado', p_id
    from public.receta_ingredientes where receta_id = p_receta_id;

  -- Si se quemó todo salen 0 unidades: se gastan los insumos y no entra nada.
  insert into public.movimientos (fecha, producto_id, cantidad, motivo, horneado_id)
    select p_fecha, producto_id, p_unidades, 'horneado', p_id
    from public.recetas where id = p_receta_id and p_unidades > 0;
end
$$;

revoke all on function public.guardar_receta(uuid, text, integer, numeric, text, jsonb) from public, anon;
revoke all on function public.borrar_receta(uuid) from public, anon;
revoke all on function public.registrar_horneado(uuid, timestamptz, uuid, numeric, numeric) from public, anon;
grant execute on function public.guardar_receta(uuid, text, integer, numeric, text, jsonb) to authenticated;
grant execute on function public.borrar_receta(uuid) to authenticated;
grant execute on function public.registrar_horneado(uuid, timestamptz, uuid, numeric, numeric) to authenticated;

commit;
