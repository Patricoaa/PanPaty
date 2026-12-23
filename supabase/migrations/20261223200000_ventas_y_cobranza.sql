-- Ventas y cobranza: anotar una venta completa, recibir pagos de lo que se
-- vendió fiado y ver quién debe.
begin;

-- "Rosa" y "rosa" son la misma persona: así su deuda no queda repartida.
create unique index clientes_nombre_sin_mayusculas on public.clientes (lower(nombre));
create index on public.ventas (cliente_id);

-- Un pago puede cubrir varias ventas: se guarda una fila por cada una, todas
-- con el mismo abono_id.
alter table public.pagos add column abono_id uuid not null default gen_random_uuid();
create unique index pagos_una_vez_por_venta on public.pagos (abono_id, venta_id);

create view public.clientes_con_deuda with (security_invoker = true) as
  select c.*, coalesce(d.deuda, 0)::integer as deuda, d.debe_desde
  from public.clientes c
  left join (
    select v.cliente_id, sum(v.total - coalesce(p.pagado, 0)) as deuda, min(v.fecha) as debe_desde
    from public.ventas v
    left join (
      select venta_id, sum(monto) as pagado from public.pagos group by venta_id
    ) p on p.venta_id = v.id
    where v.total > coalesce(p.pagado, 0)
    group by v.cliente_id
  ) d on d.cliente_id = c.id;

revoke all on public.clientes_con_deuda from anon, authenticated;
grant select on public.clientes_con_deuda to authenticated;

-- ---------- Acciones de la app ----------

-- Guarda la venta, sus líneas, la salida de productos y lo pagado en el
-- momento, o nada si algo falla. La app elige el id: si reintenta por mala
-- señal, no queda duplicada.
-- No exige que alcance el stock: el pan ya se entregó, y si queda bajo cero es
-- porque falta anotar un horneado. La app lo avisa antes de guardar.
-- p_lineas: [{"producto_id": "...", "cantidad": 10, "precio_unitario": 200}]
create function public.registrar_venta(
  p_id uuid, p_fecha timestamptz, p_cliente_id uuid, p_lineas jsonb,
  p_pagado integer, p_medio text
) returns void
language plpgsql set search_path = ''
as $$
declare
  v_total integer;
begin
  if coalesce(jsonb_array_length(p_lineas), 0) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  select sum(round(cantidad * precio_unitario)) into v_total
  from jsonb_to_recordset(p_lineas) as l (cantidad numeric, precio_unitario integer);

  if p_pagado is null or p_pagado < 0 or p_pagado > v_total then
    raise exception 'Lo pagado no es válido';
  end if;
  if p_pagado < v_total and p_cliente_id is null then
    raise exception 'Falta decir quién queda debiendo';
  end if;

  insert into public.ventas (id, fecha, cliente_id, total)
    values (p_id, p_fecha, p_cliente_id, v_total);

  insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario)
    select p_id, producto_id, cantidad, precio_unitario
    from jsonb_to_recordset(p_lineas)
      as l (producto_id uuid, cantidad numeric, precio_unitario integer);

  insert into public.movimientos (fecha, producto_id, cantidad, motivo, venta_id)
    select p_fecha, producto_id, -cantidad, 'venta', p_id
    from public.venta_lineas where venta_id = p_id;

  if p_pagado > 0 then
    insert into public.pagos (fecha, venta_id, monto, medio)
      values (p_fecha, p_id, p_pagado, p_medio);
  end if;
end
$$;

-- Recibe un pago de un cliente y lo reparte entre lo que debe, partiendo por la
-- venta más antigua. Reintentar con el mismo id no lo anota dos veces.
create function public.registrar_pago(
  p_id uuid, p_fecha timestamptz, p_cliente_id uuid, p_monto integer, p_medio text
) returns void
language plpgsql set search_path = ''
as $$
declare
  v_queda integer := p_monto;
  v_parte integer;
  v_venta record;
begin
  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto no es válido';
  end if;
  -- Evita que dos pagos a la vez se descuenten de la misma deuda.
  perform 1 from public.clientes where id = p_cliente_id for update;
  if exists (select 1 from public.pagos where abono_id = p_id) then
    return;
  end if;

  for v_venta in
    select v.id, v.total - coalesce((
      select sum(monto) from public.pagos where venta_id = v.id
    ), 0) as saldo
    from public.ventas v
    where v.cliente_id = p_cliente_id
    order by v.fecha, v.id
  loop
    exit when v_queda = 0;
    v_parte := least(v_queda, v_venta.saldo);
    if v_parte > 0 then
      insert into public.pagos (fecha, venta_id, monto, medio, abono_id)
        values (p_fecha, v_venta.id, v_parte, p_medio, p_id);
      v_queda := v_queda - v_parte;
    end if;
  end loop;

  if v_queda > 0 then
    raise exception 'El pago es mayor que la deuda' using errcode = 'PT409';
  end if;
end
$$;

revoke all on function public.registrar_venta(uuid, timestamptz, uuid, jsonb, integer, text) from public, anon;
revoke all on function public.registrar_pago(uuid, timestamptz, uuid, integer, text) from public, anon;
grant execute on function public.registrar_venta(uuid, timestamptz, uuid, jsonb, integer, text) to authenticated;
grant execute on function public.registrar_pago(uuid, timestamptz, uuid, integer, text) to authenticated;

commit;
