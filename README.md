# Tienda de belleza — Pop Caribe

Tienda online móvil para cabello de trenzas, maquillaje y cuidado. Las clientas arman el carrito y **piden por WhatsApp** (sin pasarela de pago). Incluye admin propio en `/admin` y un **POS** para vender en el local (`/pos`) con el mismo inventario, caja diaria, costos y reportes.

- **Stack:** Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, Storage) · Tailwind CSS 4 · Vercel
- **Diseño:** `docs/superpowers/specs/2026-11-28-tienda-belleza-design.md`
- **Plan de construcción:** `docs/superpowers/plans/2026-11-28-tienda-belleza.md`
- **POS, inventario, caja y reportes:** diseño `docs/superpowers/specs/2026-11-29-pos-inventario-design.md` · plan `docs/superpowers/plans/2026-11-29-pos-inventario.md`

---

## 1. Correr en tu computador

Requisitos: Node 20+, pnpm, Docker (para Supabase local).

```bash
pnpm install
pnpm exec supabase start          # levanta Postgres, Auth y Storage locales y aplica migraciones + seed
cp .env.example .env.local        # y pega las llaves que imprime `supabase status`
pnpm admin:create tu@correo.com   # crea tu usuario admin (te pide la contraseña)
pnpm dev:users                    # opcional: admin y vendedora de prueba de .env.dev-admin (solo local)
pnpm dev                          # http://localhost:3000  ·  admin en /admin
```

Datos de ejemplo: `supabase/seed.sql` (productos ficticios, con costos y precios de peinadora/mayorista de ejemplo).

Para `pnpm dev:users`, crea `.env.dev-admin` (no se sube a git) con `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SELLER_EMAIL` y `SELLER_PASSWORD`. Es solo para la base local.

## 2. Publicar (Supabase + Vercel)

### Supabase (base de datos)
1. Crea un proyecto en [supabase.com](https://supabase.com) (región: São Paulo o la más cercana).
2. En tu computador, enlázalo y sube el esquema:
   ```bash
   pnpm exec supabase link --project-ref TU_PROJECT_REF
   pnpm exec supabase db push
   ```
   Esto crea tablas, seguridad (RLS), funciones y el bucket de fotos `catalogo`. **No** sube el seed: tu catálogo real lo cargas desde el admin o por CSV.
3. Crea tu usuario admin:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://TU_PROJECT_REF.supabase.co SUPABASE_SERVICE_ROLE_KEY=... pnpm admin:create tu@correo.com
   ```
4. En Supabase → Authentication → Providers, deja solo **Email** y desactiva “Allow new users to sign up” (el admin no tiene registro público).

### Vercel (la página)
1. Sube este repositorio a GitHub e impórtalo en [vercel.com](https://vercel.com).
2. Variables de entorno (Settings → Environment Variables):

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://TU_PROJECT_REF.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key de Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key (¡secreta! solo en Vercel) |
   | `NEXT_PUBLIC_SITE_URL` | `https://tudominio.com` |

3. Deploy. Luego conecta tu dominio en Vercel → Domains.
4. Entra a `https://tudominio.com/admin` → **Ajustes** y completa WhatsApp, dirección, horario, redes, datos legales, domicilio gratis, la política de datos y el **tope de descuento para vendedoras**.
5. En **Equipo** crea a las vendedoras (nombre, correo y contraseña inicial). Entran por el mismo `/admin/login` y van directo al POS.

## 3. Pruebas

```bash
pnpm test        # unitarias (lógica de precios, carrito, formularios…)
pnpm test:db     # integración contra Supabase local (OJO: reinicia la base local)
pnpm test:e2e    # recorridos completos: compra online y venta en el POS con caja
pnpm lint
```

## 4. Cómo funciona (resumen)

- **Precios:** una sola regla en `src/lib/domain/pricing.ts` (precio del color o del producto × descuento vigente, redondeado a la centena). El servidor recalcula todo antes de crear el pedido.
- **Stock:** no se puede pedir más de lo que hay. Agotado + “días de entrega” = bajo pedido. El stock se descuenta al **confirmar** el pedido en el admin y se devuelve si se cancela. Lo que no salió al confirmar (bajo pedido) sale al **entregar**; si no hay stock, el admin primero registra la mercancía.
- **Un solo inventario:** la tienda y el POS descuentan del mismo stock. Cada cambio queda como un movimiento (kardex) en **Inventario → producto**: entradas, ventas, anulaciones y ajustes, con quién y cuándo.
- **Costos (costo promedio):** cada entrada de mercancía recalcula el costo: `(stock × costo + cantidad × costo nuevo) ÷ (stock + cantidad)`. Las ventas copian el costo vigente, así la ganancia de ventas pasadas no cambia cuando llega mercancía a otro precio. En Pelo Pesado el costo es por gramo.
- **Registrar compras:** usa **Inventario → Entrada de mercancía** (a mano o con CSV de entradas). El CSV de catálogo también trae `costo`, pero ahí el costo se *reemplaza* (revalorización) y el stock queda como ajuste: úsalo para cargar o corregir, no para compras.
- **Roles:** la **administradora** ve todo. La **vendedora** solo entra al POS y a la caja del día: no ve costos, ganancias ni reportes, no anula ventas y su descuento tiene tope (Ajustes). Desactivarla en **Equipo** la saca de inmediato.
- **POS (`/pos`, pensado para celular):** buscar producto, elegir color y cantidad (o gramos), tipo de cliente (público, peinadora o mayorista, con su precio), descuento, medio de pago (efectivo, Nequi, Daviplata) y cobrar. Da un número `V1001…` y un resumen para enviar por WhatsApp.
- **Caja diaria:** se abre con la base en efectivo; las ventas del POS y los pedidos online entregados mientras está abierta suman a la caja. Gastos y retiros salen con motivo. Al cerrar se cuenta el efectivo y queda la diferencia. La administradora puede corregir un cierre en **Caja**.
- **Reportes:** ventas, base (costo recuperado), ganancia, margen, descuentos, pérdidas de inventario, gastos y ganancia neta, por día o mes, por canal y tipo de cliente, más vendidos, y exportación a CSV para Excel. El domicilio no entra (lo cobra el domiciliario).
- **Pedido:** se guarda con un código (`A1001…`) y se abre WhatsApp con el mensaje armado. La página de confirmación usa un enlace secreto y nunca muestra datos personales.
- **Catálogo por CSV:** Admin → Importar CSV. Exporta, edita y vuelve a importar. Nada se borra al importar.
- **Colores de marca:** cambia la paleta en `src/app/globals.css` (bloque `@theme`). El logo provisional está en `src/components/tienda/Logo.tsx`.

## 5. Pendiente por entregar (contenido)

- [ ] Logo (SVG o PNG) y colores de marca definitivos
- [ ] Número de WhatsApp, dirección, horario, redes
- [ ] Razón social, NIT y texto de la política de tratamiento de datos (Ley 1581)
- [ ] Fotos reales de productos (idealmente una por color)
- [ ] Catálogo inicial en CSV (usa la plantilla del admin)
- [ ] Banners del home
- [ ] Costos de compra actuales (CSV de catálogo, columna `costo`)
- [ ] Precios de peinadora y mayorista (CSV de catálogo o formulario de producto)
- [ ] Lista de vendedoras (nombre y correo) y el tope de descuento si no es 20%
