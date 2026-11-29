-- La tienda siempre tiene su fila de ajustes (sin ella, "Guardar ajustes" no tendría qué actualizar).
insert into public.store_settings (id) values (1) on conflict (id) do nothing;
