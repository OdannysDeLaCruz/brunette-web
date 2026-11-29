-- Caja diaria: una sola abierta a la vez. Las vendedoras la usan solo mediante funciones (sin acceso directo a tablas).

create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  abierta_por uuid not null references auth.users on delete restrict,
  abierta_at timestamptz not null default now(),
  base_inicial int not null check (base_inicial >= 0),
  cerrada_por uuid references auth.users on delete set null,
  cerrada_at timestamptz,
  efectivo_esperado int,
  efectivo_contado int,
  nequi_esperado int,
  nequi_contado int,
  daviplata_esperado int,
  daviplata_contado int,
  diferencia int,
  nota text,
  corregida_por uuid references auth.users on delete set null,
  corregida_at timestamptz
);
create unique index cash_sessions_one_open on public.cash_sessions ((true)) where cerrada_at is null;
create index cash_sessions_opened_idx on public.cash_sessions (abierta_at desc);

create table public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  cash_session_id uuid not null references public.cash_sessions(id) on delete cascade,
  tipo text not null check (tipo in ('gasto', 'retiro')),
  monto int not null check (monto > 0),
  motivo text not null check (length(trim(motivo)) > 0),
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index cash_movements_session_idx on public.cash_movements (cash_session_id);

alter table public.cash_sessions enable row level security;
alter table public.cash_movements enable row level security;
create policy cash_sessions_admin on public.cash_sessions for select to authenticated using (public.is_admin());
create policy cash_movements_admin on public.cash_movements for select to authenticated using (public.is_admin());

/*
 Totales de una caja, sin costos. Interna: la llaman cash_summary y cash_close.
 Las tareas de ventas del POS y de pedidos online la reemplazan para sumar sus ventas.
*/
create or replace function public.cash_totals(p_session uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  s public.cash_sessions;
  v_gasto int;
  v_retiro int;
  v_ef int := 0;
  v_ne int := 0;
  v_da int := 0;
begin
  select * into s from public.cash_sessions where id = p_session;
  if not found then return null; end if;
  select coalesce(sum(monto) filter (where tipo = 'gasto'), 0), coalesce(sum(monto) filter (where tipo = 'retiro'), 0)
    into v_gasto, v_retiro from public.cash_movements where cash_session_id = p_session;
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

create or replace function public.open_cash_session(p_lock boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_lock then
    select id into v_id from public.cash_sessions where cerrada_at is null for update;
  else
    select id into v_id from public.cash_sessions where cerrada_at is null;
  end if;
  return v_id;
end $$;
revoke execute on function public.open_cash_session(boolean) from public, anon, authenticated;

create or replace function public.cash_open(p_base int) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.require_staff();
  if p_base is null or p_base < 0 then raise exception 'invalid_amount'; end if;
  if public.open_cash_session() is not null then raise exception 'already_open'; end if;
  begin
    insert into public.cash_sessions (abierta_por, base_inicial) values (auth.uid(), p_base) returning id into v_id;
  exception when unique_violation then
    raise exception 'already_open';
  end;
  return v_id;
end $$;

create or replace function public.cash_withdraw(p_tipo text, p_monto int, p_motivo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_session uuid;
  v_id uuid;
begin
  perform public.require_staff();
  if p_tipo not in ('gasto', 'retiro') then raise exception 'invalid_type'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'invalid_amount'; end if;
  if nullif(trim(p_motivo), '') is null then raise exception 'reason_required'; end if;
  v_session := public.open_cash_session(true);
  if v_session is null then raise exception 'no_open_cash'; end if;
  insert into public.cash_movements (cash_session_id, tipo, monto, motivo, user_id)
  values (v_session, p_tipo, p_monto, trim(p_motivo), auth.uid()) returning id into v_id;
  return v_id;
end $$;

/* Caja abierta por defecto (cualquier rol); una caja cerrada solo la ve el admin. Sin caja abierta: null. */
create or replace function public.cash_summary(p_session uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  if p_session is null then
    return public.cash_totals(public.open_cash_session());
  end if;
  if not public.is_admin() and p_session is distinct from public.open_cash_session() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.cash_totals(p_session);
end $$;

create or replace function public.cash_close(p_efectivo_contado int, p_nequi int default null, p_daviplata int default null, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_session uuid;
  t jsonb;
  v_esperado int;
begin
  perform public.require_staff();
  if p_efectivo_contado is null or p_efectivo_contado < 0 then raise exception 'invalid_amount'; end if;
  -- bloquea la caja: una venta en curso termina antes, o falla después con no_open_cash
  v_session := public.open_cash_session(true);
  if v_session is null then raise exception 'no_open_cash'; end if;
  t := public.cash_totals(v_session);
  v_esperado := (t->>'efectivo_esperado')::int;
  update public.cash_sessions set
    cerrada_por = auth.uid(),
    cerrada_at = now(),
    efectivo_esperado = v_esperado,
    efectivo_contado = p_efectivo_contado,
    nequi_esperado = (t->'ventas'->>'nequi')::int,
    nequi_contado = p_nequi,
    daviplata_esperado = (t->'ventas'->>'daviplata')::int,
    daviplata_contado = p_daviplata,
    diferencia = p_efectivo_contado - v_esperado,
    nota = nullif(trim(p_nota), '')
  where id = v_session;
  return t || jsonb_build_object('efectivo_contado', p_efectivo_contado, 'diferencia', p_efectivo_contado - v_esperado);
end $$;

create or replace function public.cash_correct(p_session uuid, p_efectivo_contado int, p_nota text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if p_efectivo_contado is null or p_efectivo_contado < 0 then raise exception 'invalid_amount'; end if;
  if nullif(trim(p_nota), '') is null then raise exception 'reason_required'; end if;
  update public.cash_sessions set
    efectivo_contado = p_efectivo_contado,
    diferencia = p_efectivo_contado - efectivo_esperado,
    nota = trim(p_nota),
    corregida_por = auth.uid(),
    corregida_at = now()
  where id = p_session and cerrada_at is not null;
  if not found then raise exception 'not_closed'; end if;
end $$;

revoke execute on function public.cash_open(int) from public, anon;
revoke execute on function public.cash_withdraw(text, int, text) from public, anon;
revoke execute on function public.cash_summary(uuid) from public, anon;
revoke execute on function public.cash_close(int, int, int, text) from public, anon;
revoke execute on function public.cash_correct(uuid, int, text) from public, anon;
grant execute on function public.cash_open(int) to authenticated;
grant execute on function public.cash_withdraw(text, int, text) to authenticated;
grant execute on function public.cash_summary(uuid) to authenticated;
grant execute on function public.cash_close(int, int, int, text) to authenticated;
grant execute on function public.cash_correct(uuid, int, text) to authenticated;
