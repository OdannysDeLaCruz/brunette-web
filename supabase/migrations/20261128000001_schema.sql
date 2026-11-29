-- Esquema base de la tienda
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.order_status as enum ('nuevo', 'confirmado', 'entregado', 'cancelado');
create type public.delivery_type as enum ('domicilio', 'recogida', 'corregimiento');
create type public.free_delivery_mode as enum ('off', 'always', 'threshold');

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  imagen_url text,
  orden int not null default 0,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.color_families (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  orden int not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  descripcion text not null default '',
  peso_g int check (peso_g is null or peso_g > 0),
  precio int not null check (precio >= 0),
  descuento_pct int check (descuento_pct is null or (descuento_pct >= 0 and descuento_pct <= 90)),
  descuento_desde date,
  descuento_hasta date,
  nuevo boolean not null default false,
  destacado boolean not null default false,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  nombre_color text,
  codigo_color text,
  muestra_hex text,
  muestra_img text,
  familia_color text,
  precio int check (precio is null or precio >= 0),
  stock int not null default 0 check (stock >= 0),
  dias_entrega int check (dias_entrega is null or dias_entrega > 0),
  orden int not null default 0,
  activa boolean not null default true,
  -- variante única de un producto sin colores: no se muestra selector
  oculta boolean not null default false,
  created_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants(product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  url text not null,
  orden int not null default 0
);
create index product_images_product_idx on public.product_images(product_id);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  imagen_url text,
  titulo text not null default '',
  subtitulo text not null default '',
  sticker text,
  enlace text,
  orden int not null default 0,
  activo boolean not null default true,
  desde date,
  hasta date
);

create table public.store_settings (
  id int primary key default 1 check (id = 1),
  nombre_tienda text not null default 'Tu Marca',
  whatsapp text not null default '',
  direccion text not null default '',
  horario text not null default '',
  maps_url text not null default '',
  instagram text not null default '',
  facebook text not null default '',
  tiktok text not null default '',
  razon_social text not null default '',
  nit text not null default '',
  msg_mayoristas text not null default 'Hola, soy peinadora / quiero comprar por mayor. ¿Me dan información?',
  politica_datos text not null default '',
  envio_gratis_modo public.free_delivery_mode not null default 'off',
  envio_gratis_desde int check (envio_gratis_desde is null or envio_gratis_desde > 0)
);

create sequence public.order_code_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('A' || nextval('public.order_code_seq')),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  idempotency_key text not null unique,
  nombre text not null,
  celular text not null,
  tipo_entrega public.delivery_type not null,
  direccion text,
  barrio text,
  municipio text,
  notas text,
  subtotal int not null check (subtotal >= 0),
  envio_gratis boolean not null default false,
  valor_envio int check (valor_envio is null or valor_envio >= 0),
  estado public.order_status not null default 'nuevo',
  nota_interna text,
  acepto_datos_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_estado_idx on public.orders(estado, created_at desc);
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  nombre_snapshot text not null,
  color_snapshot text,
  precio_unitario int not null check (precio_unitario >= 0),
  cantidad int not null check (cantidad > 0),
  bajo_pedido boolean not null default false,
  dias_entrega int,
  -- unidades realmente descontadas del stock al confirmar (para devolverlas al cancelar)
  cantidad_descontada int not null default 0
);
create index order_items_order_idx on public.order_items(order_id);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- Bucket público para fotos del catálogo y banners
insert into storage.buckets (id, name, public) values ('catalogo', 'catalogo', true)
on conflict (id) do nothing;
