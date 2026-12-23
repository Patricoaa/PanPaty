-- Compras e inventario: anotar una compra completa, corregir el stock y ver
-- cuánto queda de cada insumo.
begin;

-- "Harina" y "harina" son el mismo insumo.
create unique index insumos_nombre_sin_mayusculas on public.insumos (lower(nombre));

-- 'salida' es lo que se usa o se saca a mano sin ser pérdida.
alter table public.movimientos drop constraint movimientos_motivo_check;
alter table public.movimientos add constraint movimientos_motivo_check
  check (motivo in ('compra', 'horneado', 'venta', 'merma', 'salida', 'ajuste'));
alter table public.movimientos add column nota text;

-- ---------- Costo ----------

-- El costo de un insumo es el promedio de lo que queda guardado: cada compra se
-- mezcla con el stock que había ese día. Las salidas y los conteos cambian
-- cuánto hay, pero no lo que costó cada gramo.
--
-- Se recorre la historia completa por fecha en vez de partir del costo actual.
-- Así, borrar una compra o anotar tarde una boleta antigua da lo mismo que si
-- siempre se hubiera anotado bien.
create function privado.costo_promedio(p_insumo_id uuid) returns numeric
language plpgsql stable set search_path = ''
as $$
declare
  paso record;
  stock numeric := 0;
  costo numeric := 0;
begin
  for paso in
    select c.fecha, 0 as orden, sum(l.cantidad) as cantidad, sum(l.costo_total) as pagado
    from public.compra_lineas l join public.compras c on c.id = l.compra_id
    where l.insumo_id = p_insumo_id
    group by c.id
    union all
    select fecha, 1, cantidad, 0
    from public.movimientos
    where insumo_id = p_insumo_id and motivo <> 'compra'
    order by fecha, orden
  loop
    -- Lo recibido gratis (pagado = 0) suma stock y no cambia el costo.
    if paso.pagado > 0 then
      if stock <= 0 or costo = 0 then
        -- Sin stock, o con stock inicial de costo desconocido, no hay qué mezclar.
        costo := paso.pagado / paso.cantidad;
      else
        costo := (stock * costo + paso.pagado) / (stock + paso.cantidad);
      end if;
    end if;
    stock := stock + paso.cantidad;
  end loop;
  return round(costo, 6);
end
$$;

create function privado.actualizar_costo() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.insumos
  set costo_unitario = privado.costo_promedio(id)
  where id in (old.insumo_id, new.insumo_id);
  return null;
end
$$;

create trigger actualizar_costo after insert or update or delete on public.compra_lineas
  for each row execute function privado.actualizar_costo();
create trigger actualizar_costo after insert or update or delete on public.movimientos
  for each row execute function privado.actualizar_costo();

comment on column public.insumos.costo_unitario is
  'Costo promedio de 1 g, 1 ml o 1 unidad de lo que queda. Lo calcula la base de datos.';

-- ---------- Stock ----------

create view public.insumos_con_stock with (security_invoker = true) as
  select i.*, coalesce(m.stock, 0) as stock
  from public.insumos i
  left join (
    select insumo_id, sum(cantidad) as stock from public.movimientos group by insumo_id
  ) m on m.insumo_id = i.id;

revoke all on public.insumos_con_stock from anon, authenticated;
grant select on public.insumos_con_stock to authenticated;

-- ---------- Acciones de la app ----------

-- Guarda la compra, sus líneas y las entradas de inventario, o nada si algo
-- falla. La app elige el id: si reintenta por mala señal, no queda duplicada.
-- p_lineas: [{"insumo_id": "...", "cantidad": 25000, "costo_total": 18000}]
create function public.registrar_compra(
  p_id uuid, p_fecha timestamptz, p_proveedor text, p_lineas jsonb
) returns void
language plpgsql set search_path = ''
as $$
begin
  if coalesce(jsonb_array_length(p_lineas), 0) = 0 then
    raise exception 'La compra no tiene insumos';
  end if;

  insert into public.compras (id, fecha, proveedor, total)
    select p_id, p_fecha, nullif(trim(p_proveedor), ''), sum(costo_total)
    from jsonb_to_recordset(p_lineas) as l (costo_total integer);

  insert into public.compra_lineas (compra_id, insumo_id, cantidad, costo_total)
    select p_id, insumo_id, cantidad, costo_total
    from jsonb_to_recordset(p_lineas) as l (insumo_id uuid, cantidad numeric, costo_total integer);

  insert into public.movimientos (fecha, insumo_id, cantidad, motivo, compra_id)
    select p_fecha, insumo_id, cantidad, 'compra', p_id
    from public.compra_lineas where compra_id = p_id;
end
$$;

-- Deja el stock igual a lo contado, anotando solo la diferencia. Se calcula
-- aquí y no en la app, que puede estar mostrando un stock atrasado.
create function public.ajustar_stock(p_insumo_id uuid, p_contado numeric) returns void
language plpgsql set search_path = ''
as $$
begin
  if p_contado is null or p_contado < 0 then
    raise exception 'La cantidad contada no es válida';
  end if;
  -- Evita que dos conteos a la vez sumen dos veces la diferencia.
  perform 1 from public.insumos where id = p_insumo_id for update;

  insert into public.movimientos (insumo_id, cantidad, motivo)
    select p_insumo_id, p_contado - stock, 'ajuste'
    from public.insumos_con_stock
    where id = p_insumo_id and stock <> p_contado;
end
$$;

revoke all on function privado.costo_promedio(uuid) from public;
grant execute on function privado.costo_promedio(uuid) to authenticated;
revoke all on function public.registrar_compra(uuid, timestamptz, text, jsonb) from public, anon;
revoke all on function public.ajustar_stock(uuid, numeric) from public, anon;
grant execute on function public.registrar_compra(uuid, timestamptz, text, jsonb) to authenticated;
grant execute on function public.ajustar_stock(uuid, numeric) to authenticated;

commit;
