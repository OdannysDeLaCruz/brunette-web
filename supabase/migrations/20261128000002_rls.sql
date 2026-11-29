-- Seguridad: lectura pública del catálogo activo; escritura solo admin; pedidos solo admin/servidor.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.categories enable row level security;
alter table public.color_families enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.banners enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.admins enable row level security;

create policy categories_read on public.categories for select using (activa or public.is_admin());
create policy categories_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy color_families_read on public.color_families for select using (true);
create policy color_families_admin on public.color_families for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy products_read on public.products for select using (activo or public.is_admin());
create policy products_admin on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy variants_read on public.product_variants for select using (
  public.is_admin() or (activa and exists (select 1 from public.products p where p.id = product_id and p.activo))
);
create policy variants_admin on public.product_variants for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy images_read on public.product_images for select using (
  public.is_admin() or exists (select 1 from public.products p where p.id = product_id and p.activo)
);
create policy images_admin on public.product_images for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy banners_read on public.banners for select using (activo or public.is_admin());
create policy banners_admin on public.banners for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy settings_read on public.store_settings for select using (true);
create policy settings_admin on public.store_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Pedidos: sin políticas para anon. Solo admin lee/edita; el servidor crea vía create_order (service role).
create policy orders_admin_read on public.orders for select to authenticated using (public.is_admin());
create policy orders_admin_update on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy order_items_admin_read on public.order_items for select to authenticated using (public.is_admin());

create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

-- Storage: lectura pública del bucket, escritura solo admin
create policy catalogo_read on storage.objects for select using (bucket_id = 'catalogo');
create policy catalogo_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'catalogo' and public.is_admin());
create policy catalogo_admin_update on storage.objects for update to authenticated using (bucket_id = 'catalogo' and public.is_admin());
create policy catalogo_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'catalogo' and public.is_admin());
