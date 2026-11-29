-- Ventas del local (POS). Todo pasa por funciones: la vendedora no lee estas tablas ni recibe costos.

create sequence public.sale_number_seq start 1001;

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default 'V' || nextval('public.sale_number_seq'),
  idempotency_key uuid not null unique,
  cash_session_id uuid not null references public.cash_sessions(id),
  user_id uuid not null references auth.users on delete restrict,
  tipo_cliente text not null check (tipo_cliente in ('publico', 'peinadora', 'mayorista')),
  medio_pago text not null check (medio_pago in ('efectivo', 'nequi', 'daviplata')),
  total int not null check (total >= 0),
  costo_total int,
  descuento_total int not null default 0,
  anulada boolean not null default false,
  anulada_por uuid references auth.users on delete set null,
  anulada_at timestamptz,
  motivo_anulacion text,
  created_at timestamptz not null default now()
);
create index sales_session_idx on public.sales (cash_session_id);
create index sales_created_idx on public.sales (created_at);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id),
  product_id uuid not null references public.products(id),
  nombre_snapshot text not null,
  color_snapshot text,
  unidad text not null check (unidad in ('unidad', 'gramo')),
  cantidad int not null check (cantidad > 0),
  precio_lista numeric(12,2) not null,
  precio_unitario numeric(12,2) not null check (precio_unitario >= 0),
  total int not null,
  costo_unitario numeric(14,4),
  costo_total int
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_variant_idx on public.sale_items (variant_id);

alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
create policy sales_admin on public.sales for select to authenticated using (public.is_admin());
create policy sale_items_admin on public.sale_items for select to authenticated using (public.is_admin());

/* Precio público vigente: igual a variantPrice en TypeScript (descuento por fecha de Bogotá; por gramo sin redondear a la centena). */
create or replace function public.public_price(p public.products, v_precio int) returns numeric
language sql stable as $$
  select case
    when coalesce(p.descuento_pct, 0) <= 0
      or (p.descuento_desde is not null and (now() at time zone 'America/Bogota')::date < p.descuento_desde)
      or (p.descuento_hasta is not null and (now() at time zone 'America/Bogota')::date > p.descuento_hasta)
      then coalesce(v_precio, p.precio)::numeric
    when p.unidad = 'gramo' then round(coalesce(v_precio, p.precio) * (1 - p.descuento_pct / 100.0), 2)
    else round(coalesce(v_precio, p.precio) * (1 - p.descuento_pct / 100.0) / 100) * 100
  end
$$;

/* Precio de lista por tipo de cliente: igual a listPrice en TypeScript (los especiales son fijos; vacíos = público). */
create or replace function public.list_price(p public.products, v_precio int, p_tipo text) returns numeric
language sql stable as $$
  select coalesce(
    (select case p_tipo when 'peinadora' then sp.precio_peinadora when 'mayorista' then sp.precio_mayorista end::numeric
     from public.product_special_prices sp where sp.product_id = p.id),
    public.public_price(p, v_precio)
  )
$$;

/* Total de una línea: por gramo, a la centena (igual a lineAmount). */
create or replace function public.line_total(p_precio numeric, p_cantidad int, p_unidad text) returns int
language sql immutable as $$
  select case when p_unidad = 'gramo' then (round(p_precio * p_cantidad / 100) * 100)::int else round(p_precio * p_cantidad)::int end
$$;

/* Lanza un error de negocio que pos_create_sale devuelve como {ok:false,...} tras deshacer todo. */
create or replace function public.pos_fail(p_err jsonb) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = 'pos_error', detail = p_err::text;
end $$;

create or replace function public.pos_sale_result(p_sale uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', true,
    'id', s.id,
    'numero', s.numero,
    'total', s.total,
    'medio_pago', s.medio_pago,
    'tipo_cliente', s.tipo_cliente,
    'created_at', s.created_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nombre', i.nombre_snapshot, 'color', i.color_snapshot, 'unidad', i.unidad, 'cantidad', i.cantidad,
        'precio_lista', i.precio_lista, 'precio_unitario', i.precio_unitario, 'total', i.total
      ) order by i.ctid)
      from public.sale_items i where i.sale_id = s.id
    ), '[]'::jsonb)
  )
  from public.sales s where s.id = p_sale
$$;
revoke execute on function public.pos_sale_result(uuid) from public, anon, authenticated;

create or replace function public.pos_create_sale(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_key uuid := (payload->>'idempotency_key')::uuid;
  v_tipo text := payload->>'tipo_cliente';
  v_medio text := payload->>'medio_pago';
  v_rol text;
  v_cap int;
  v_session uuid;
  v_existing uuid;
  v_sale uuid;
  v_item jsonb;
  v_var public.product_variants;
  v_prod public.products;
  v_qty int;
  v_price numeric;
  v_list numeric;
  v_line int;
  v_cost numeric;
  v_total int := 0;
  v_cost_total int := 0;
  v_discount int := 0;
  v_detail text;
begin
  perform public.require_staff();
  v_rol := public.staff_role();
  if v_tipo not in ('publico', 'peinadora', 'mayorista') then raise exception 'invalid_customer_type'; end if;
  if v_medio not in ('efectivo', 'nequi', 'daviplata') then raise exception 'invalid_payment'; end if;
  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 then raise exception 'empty_sale'; end if;

  -- la caja se bloquea primero: serializa las ventas y el cierre
  v_session := public.open_cash_session(true);
  if v_session is null then return jsonb_build_object('ok', false, 'error', 'no_open_cash'); end if;

  select id into v_existing from public.sales where idempotency_key = v_key;
  if v_existing is not null then return public.pos_sale_result(v_existing); end if;

  select tope_descuento_vendedor into v_cap from public.store_settings where id = 1;

  begin
    -- bloquea las variantes en orden fijo (evita bloqueos cruzados con pedidos online)
    perform 1 from public.product_variants
    where id in (select (x->>'variant_id')::uuid from jsonb_array_elements(payload->'items') x)
    order by id for update;

    insert into public.sales (idempotency_key, cash_session_id, user_id, tipo_cliente, medio_pago, total)
    values (v_key, v_session, auth.uid(), v_tipo, v_medio, 0) returning id into v_sale;

    perform public.begin_inventory_op();
    for v_item in select * from jsonb_array_elements(payload->'items') loop
      v_qty := (v_item->>'cantidad')::int;
      v_price := (v_item->>'precio_unitario')::numeric;
      select * into v_var from public.product_variants where id = (v_item->>'variant_id')::uuid;
      if not found or not v_var.activa then
        perform public.pos_fail(jsonb_build_object('ok', false, 'error', 'not_found', 'variant_id', v_item->>'variant_id'));
      end if;
      select * into v_prod from public.products where id = v_var.product_id;

      if v_qty is null or v_qty < v_prod.minimo or (v_qty - v_prod.minimo) % v_prod.salto <> 0 then
        perform public.pos_fail(jsonb_build_object('ok', false, 'error', 'invalid_qty', 'variant_id', v_var.id));
      end if;
      if v_price is null or v_price < 0 then
        perform public.pos_fail(jsonb_build_object('ok', false, 'error', 'invalid_price', 'variant_id', v_var.id));
      end if;
      if v_var.stock < v_qty then
        perform public.pos_fail(jsonb_build_object('ok', false, 'error', 'no_stock', 'variant_id', v_var.id, 'stock', v_var.stock));
      end if;

      v_list := public.list_price(v_prod, v_var.precio, v_tipo);
      if v_rol <> 'admin' and v_list > 0 and v_price < v_list and round((v_list - v_price) * 100 / v_list, 2) > v_cap then
        perform public.pos_fail(jsonb_build_object('ok', false, 'error', 'discount_cap', 'variant_id', v_var.id, 'tope', v_cap));
      end if;

      v_line := public.line_total(v_price, v_qty, v_prod.unidad);
      select costo_promedio into v_cost from public.variant_costs where variant_id = v_var.id;
      v_total := v_total + v_line;
      v_cost_total := v_cost_total + coalesce(round(v_qty * v_cost)::int, 0);
      v_discount := v_discount + greatest(public.line_total(v_list, v_qty, v_prod.unidad) - v_line, 0);

      insert into public.sale_items (sale_id, variant_id, product_id, nombre_snapshot, color_snapshot, unidad, cantidad, precio_lista, precio_unitario, total, costo_unitario, costo_total)
      values (v_sale, v_var.id, v_prod.id, v_prod.nombre, case when v_var.oculta then null else coalesce(v_var.codigo_color, v_var.nombre_color) end,
              v_prod.unidad, v_qty, v_list, v_price, v_line, v_cost, round(v_qty * v_cost)::int);
      update public.product_variants set stock = stock - v_qty where id = v_var.id;
      insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, user_id, stock_resultante)
      values (v_var.id, 'venta_local', -v_qty, v_cost, v_price, 'venta', v_sale, auth.uid(), v_var.stock - v_qty);
    end loop;

    update public.sales set total = v_total, costo_total = v_cost_total, descuento_total = v_discount where id = v_sale;
  exception when sqlstate 'P0001' then
    get stacked diagnostics v_detail = pg_exception_detail;
    if v_detail is null or v_detail = '' then raise; end if;
    return v_detail::jsonb;
  end;

  return public.pos_sale_result(v_sale);
end $$;

create or replace function public.pos_void_sale(p_sale uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  s public.sales;
  i public.sale_items;
  v_stock int;
begin
  perform public.require_admin();
  if nullif(trim(p_motivo), '') is null then raise exception 'reason_required'; end if;
  select * into s from public.sales where id = p_sale for update;
  if not found then raise exception 'not_found'; end if;
  if s.anulada then raise exception 'already_void'; end if;
  perform public.begin_inventory_op();
  for i in select * from public.sale_items where sale_id = p_sale order by variant_id loop
    update public.product_variants set stock = stock + i.cantidad where id = i.variant_id returning stock into v_stock;
    insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, motivo, user_id, stock_resultante)
    values (i.variant_id, 'anulacion_local', i.cantidad, i.costo_unitario, i.precio_unitario, 'venta', p_sale, trim(p_motivo), auth.uid(), v_stock);
  end loop;
  update public.sales set anulada = true, anulada_por = auth.uid(), anulada_at = now(), motivo_anulacion = trim(p_motivo) where id = p_sale;
end $$;

/* Ventas de la caja abierta, sin costos. */
create or replace function public.pos_today() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'numero', s.numero, 'hora', s.created_at, 'total', s.total, 'medio_pago', s.medio_pago,
      'tipo_cliente', s.tipo_cliente, 'vendedora', st.nombre
    ) order by s.created_at desc)
    from public.sales s left join public.staff st on st.user_id = s.user_id
    where s.cash_session_id = public.open_cash_session() and not s.anulada
  ), '[]'::jsonb);
end $$;

/* Ajuste rápido desde el POS (cuando el producto está en la mano y el sistema dice 0). Solo admin. */
create or replace function public.pos_quick_adjust(p_variant uuid, p_cantidad int, p_motivo text) returns jsonb
language sql security definer set search_path = public as $$
  select public.inventory_adjust(p_variant, p_cantidad, p_motivo)
$$;

/* La caja suma las ventas del POS no anuladas. */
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
  select coalesce(sum(total) filter (where medio_pago = 'efectivo'), 0),
         coalesce(sum(total) filter (where medio_pago = 'nequi'), 0),
         coalesce(sum(total) filter (where medio_pago = 'daviplata'), 0)
    into v_ef, v_ne, v_da from public.sales where cash_session_id = p_session and not anulada;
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

revoke execute on function public.pos_fail(jsonb) from public, anon, authenticated;
revoke execute on function public.pos_create_sale(jsonb) from public, anon;
revoke execute on function public.pos_void_sale(uuid, text) from public, anon;
revoke execute on function public.pos_today() from public, anon;
revoke execute on function public.pos_quick_adjust(uuid, int, text) from public, anon;
grant execute on function public.pos_create_sale(jsonb) to authenticated;
grant execute on function public.pos_void_sale(uuid, text) to authenticated;
grant execute on function public.pos_today() to authenticated;
grant execute on function public.pos_quick_adjust(uuid, int, text) to authenticated;
