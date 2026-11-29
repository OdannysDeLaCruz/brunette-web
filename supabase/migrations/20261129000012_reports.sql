-- Reportes: una vista con cada línea vendida (local no anulada + online entregado) y funciones de resumen. Solo admin.

create or replace view public.sales_lines_v with (security_invoker = true) as
select
  (s.created_at at time zone 'America/Bogota')::date as fecha,
  s.created_at as momento,
  'local'::text as canal,
  s.tipo_cliente,
  s.medio_pago,
  false as fuera_de_caja,
  s.numero,
  s.id as ref_id,
  i.product_id,
  i.variant_id,
  i.nombre_snapshot as producto,
  i.color_snapshot as color,
  i.cantidad,
  i.unidad,
  i.precio_lista,
  i.precio_unitario,
  i.total,
  i.costo_total as costo,
  i.total - i.costo_total as ganancia,
  greatest(public.line_total(i.precio_lista, i.cantidad, i.unidad) - i.total, 0) as descuento,
  st.nombre as vendedora,
  i.id as line_id
from public.sales s
join public.sale_items i on i.sale_id = s.id
left join public.staff st on st.user_id = s.user_id
where not s.anulada
union all
select
  (coalesce(o.entregado_at, o.updated_at) at time zone 'America/Bogota')::date,
  coalesce(o.entregado_at, o.updated_at),
  'online',
  'publico',
  coalesce(o.medio_pago, 'desconocido'),
  o.medio_pago = 'efectivo' and o.cash_session_id is null,
  o.codigo,
  o.id,
  oi.product_id,
  oi.variant_id,
  oi.nombre_snapshot,
  oi.color_snapshot,
  oi.cantidad,
  oi.unidad,
  oi.precio_unitario,
  oi.precio_unitario,
  public.line_total(oi.precio_unitario, oi.cantidad, oi.unidad),
  round(oi.cantidad * oi.costo_unitario)::int,
  public.line_total(oi.precio_unitario, oi.cantidad, oi.unidad) - round(oi.cantidad * oi.costo_unitario)::int,
  0,
  null,
  oi.id
from public.orders o
join public.order_items oi on oi.order_id = o.id
where o.estado = 'entregado';

revoke all on public.sales_lines_v from anon;
grant select on public.sales_lines_v to authenticated;

/* Líneas del rango con los filtros de canal ('todo'|'local'|'online') y tipo de cliente ('todos'|...). */
create or replace function public.report_lines(p_desde date, p_hasta date, p_canal text, p_tipo text)
returns setof public.sales_lines_v
language sql stable security definer set search_path = public as $$
  select * from public.sales_lines_v
  where fecha between p_desde and p_hasta
    and (coalesce(p_canal, 'todo') = 'todo' or canal = p_canal)
    and (coalesce(p_tipo, 'todos') = 'todos' or tipo_cliente = p_tipo)
$$;
revoke execute on function public.report_lines(date, date, text, text) from public, anon, authenticated;

/* Motivos de ajuste que no son pérdidas (correcciones del catálogo). */
create or replace function public.is_loss_reason(p_motivo text) returns boolean
language sql immutable as $$
  select coalesce(p_motivo, '') not in ('ajuste por CSV', 'revalorización por CSV', 'edición directa', 'stock inicial por CSV')
$$;

create or replace function public.report_summary(p_desde date, p_hasta date, p_canal text default 'todo', p_tipo text default 'todos')
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v jsonb;
  v_perdidas int;
  v_gastos int;
  v_anuladas int;
  v_anuladas_cierre int;
begin
  perform public.require_admin();

  select coalesce(sum(-m.cantidad * m.costo_unitario), 0)::int into v_perdidas
  from public.inventory_movements m
  where m.tipo = 'ajuste' and m.cantidad < 0 and public.is_loss_reason(m.motivo)
    and (m.created_at at time zone 'America/Bogota')::date between p_desde and p_hasta;

  select coalesce(sum(monto), 0)::int into v_gastos
  from public.cash_movements
  where tipo = 'gasto' and (created_at at time zone 'America/Bogota')::date between p_desde and p_hasta;

  select count(*), count(*) filter (where c.cerrada_at is not null and s.anulada_at > c.cerrada_at)
    into v_anuladas, v_anuladas_cierre
  from public.sales s join public.cash_sessions c on c.id = s.cash_session_id
  where s.anulada and (s.created_at at time zone 'America/Bogota')::date between p_desde and p_hasta
    and coalesce(p_canal, 'todo') in ('todo', 'local')
    and (coalesce(p_tipo, 'todos') = 'todos' or s.tipo_cliente = p_tipo);

  select jsonb_build_object(
    'ventas', coalesce(sum(total), 0),
    'base', coalesce(sum(costo), 0),
    'ganancia', coalesce(sum(total), 0) - coalesce(sum(costo), 0),
    'n_ventas', count(distinct numero),
    'descuentos', coalesce(sum(descuento), 0),
    'lineas_sin_costo', count(*) filter (where costo is null),
    'por_medio', jsonb_build_object(
      'efectivo', coalesce(sum(total) filter (where medio_pago = 'efectivo'), 0),
      'nequi', coalesce(sum(total) filter (where medio_pago = 'nequi'), 0),
      'daviplata', coalesce(sum(total) filter (where medio_pago = 'daviplata'), 0),
      'desconocido', coalesce(sum(total) filter (where medio_pago = 'desconocido'), 0),
      'fuera_de_caja', coalesce(sum(total) filter (where fuera_de_caja), 0)
    )
  ) into v
  from public.report_lines(p_desde, p_hasta, p_canal, p_tipo);

  return v || jsonb_build_object(
    'margen', case when (v->>'ventas')::int > 0 then round((v->>'ganancia')::numeric * 100 / (v->>'ventas')::int, 1) else 0 end,
    'ticket_promedio', case when (v->>'n_ventas')::int > 0 then round((v->>'ventas')::numeric / (v->>'n_ventas')::int)::int else 0 end,
    'perdidas', v_perdidas,
    'gastos', v_gastos,
    'ganancia_neta', (v->>'ganancia')::int - v_perdidas - v_gastos,
    'anuladas', v_anuladas,
    'anuladas_despues_cierre', v_anuladas_cierre
  );
end $$;

create or replace function public.report_daily(p_desde date, p_hasta date, p_canal text default 'todo', p_tipo text default 'todos')
returns table (fecha date, ventas int, base int, ganancia int, n_ventas int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query
    select l.fecha, sum(l.total)::int, coalesce(sum(l.costo), 0)::int, (sum(l.total) - coalesce(sum(l.costo), 0))::int, count(distinct l.numero)::int
    from public.report_lines(p_desde, p_hasta, p_canal, p_tipo) l
    group by l.fecha order by l.fecha;
end $$;

create or replace function public.report_top(p_desde date, p_hasta date, p_canal text default 'todo', p_tipo text default 'todos', p_por text default 'cantidad', p_limit int default 10)
returns table (variant_id uuid, producto text, color text, unidad text, cantidad int, ingreso int, ganancia int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query
    select l.variant_id, min(l.producto), min(l.color), min(l.unidad), sum(l.cantidad)::int, sum(l.total)::int, (sum(l.total) - coalesce(sum(l.costo), 0))::int
    from public.report_lines(p_desde, p_hasta, p_canal, p_tipo) l
    group by l.variant_id
    order by case p_por when 'ingreso' then sum(l.total) when 'ganancia' then sum(l.total) - coalesce(sum(l.costo), 0) else sum(l.cantidad) end desc, min(l.producto)
    limit greatest(1, least(p_limit, 100));
end $$;

/* Detalle de líneas para exportar (solo admin). */
create or replace function public.report_export_lines(p_desde date, p_hasta date, p_canal text default 'todo', p_tipo text default 'todos')
returns setof public.sales_lines_v
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query select * from public.report_lines(p_desde, p_hasta, p_canal, p_tipo) order by momento, line_id;
end $$;

revoke execute on function public.report_summary(date, date, text, text) from public, anon;
revoke execute on function public.report_daily(date, date, text, text) from public, anon;
revoke execute on function public.report_top(date, date, text, text, text, int) from public, anon;
revoke execute on function public.report_export_lines(date, date, text, text) from public, anon;
grant execute on function public.report_summary(date, date, text, text) to authenticated;
grant execute on function public.report_daily(date, date, text, text) to authenticated;
grant execute on function public.report_top(date, date, text, text, text, int) to authenticated;
grant execute on function public.report_export_lines(date, date, text, text) to authenticated;
