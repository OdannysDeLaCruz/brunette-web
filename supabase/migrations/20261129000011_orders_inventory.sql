-- Pedidos online integrados al inventario (movimientos con costo) y a la caja (al entregar).

alter table public.orders
  add column medio_pago text check (medio_pago in ('efectivo', 'nequi', 'daviplata')),
  add column entregado_at timestamptz,
  add column cash_session_id uuid references public.cash_sessions(id);
create index orders_cash_session_idx on public.orders(cash_session_id);
create index orders_entregado_idx on public.orders(entregado_at) where estado = 'entregado';

alter table public.order_items add column costo_unitario numeric(14,4);

-- Pedidos entregados antes de esta versión: sin medio de pago ni costo; su fecha de entrega es la última actualización
update public.orders set entregado_at = updated_at where estado = 'entregado' and entregado_at is null;

drop function public.set_order_status(uuid, public.order_status, boolean);

create or replace function public.set_order_status(
  p_order uuid,
  p_status public.order_status,
  p_force boolean default false,
  p_medio_pago text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_current public.order_status;
  v_shortages jsonb;
  v_session uuid;
  r record;
  v_take int;
  v_stock int;
  v_cost numeric;
begin
  if not (public.is_admin() or coalesce(auth.jwt()->>'role', '') = 'service_role') then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select estado into v_current from public.orders where id = p_order for update;
  if v_current is null then
    raise exception 'order not found';
  end if;

  if not (
    (v_current = 'nuevo' and p_status in ('confirmado', 'cancelado')) or
    (v_current = 'confirmado' and p_status in ('entregado', 'cancelado'))
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_transition', 'shortages', '[]'::jsonb);
  end if;

  if p_status = 'entregado' and (p_medio_pago is null or p_medio_pago not in ('efectivo', 'nequi', 'daviplata')) then
    return jsonb_build_object('ok', false, 'error', 'payment_required', 'shortages', '[]'::jsonb);
  end if;

  -- mismo orden de bloqueo que el POS: primero la caja (solo al entregar), luego las variantes por id
  if p_status = 'entregado' then
    v_session := public.open_cash_session(true);
  end if;
  perform 1 from public.product_variants v
    where v.id in (select variant_id from public.order_items where order_id = p_order and variant_id is not null)
    order by v.id for update;
  perform public.begin_inventory_op();

  if p_status = 'confirmado' then
    select coalesce(jsonb_agg(jsonb_build_object('variant_id', s.variant_id, 'nombre', s.nombre, 'pedido', s.pedido, 'stock', s.stock)), '[]'::jsonb)
      into v_shortages
    from (
      select oi.variant_id, min(oi.nombre_snapshot || coalesce(' ' || oi.color_snapshot, '')) as nombre,
             sum(oi.cantidad)::int as pedido, coalesce(max(v.stock), 0) as stock
      from public.order_items oi
      left join public.product_variants v on v.id = oi.variant_id
      where oi.order_id = p_order and not oi.bajo_pedido
      group by oi.variant_id
      having sum(oi.cantidad) > coalesce(max(v.stock), 0)
    ) s;

    if jsonb_array_length(v_shortages) > 0 and not p_force then
      return jsonb_build_object('ok', false, 'error', 'shortage', 'shortages', v_shortages);
    end if;

    -- descontar ítem por ítem lo que realmente hay (con p_force puede quedar en 0, nunca negativo)
    for r in select oi.id, oi.variant_id, oi.cantidad, oi.precio_unitario from public.order_items oi
             where oi.order_id = p_order and not oi.bajo_pedido and oi.variant_id is not null order by oi.variant_id loop
      select least(stock, r.cantidad), stock into v_take, v_stock from public.product_variants where id = r.variant_id;
      v_take := coalesce(v_take, 0);
      select costo_promedio into v_cost from public.variant_costs where variant_id = r.variant_id;
      update public.order_items set cantidad_descontada = v_take, costo_unitario = v_cost where id = r.id;
      if v_take > 0 then
        update public.product_variants set stock = stock - v_take where id = r.variant_id;
        insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, user_id, stock_resultante)
        values (r.variant_id, 'venta_online', -v_take, v_cost, r.precio_unitario, 'pedido', p_order, auth.uid(), v_stock - v_take);
      end if;
    end loop;
  end if;

  if p_status = 'cancelado' and v_current = 'confirmado' then
    for r in select oi.id, oi.variant_id, oi.cantidad_descontada, oi.costo_unitario, oi.precio_unitario from public.order_items oi
             where oi.order_id = p_order and oi.variant_id is not null and oi.cantidad_descontada > 0 order by oi.variant_id loop
      update public.product_variants set stock = stock + r.cantidad_descontada where id = r.variant_id returning stock into v_stock;
      insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, user_id, stock_resultante)
      values (r.variant_id, 'anulacion_online', r.cantidad_descontada, r.costo_unitario, r.precio_unitario, 'pedido', p_order, auth.uid(), v_stock);
    end loop;
    update public.order_items set cantidad_descontada = 0 where order_id = p_order;
  end if;

  if p_status = 'entregado' then
    -- lo que no salió al confirmar (bajo pedido o confirmado "igual") sale ahora; si no alcanza, no se entrega
    select coalesce(jsonb_agg(jsonb_build_object('variant_id', s.variant_id, 'nombre', s.nombre, 'pedido', s.pendiente, 'stock', s.stock)), '[]'::jsonb)
      into v_shortages
    from (
      select oi.variant_id, min(oi.nombre_snapshot || coalesce(' ' || oi.color_snapshot, '')) as nombre,
             sum(oi.cantidad - oi.cantidad_descontada)::int as pendiente, coalesce(max(v.stock), 0) as stock
      from public.order_items oi
      left join public.product_variants v on v.id = oi.variant_id
      where oi.order_id = p_order and oi.variant_id is not null and oi.cantidad > oi.cantidad_descontada
      group by oi.variant_id
      having sum(oi.cantidad - oi.cantidad_descontada) > coalesce(max(v.stock), 0)
    ) s;
    if jsonb_array_length(v_shortages) > 0 then
      return jsonb_build_object('ok', false, 'error', 'shortage_on_delivery', 'shortages', v_shortages);
    end if;

    for r in select oi.id, oi.variant_id, oi.cantidad, oi.cantidad_descontada, oi.costo_unitario, oi.precio_unitario from public.order_items oi
             where oi.order_id = p_order and oi.variant_id is not null and oi.cantidad > oi.cantidad_descontada order by oi.variant_id loop
      v_take := r.cantidad - r.cantidad_descontada;
      select costo_promedio into v_cost from public.variant_costs where variant_id = r.variant_id;
      update public.product_variants set stock = stock - v_take where id = r.variant_id returning stock into v_stock;
      insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, user_id, stock_resultante)
      values (r.variant_id, 'venta_online', -v_take, v_cost, r.precio_unitario, 'pedido', p_order, auth.uid(), v_stock);
      -- costo de la línea: promedio ponderado de lo que salió al confirmar y lo que sale ahora
      update public.order_items set
        cantidad_descontada = r.cantidad,
        costo_unitario = case
          when r.cantidad_descontada = 0 or r.costo_unitario is null then v_cost
          when v_cost is null then r.costo_unitario
          else round((r.cantidad_descontada * r.costo_unitario + v_take * v_cost) / r.cantidad, 4)
        end
      where id = r.id;
    end loop;

    update public.orders set medio_pago = p_medio_pago, entregado_at = now(), cash_session_id = v_session where id = p_order;
  end if;

  update public.orders set estado = p_status where id = p_order;
  return jsonb_build_object('ok', true, 'shortages', coalesce(v_shortages, '[]'::jsonb));
end $$;
revoke execute on function public.set_order_status(uuid, public.order_status, boolean, text) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, boolean, text) to authenticated, service_role;

/* La caja suma las ventas del POS no anuladas y los pedidos online entregados mientras estaba abierta. */
create or replace function public.cash_totals(p_session uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  s public.cash_sessions;
  v_gasto int;
  v_retiro int;
  v_ef int;
  v_ne int;
  v_da int;
begin
  select * into s from public.cash_sessions where id = p_session;
  if not found then return null; end if;
  select coalesce(sum(monto) filter (where tipo = 'gasto'), 0), coalesce(sum(monto) filter (where tipo = 'retiro'), 0)
    into v_gasto, v_retiro from public.cash_movements where cash_session_id = p_session;
  select coalesce(sum(total) filter (where medio = 'efectivo'), 0),
         coalesce(sum(total) filter (where medio = 'nequi'), 0),
         coalesce(sum(total) filter (where medio = 'daviplata'), 0)
    into v_ef, v_ne, v_da
  from (
    select medio_pago as medio, total from public.sales where cash_session_id = p_session and not anulada
    union all
    select medio_pago, subtotal from public.orders where cash_session_id = p_session and estado = 'entregado'
  ) x;
  return jsonb_build_object(
    'id', s.id,
    'abierta_por', (select nombre from public.staff where user_id = s.abierta_por),
    'abierta_at', s.abierta_at,
    'base', s.base_inicial,
    'ventas', jsonb_build_object('efectivo', v_ef, 'nequi', v_ne, 'daviplata', v_da),
    'salidas', jsonb_build_object('gasto', v_gasto, 'retiro', v_retiro),
    'efectivo_esperado', s.base_inicial + v_ef - v_gasto - v_retiro
  );
end $$;
revoke execute on function public.cash_totals(uuid) from public, anon, authenticated;
