-- Venta por peso: el producto define su unidad, cantidad mínima y salto.
-- unidad = 'gramo' → precio es por gramo, stock y cantidades en gramos.
alter table public.products
  add column unidad text not null default 'unidad' check (unidad in ('unidad', 'gramo')),
  add column minimo int not null default 1 check (minimo > 0),
  add column salto int not null default 1 check (salto > 0);

alter table public.order_items
  add column unidad text not null default 'unidad' check (unidad in ('unidad', 'gramo')),
  -- el precio por gramo con descuento puede tener decimales (p. ej. 69,6)
  alter column precio_unitario type numeric(12, 2);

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
    insert into public.order_items (order_id, product_id, variant_id, nombre_snapshot, color_snapshot, precio_unitario, cantidad, unidad, bajo_pedido, dias_entrega)
    select v_order_id,
           (i->>'product_id')::uuid,
           (i->>'variant_id')::uuid,
           i->>'nombre',
           nullif(i->>'color', ''),
           (i->>'precio_unitario')::numeric,
           (i->>'cantidad')::int,
           coalesce(nullif(i->>'unidad', ''), 'unidad'),
           coalesce((i->>'bajo_pedido')::boolean, false),
           nullif(i->>'dias_entrega', '')::int
    from jsonb_array_elements(payload->'items') as i;
  end if;

  return query select o.codigo, o.token from public.orders o where o.idempotency_key = payload->>'idempotency_key';
end $$;
revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

-- search_products: devolver p.* para no depender de la lista de columnas de products
create or replace function public.search_products(q text)
returns setof public.products
language sql stable set search_path = public, extensions as $$
  with words as (
    select w from unnest(regexp_split_to_array(extensions.unaccent(lower(trim(q))), '\s+')) as w where w <> ''
  ),
  docs as (
    select p.id,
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
  select p.*
  from docs d
  join public.products p on p.id = d.id
  where exists (select 1 from words)
    and not exists (
      select 1 from words
      where not (d.doc like '%' || w || '%' or extensions.word_similarity(w, d.doc) >= 0.5)
    )
  order by extensions.similarity(d.n, extensions.unaccent(lower(q))) desc, p.nombre
  limit 60
$$;
grant execute on function public.search_products(text) to anon, authenticated;
