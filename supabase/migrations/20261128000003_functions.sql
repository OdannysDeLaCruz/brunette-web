-- create_order: inserta pedido + ítems en una transacción, idempotente por idempotency_key.
-- Solo la usa el servidor (service role). Precios y disponibilidad ya vienen validados por el servidor.
create or replace function public.create_order(payload jsonb)
returns table (codigo text, token text)
language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
begin
  insert into public.orders (idempotency_key, nombre, celular, tipo_entrega, direccion, barrio, municipio, notas, subtotal, envio_gratis, acepto_datos_at)
  values (
    payload->>'idempotency_key',
    payload->>'nombre',
    payload->>'celular',
    (payload->>'tipo_entrega')::public.delivery_type,
    nullif(payload->>'direccion', ''),
    nullif(payload->>'barrio', ''),
    nullif(payload->>'municipio', ''),
    nullif(payload->>'notas', ''),
    (payload->>'subtotal')::int,
    coalesce((payload->>'envio_gratis')::boolean, false),
    now()
  )
  on conflict (idempotency_key) do nothing
  returning id into v_order_id;

  if v_order_id is not null then
    insert into public.order_items (order_id, product_id, variant_id, nombre_snapshot, color_snapshot, precio_unitario, cantidad, bajo_pedido, dias_entrega)
    select v_order_id,
           (i->>'product_id')::uuid,
           (i->>'variant_id')::uuid,
           i->>'nombre',
           nullif(i->>'color', ''),
           (i->>'precio_unitario')::int,
           (i->>'cantidad')::int,
           coalesce((i->>'bajo_pedido')::boolean, false),
           nullif(i->>'dias_entrega', '')::int
    from jsonb_array_elements(payload->'items') as i;
  end if;

  return query select o.codigo, o.token from public.orders o where o.idempotency_key = payload->>'idempotency_key';
end $$;
revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

-- set_order_status: cambia estado y mueve stock de forma atómica.
create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_current public.order_status;
  v_shortages jsonb;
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

  if p_status = 'confirmado' then
    -- bloquear variantes involucradas
    perform 1 from public.product_variants v
      where v.id in (select variant_id from public.order_items where order_id = p_order and not bajo_pedido)
      for update;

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
    declare
      r record;
      v_take int;
    begin
      for r in select oi.id, oi.variant_id, oi.cantidad from public.order_items oi
               where oi.order_id = p_order and not oi.bajo_pedido and oi.variant_id is not null loop
        select least(stock, r.cantidad) into v_take from public.product_variants where id = r.variant_id;
        v_take := coalesce(v_take, 0);
        update public.product_variants set stock = stock - v_take where id = r.variant_id;
        update public.order_items set cantidad_descontada = v_take where id = r.id;
      end loop;
    end;
  end if;

  if p_status = 'cancelado' and v_current = 'confirmado' then
    update public.product_variants v set stock = v.stock + x.qty
    from (select variant_id, sum(cantidad_descontada)::int as qty from public.order_items
          where order_id = p_order and variant_id is not null group by variant_id) x
    where v.id = x.variant_id;
    update public.order_items set cantidad_descontada = 0 where order_id = p_order;
  end if;

  update public.orders set estado = p_status where id = p_order;
  return jsonb_build_object('ok', true, 'shortages', coalesce(v_shortages, '[]'::jsonb));
end $$;
revoke execute on function public.set_order_status(uuid, public.order_status, boolean) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, boolean) to authenticated, service_role;

-- search_products: búsqueda tolerante a tildes y errores leves. Cada palabra debe aparecer
-- (o parecerse) en el nombre, la categoría, los colores o la descripción.
create or replace function public.search_products(q text)
returns setof public.products
language sql stable set search_path = public, extensions as $$
  with words as (
    select w from unnest(regexp_split_to_array(extensions.unaccent(lower(trim(q))), '\s+')) as w where w <> ''
  ),
  docs as (
    select p.*,
      extensions.unaccent(lower(p.nombre)) as n,
      extensions.unaccent(lower(
        p.nombre || ' ' || coalesce(c.nombre, '') || ' ' || p.descripcion || ' ' ||
        coalesce((select string_agg(coalesce(v.codigo_color, '') || ' ' || coalesce(v.nombre_color, ''), ' ')
                  from public.product_variants v where v.product_id = p.id and v.activa), '')
      )) as doc
    from public.products p
    left join public.categories c on c.id = p.category_id
    where p.activo and exists (select 1 from public.product_variants v where v.product_id = p.id and v.activa)
  )
  select d.id, d.nombre, d.slug, d.category_id, d.descripcion, d.peso_g, d.precio, d.descuento_pct,
         d.descuento_desde, d.descuento_hasta, d.nuevo, d.destacado, d.activo, d.created_at, d.updated_at
  from docs d
  where exists (select 1 from words)
    and not exists (
      select 1 from words
      where not (d.doc like '%' || w || '%' or extensions.word_similarity(w, d.doc) >= 0.5)
    )
  order by extensions.similarity(d.n, extensions.unaccent(lower(q))) desc, d.nombre
  limit 60
$$;
grant execute on function public.search_products(text) to anon, authenticated;
