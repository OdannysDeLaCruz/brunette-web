-- Inventario: costo promedio por variante, movimientos (kardex), compras y precios especiales.

-- Precios del local para peinadoras y mayoristas: en tabla aparte para que el público no los vea (solo admin y vendedoras).
create table public.product_special_prices (
  product_id uuid primary key references public.products(id) on delete cascade,
  precio_peinadora int check (precio_peinadora is null or precio_peinadora >= 0),
  precio_mayorista int check (precio_mayorista is null or precio_mayorista >= 0)
);

alter table public.store_settings
  add column tope_descuento_vendedor int not null default 20 check (tope_descuento_vendedor between 0 and 90);

create type public.movement_type as enum ('entrada', 'inicial', 'venta_local', 'anulacion_local', 'venta_online', 'anulacion_online', 'ajuste');

-- Aparte de product_variants para que RLS lo oculte de anon y vendedoras
create table public.variant_costs (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  costo_promedio numeric(14,4) not null check (costo_promedio >= 0),
  actualizado_at timestamptz not null default now()
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  proveedor text,
  fecha date not null default (now() at time zone 'America/Bogota')::date,
  nota text,
  idempotency_key uuid unique,
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id),
  cantidad int not null check (cantidad > 0),
  costo_unitario numeric(14,4) not null check (costo_unitario >= 0)
);
create index purchase_items_purchase_idx on public.purchase_items(purchase_id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  tipo public.movement_type not null,
  cantidad int not null,
  costo_unitario numeric(14,4),
  precio_unitario numeric(12,2),
  ref_tipo text,
  ref_id uuid,
  motivo text,
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  stock_resultante int not null check (stock_resultante >= 0)
);
create index inventory_movements_variant_idx on public.inventory_movements(variant_id, created_at);
create index inventory_movements_ref_idx on public.inventory_movements(ref_tipo, ref_id);

-- Stock actual como movimiento inicial sin costo
insert into public.inventory_movements (variant_id, tipo, cantidad, stock_resultante, motivo, created_at)
select id, 'inicial', stock, stock, 'stock al activar el inventario', created_at from public.product_variants where stock > 0;

/*
 Red de seguridad: todo cambio de stock deja un movimiento.
 Las funciones de inventario marcan la transacción con app.inventory_op = 'on' y escriben su propio movimiento;
 cualquier otro cambio (formulario de producto, edición rápida) queda como 'inicial' o 'ajuste'.
*/
create or replace function public.variant_stock_movement() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_diff int;
begin
  if coalesce(current_setting('app.inventory_op', true), '') = 'on' then
    return new;
  end if;
  v_diff := new.stock - case when tg_op = 'INSERT' then 0 else old.stock end;
  if v_diff = 0 then
    return new;
  end if;
  insert into public.inventory_movements (variant_id, tipo, cantidad, costo_unitario, motivo, user_id, stock_resultante)
  values (
    new.id,
    case when tg_op = 'INSERT' then 'inicial'::public.movement_type else 'ajuste'::public.movement_type end,
    v_diff,
    (select costo_promedio from public.variant_costs where variant_id = new.id),
    case when tg_op = 'INSERT' then 'stock inicial' else 'edición directa' end,
    auth.uid(),
    new.stock
  );
  return new;
end $$;

create trigger product_variants_stock_movement
after insert or update of stock on public.product_variants
for each row execute function public.variant_stock_movement();

alter table public.product_special_prices enable row level security;
create policy special_prices_staff_read on public.product_special_prices for select to authenticated using (public.is_staff());
create policy special_prices_admin on public.product_special_prices for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.variant_costs enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.inventory_movements enable row level security;

create policy variant_costs_admin on public.variant_costs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy purchases_admin on public.purchases for select to authenticated using (public.is_admin());
create policy purchase_items_admin on public.purchase_items for select to authenticated using (public.is_admin());
create policy inventory_movements_admin on public.inventory_movements for select to authenticated using (public.is_admin());
