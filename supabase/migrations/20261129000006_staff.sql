-- Roles: admin y vendedora. Reemplaza la tabla admins.
create table public.staff (
  user_id uuid primary key references auth.users on delete cascade,
  nombre text not null,
  rol text not null check (rol in ('admin', 'vendedor')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.staff (user_id, nombre, rol)
select a.user_id, coalesce(u.email, 'Administrador'), 'admin'
from public.admins a left join auth.users u on u.id = a.user_id;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and rol = 'admin' and activo)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and activo)
$$;

create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.staff where user_id = auth.uid() and activo
$$;

grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.staff_role() to anon, authenticated;

drop policy if exists admins_self on public.admins;
drop table public.admins;

alter table public.staff enable row level security;
create policy staff_self on public.staff for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy staff_admin on public.staff for all to authenticated using (public.is_admin()) with check (public.is_admin());
