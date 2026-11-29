-- Entradas de mercancía, ajustes y revalorización. Solo admin. Cada una escribe su movimiento.

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.require_staff() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

/* Marca la transacción para que el trigger de stock no duplique el movimiento. */
create or replace function public.begin_inventory_op() returns void
language sql volatile set search_path = public as $$
  select set_config('app.inventory_op', 'on', true);
$$;

/* Costo promedio ponderado: igual a weightedAverageCost en TypeScript. */
create or replace function public.weighted_average_cost(p_stock int, p_cost numeric, p_qty int, p_unit numeric) returns numeric
language sql immutable as $$
  select round(case when p_stock <= 0 or p_cost is null then p_unit
                    else (p_stock * p_cost + p_qty * p_unit) / (p_stock + p_qty) end, 4)
$$;

create or replace function public.inventory_entry(payload jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_purchase uuid;
  v_item jsonb;
  v_variant uuid;
  v_qty int;
  v_unit numeric;
  v_stock int;
  v_cost numeric;
begin
  perform public.require_admin();
  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 then
    raise exception 'empty_entry';
  end if;

  insert into public.purchases (proveedor, fecha, nota, idempotency_key, user_id)
  values (
    nullif(trim(payload->>'proveedor'), ''),
    coalesce((payload->>'fecha')::date, (now() at time zone 'America/Bogota')::date),
    nullif(trim(payload->>'nota'), ''),
    (payload->>'idempotency_key')::uuid,
    auth.uid()
  )
  on conflict (idempotency_key) do nothing
  returning id into v_purchase;

  if v_purchase is null then
    select id into v_purchase from public.purchases where idempotency_key = (payload->>'idempotency_key')::uuid;
    return v_purchase;
  end if;

  perform public.begin_inventory_op();
  for v_item in select * from jsonb_array_elements(payload->'items') loop
    v_variant := (v_item->>'variant_id')::uuid;
    v_qty := (v_item->>'cantidad')::int;
    v_unit := (v_item->>'costo_unitario')::numeric;
    if v_qty is null or v_qty <= 0 then raise exception 'invalid_qty'; end if;
    if v_unit is null or v_unit < 0 then raise exception 'invalid_cost'; end if;

    select stock into v_stock from public.product_variants where id = v_variant for update;
    if not found then raise exception 'variant_not_found'; end if;
    select costo_promedio into v_cost from public.variant_costs where variant_id = v_variant for update;

    insert into public.variant_costs (variant_id, costo_promedio, actualizado_at)
    values (v_variant, public.weighted_average_cost(v_stock, v_cost, v_qty, v_unit), now())
    on conflict (variant_id) do update set costo_promedio = excluded.costo_promedio, actualizado_at = now();

    update public.product_variants set stock = stock + v_qty where id = v_variant;
    insert into public.purchase_items (purchase_id, variant_id, cantidad, costo_unitario) values (v_purchase, v_variant, v_qty, v_unit);
    insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, ref_tipo, ref_id, user_id, stock_resultante)
    values (v_variant, 'entrada', v_qty, v_unit, 'compra', v_purchase, auth.uid(), v_stock + v_qty);
  end loop;
  return v_purchase;
end $$;

create or replace function public.inventory_adjust(p_variant uuid, p_cantidad int, p_motivo text, p_tipo text default 'ajuste') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  perform public.require_admin();
  if p_cantidad is null or p_cantidad = 0 then raise exception 'invalid_qty'; end if;
  if nullif(trim(p_motivo), '') is null then raise exception 'reason_required'; end if;
  if p_tipo not in ('ajuste', 'inicial') then raise exception 'invalid_type'; end if;

  select stock into v_stock from public.product_variants where id = p_variant for update;
  if not found then raise exception 'variant_not_found'; end if;
  if v_stock + p_cantidad < 0 then
    return jsonb_build_object('ok', false, 'error', 'negative_stock', 'stock', v_stock);
  end if;

  perform public.begin_inventory_op();
  update public.product_variants set stock = stock + p_cantidad where id = p_variant;
  insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, motivo, user_id, stock_resultante)
  values (p_variant, p_tipo::public.movement_type, p_cantidad,
          (select costo_promedio from public.variant_costs where variant_id = p_variant),
          trim(p_motivo), auth.uid(), v_stock + p_cantidad);
  return jsonb_build_object('ok', true, 'stock', v_stock + p_cantidad);
end $$;

create or replace function public.inventory_revalue(p_variant uuid, p_costo numeric, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  perform public.require_admin();
  if p_costo is null or p_costo < 0 then raise exception 'invalid_cost'; end if;
  if nullif(trim(p_motivo), '') is null then raise exception 'reason_required'; end if;
  select stock into v_stock from public.product_variants where id = p_variant for update;
  if not found then raise exception 'variant_not_found'; end if;

  insert into public.variant_costs (variant_id, costo_promedio, actualizado_at)
  values (p_variant, round(p_costo, 4), now())
  on conflict (variant_id) do update set costo_promedio = excluded.costo_promedio, actualizado_at = now();
  insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, motivo, user_id, stock_resultante)
  values (p_variant, 'ajuste', 0, round(p_costo, 4), trim(p_motivo), auth.uid(), v_stock);
end $$;

revoke execute on function public.inventory_entry(jsonb) from public, anon;
revoke execute on function public.inventory_adjust(uuid, int, text, text) from public, anon;
revoke execute on function public.inventory_revalue(uuid, numeric, text) from public, anon;
revoke execute on function public.begin_inventory_op() from public, anon, authenticated;
grant execute on function public.inventory_entry(jsonb) to authenticated;
grant execute on function public.inventory_adjust(uuid, int, text, text) to authenticated;
grant execute on function public.inventory_revalue(uuid, numeric, text) to authenticated;
