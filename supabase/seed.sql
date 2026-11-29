-- Datos de ejemplo para desarrollo (productos ficticios).
insert into public.store_settings (id, nombre_tienda, whatsapp, direccion, horario, maps_url, instagram, razon_social, nit, envio_gratis_modo, envio_gratis_desde, politica_datos)
values (1, 'Tu Marca', '3001234567', 'Calle 16 #9-45, Centro, Valledupar', 'Lun a Sáb 8:00 a.m. – 7:00 p.m.',
        'https://maps.google.com/?q=Valledupar', 'https://instagram.com/', 'Tu Marca S.A.S.', '900.000.000-0', 'threshold', 150000, '')
on conflict (id) do update set nombre_tienda = excluded.nombre_tienda, whatsapp = excluded.whatsapp, direccion = excluded.direccion, horario = excluded.horario, maps_url = excluded.maps_url, instagram = excluded.instagram, razon_social = excluded.razon_social, nit = excluded.nit, envio_gratis_modo = excluded.envio_gratis_modo, envio_gratis_desde = excluded.envio_gratis_desde;

insert into public.color_families (nombre, orden) values
  ('Negro', 1), ('Castaño', 2), ('Rubio', 3), ('Rojizo', 4), ('Ombré', 5), ('Fantasía', 6);

insert into public.categories (nombre, slug, orden) values
  ('Trenzas', 'trenzas', 1), ('Maquillaje', 'maquillaje', 2), ('Cuidado', 'cuidado', 3), ('Accesorios', 'accesorios', 4);

insert into public.products (nombre, slug, category_id, descripcion, peso_g, precio, descuento_pct, descuento_hasta, nuevo, destacado) values
  ('Cabello Jumbo Premium', 'cabello-jumbo-premium', (select id from categories where slug='trenzas'),
   'Fibra suave al tacto, sin picor y fácil de trenzar. Ideal para box braids, knotless y twists. Resistente al agua caliente para sellar puntas.', 165, 18900, null, null, false, true),
  ('Ombré Miel 1B/27', 'ombre-miel-1b-27', (select id from categories where slug='trenzas'),
   'Degradado de negro natural a miel. Perfecto para trenzas con efecto de luz.', 165, 24500, 15, '2026-12-31', true, true),
  ('Trenza Pre-estirada 26"', 'trenza-pre-estirada-26', (select id from categories where slug='trenzas'),
   'Pre-estirada, lista para usar. Ahorra tiempo en el salón.', 150, 21000, null, null, true, false),
  ('Cabello Afro Kinky', 'cabello-afro-kinky', (select id from categories where slug='trenzas'),
   'Textura afro rizada para twists y locs con acabado natural.', 120, 23000, null, null, false, false),
  ('Base Mate Larga Duración', 'base-mate-larga-duracion', (select id from categories where slug='maquillaje'),
   'Cobertura media a alta, acabado mate y hasta 16 horas de duración. Tonos pensados para pieles morenas y negras.', 30, 42000, null, null, true, true),
  ('Labial Líquido Mate', 'labial-liquido-mate', (select id from categories where slug='maquillaje'),
   'No transfiere, color intenso en una sola pasada.', 6, 16900, 10, '2026-12-31', false, false),
  ('Paleta de Sombras Caribe', 'paleta-sombras-caribe', (select id from categories where slug='maquillaje'),
   '12 tonos cálidos entre mates y brillantes.', 90, 38000, null, null, true, false),
  ('Gel Edge Control', 'gel-edge-control', (select id from categories where slug='cuidado'),
   'Fijación fuerte para baby hairs sin dejar residuo blanco.', 100, 15900, null, null, false, true),
  ('Mousse para Trenzas', 'mousse-para-trenzas', (select id from categories where slug='cuidado'),
   'Sella el frizz y da brillo a trenzas recién hechas.', 250, 19900, null, null, false, false),
  ('Aceite de Ricino', 'aceite-de-ricino', (select id from categories where slug='cuidado'),
   'Aceite puro para cuero cabelludo y cejas.', 60, 12900, null, null, false, false),
  ('Anillos para Trenzas', 'anillos-para-trenzas', (select id from categories where slug='accesorios'),
   'Set de 20 anillos y espirales para decorar trenzas.', 40, 9900, null, null, true, false),
  ('Pelo Pesado', 'pelo-pesado', (select id from categories where slug='trenzas'),
   'Cabello a granel que se vende por peso. Mínimo 100 g, en saltos de 50 g.', null, 80, null, null, true, true),
  ('Producto Retirado', 'producto-retirado', (select id from categories where slug='accesorios'),
   'Sin variantes activas: no debe aparecer en la tienda.', 10, 5000, null, null, false, false);

update public.products set unidad = 'gramo', minimo = 100, salto = 50 where slug = 'pelo-pesado';

-- IDs fijos: reiniciar la base local no deja cachés ni carritos con identificadores viejos
update public.products set id = overlay(overlay(md5('product:' || slug) placing '4' from 13) placing '8' from 17)::uuid;

insert into public.product_variants (id, product_id, nombre_color, codigo_color, muestra_hex, familia_color, precio, stock, dias_entrega, orden, oculta, activa)
select overlay(overlay(md5('variant:' || v.slug || ':' || v.orden) placing '4' from 13) placing '8' from 17)::uuid, p.id, v.nombre_color, v.codigo_color, v.hex, v.familia, v.precio, v.stock, v.dias, v.orden, v.oculta, v.activa
from (values
  ('cabello-jumbo-premium', 'Negro natural', '1B', '#1b1512', 'Negro', null::int, 40, null::int, 1, false, true),
  ('cabello-jumbo-premium', 'Miel', '27', '#c27f3d', 'Rubio', 22000, 12, null, 2, false, true),
  ('cabello-jumbo-premium', 'Rubio platino', '613', '#efd9a6', 'Rubio', 22000, 3, null, 3, false, true),
  ('cabello-jumbo-premium', 'Borgoña', 'BUG', '#6d1a2a', 'Rojizo', null, 0, 5, 4, false, true),
  ('ombre-miel-1b-27', 'Ombré miel', '1B/27', '#8a5a2b', 'Ombré', null, 2, null, 1, false, true),
  ('ombre-miel-1b-27', 'Ombré cobre', '1B/350', '#9a4a22', 'Ombré', null, 8, null, 2, false, true),
  ('trenza-pre-estirada-26', 'Negro natural', '1B', '#1b1512', 'Negro', null, 0, 5, 1, false, true),
  ('trenza-pre-estirada-26', 'Castaño', '4', '#4a2c1d', 'Castaño', null, 0, 5, 2, false, true),
  ('cabello-afro-kinky', 'Negro', '1', '#0f0b0a', 'Negro', null, 0, null, 1, false, true),
  ('base-mate-larga-duracion', 'Canela', '320', '#b5835a', null, null, 6, null, 1, false, true),
  ('base-mate-larga-duracion', 'Cacao', '360', '#7a4d32', null, null, 9, null, 2, false, true),
  ('base-mate-larga-duracion', 'Ébano', '390', '#4a2e20', null, null, 0, 7, 3, false, true),
  ('labial-liquido-mate', 'Frambuesa', null, '#b3164f', null, null, 15, null, 1, false, true),
  ('labial-liquido-mate', 'Nude cacao', null, '#8c5a4a', null, null, 7, null, 2, false, true),
  ('paleta-sombras-caribe', null, null, null, null, null, 5, null, 1, true, true),
  ('gel-edge-control', null, null, null, null, null, 30, null, 1, true, true),
  ('mousse-para-trenzas', null, null, null, null, null, 14, null, 1, true, true),
  ('aceite-de-ricino', null, null, null, null, null, 20, null, 1, true, true),
  ('pelo-pesado', 'Negro natural', '1B', '#1b1512', 'Negro', null, 2350, null, 1, false, true),
  ('pelo-pesado', 'Miel', '27', '#c27f3d', 'Rubio', null, 0, 7, 2, false, true),
  ('anillos-para-trenzas', 'Dorado', null, '#d4a937', null, null, 25, null, 1, false, true),
  ('anillos-para-trenzas', 'Plateado', null, '#c0c0c8', null, null, 25, null, 2, false, true),
  ('producto-retirado', null, null, null, null, null, 4, null, 1, true, false)
) as v(slug, nombre_color, codigo_color, hex, familia, precio, stock, dias, orden, oculta, activa)
join public.products p on p.slug = v.slug;

insert into public.banners (titulo, subtitulo, sticker, enlace, orden) values
  ('Ombrés que hablan solos', 'Hasta 20% en colores seleccionados', '★ HASTA -20%', '/categoria/trenzas?descuento=1', 1),
  ('Tu base, tu tono', 'Nuevos tonos para pieles morenas', '¡Nuevo!', '/categoria/maquillaje', 2);

-- Precios especiales del local (POS)
update public.products set precio_peinadora = 15000, precio_mayorista = 13500 where slug = 'cabello-jumbo-premium';
update public.products set precio_peinadora = 20000, precio_mayorista = 18500 where slug = 'ombre-miel-1b-27';
update public.products set precio_peinadora = 70, precio_mayorista = 62 where slug = 'pelo-pesado';

-- Costos promedio de ejemplo (por unidad; Pelo Pesado por gramo). Algunas variantes quedan "sin costo" a propósito.
insert into public.variant_costs (variant_id, costo_promedio)
select v.id, c.costo
from public.product_variants v
join public.products p on p.id = v.product_id
join (values
  ('cabello-jumbo-premium', 1, 9000.0), ('cabello-jumbo-premium', 2, 10500.0), ('cabello-jumbo-premium', 3, 10500.0),
  ('ombre-miel-1b-27', 1, 12000.0), ('ombre-miel-1b-27', 2, 12000.0),
  ('base-mate-larga-duracion', 1, 21000.0), ('base-mate-larga-duracion', 2, 21000.0),
  ('labial-liquido-mate', 1, 7000.0), ('labial-liquido-mate', 2, 7000.0),
  ('gel-edge-control', 1, 7000.0), ('mousse-para-trenzas', 1, 9500.0),
  ('pelo-pesado', 1, 40.5), ('anillos-para-trenzas', 1, 4000.0), ('anillos-para-trenzas', 2, 4000.0)
) as c(slug, orden, costo) on c.slug = p.slug and c.orden = v.orden;

-- El movimiento inicial toma el costo cargado
update public.inventory_movements m set costo_unitario = c.costo_promedio
from public.variant_costs c where c.variant_id = m.variant_id and m.tipo = 'inicial';
