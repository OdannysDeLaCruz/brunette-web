# Tienda online de belleza — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** Tienda móvil "Pop Caribe" con pedidos por WhatsApp, entregas (domicilio, recogida y corregimientos) y un admin propio, desplegable en Vercel con Supabase.

**Arquitectura:** Una sola app Next.js (App Router). La tienda vive en `/` y el admin en `/admin`, protegido con Supabase Auth. La lógica de negocio (precios, disponibilidad, domicilio gratis, mensaje de WhatsApp, validación del carrito y plan de importación CSV) está en funciones puras de `src/lib/**`, probadas con Vitest. Las operaciones que deben ser atómicas (crear pedido, cambiar estado con movimiento de stock) son funciones SQL en Supabase. El cliente nunca fija precios: el servidor recalcula todo.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript estricto · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage; `@supabase/ssr`, `@supabase/supabase-js`) · Zustand (carrito persistido) · Zod (validación) · Papaparse (CSV) · Vitest + Testing Library · Playwright (un flujo e2e) · pnpm · Supabase CLI vía `pnpm dlx supabase` (Docker disponible).

**Spec:** `docs/superpowers/specs/2026-11-28-tienda-belleza-design.md` (leerla completa antes de cualquier tarea).

## Restricciones globales

- Moneda COP, formato `$18.900`: punto de miles, sin decimales. Precios finales redondeados a la centena.
- Toda la interfaz en español (Colombia). Mobile-first.
- Zona horaria de negocio: `America/Bogota` (vigencia de descuentos y banners).
- Paleta como tokens CSS en un solo lugar: crema `#fff7ef`, tinta `#1d0f2b`, fucsia `#ff3d7f`, amarillo `#ffe14d`, éxito `#0aa36b`, pasteles `#ffd6e5` `#c9f2e0` `#e3d9ff`. Fuentes: Bricolage Grotesque (títulos, precios, botones; 700–800) y Plus Jakarta Sans (texto), vía `next/font/google`.
- Estilo tienda: bordes de 2px color tinta, sombra sólida `3px 3px 0` en el buscador y en las barras clave, stickers rotados entre −5° y 6°, radios de 14–24px. El admin es limpio y funcional, sin el estilo Pop.
- Textos fijos, copiados literalmente de la spec:
  - Domicilio: "El domicilio se cobra aparte según la distancia. Te confirmamos el valor por WhatsApp."
  - Corregimientos: "El envío se cotiza con la transportadora. Te enviamos el valor por WhatsApp antes de confirmar tu pedido."
  - Confianza: "Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos"
  - Barra: "🛵 Te faltan $X para domicilio gratis"
  - Modo siempre gratis: "Domicilio gratis en Valledupar"
- Nunca se aceptan del cliente precios, stock ni subtotales; siempre se recalculan en el servidor.
- Nada se borra físicamente de productos o variantes desde la importación; para ocultar se usa `activo`.
- Variables de entorno: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

## Foco de revisión

1. **Carrito viejo:** una línea del carrito cuyo producto se ocultó, se agotó o cambió de precio desde que se agregó. Esperado: al pedir, el servidor responde con problemas concretos, el carrito se actualiza (precio nuevo o cantidad máxima) y la clienta lo ve antes de que se cree el pedido. Nunca se envía a WhatsApp un total distinto del que vio. *(Tests en las tareas 5 y 10.)*
2. **Doble toque en "Pedir por WhatsApp":** dos envíos con la misma clave de idempotencia crean un solo pedido y devuelven el mismo código. *(Test en la tarea 3.)*
3. **Descuento que vence a medianoche en Bogotá:** un descuento con `descuento_hasta = 2026-12-31` sigue vigente el 31 a las 23:30 hora de Bogotá (04:30 UTC del 1 de enero). *(Test en la tarea 2.)*
4. **Celular escrito de muchas formas:** "300 123 4567", "+57 3001234567", "57-300-123-4567" se normalizan a `3001234567`; "12345" se rechaza con mensaje claro. *(Test en la tarea 2.)*
5. **Producto sin fotos o sin variantes activas:** sin fotos se muestra una ilustración de relleno de marca y no falla. Un producto sin variantes activas no aparece en la tienda y su URL da 404. *(Tests en las tareas 7 y 9.)*

---

### Tarea 1: Proyecto base, sistema visual y herramientas de prueba

**Archivos:**
- Crear: proyecto Next.js en la raíz (`pnpm create next-app@latest . --ts --tailwind --app --src-dir --eslint --import-alias "@/*" --use-pnpm`)
- Crear: `src/app/globals.css` (tokens `@theme` de la paleta y radios), `src/app/fonts.ts`, `vitest.config.ts`, `vitest.setup.ts`, `playwright.config.ts`, `.env.example`, `.gitignore` (incluye `.superpowers/`)
- Crear: `src/components/ui/Sticker.tsx`, `src/components/ui/PopButton.tsx`
- Test: `src/components/ui/Sticker.test.tsx`

**Interfaces:**
- Produce: clases Tailwind `bg-crema`, `text-tinta`, `bg-fucsia`, `bg-amarillo`, `text-exito`, `bg-rosa`, `bg-menta`, `bg-lila`; utilidad `shadow-pop` (`3px 3px 0 var(--color-tinta)`); `font-display` y `font-body`.
- Produce: `<Sticker tone="amarillo"|"fucsia"|"tinta" rotate?: number>{children}</Sticker>`, `<PopButton variant="primary"|"accent"|"dark" size="md"|"lg" {...buttonProps}/>`.

- [ ] **Paso 1:** `git init`, crear el proyecto e instalar dependencias: `pnpm add @supabase/supabase-js @supabase/ssr zustand zod papaparse` y `pnpm add -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @types/papaparse @playwright/test`.
- [ ] **Paso 2:** Escribir el test `Sticker.test.tsx`: renderiza su texto y aplica `rotate(-4deg)` cuando `rotate={-4}`.
- [ ] **Paso 3:** `pnpm vitest run src/components/ui` → FALLA (el componente no existe).
- [ ] **Paso 4:** Implementar los tokens, las fuentes, `Sticker` y `PopButton`. Reemplazar `src/app/page.tsx` por una página temporal que muestre los tokens.
- [ ] **Paso 5:** `pnpm vitest run && pnpm build` → PASA y compila.
- [ ] **Paso 6:** Commit `chore: base Next.js + sistema visual Pop Caribe`.

### Tarea 2: Lógica de dominio pura (dinero, precio, disponibilidad, domicilio, celular)

**Archivos:**
- Crear: `src/lib/domain/money.ts`, `pricing.ts`, `availability.ts`, `delivery.ts`, `phone.ts`, `time.ts`
- Test: `src/lib/domain/*.test.ts` (uno por archivo)

**Interfaces:**
- Produce:
  - `formatCOP(n: number): string` · `roundToHundred(n: number): number`
  - `bogotaDate(now: Date): string` (devuelve `YYYY-MM-DD` en America/Bogota)
  - `type PricingProduct = { precio: number; descuento_pct: number | null; descuento_desde: string | null; descuento_hasta: string | null }` (fechas `YYYY-MM-DD`, inclusivas)
  - `type PricingVariant = { precio: number | null }`
  - `activeDiscountPct(p: PricingProduct, now: Date): number`
  - `variantPrice(p, v, now): { final: number; original: number; pct: number }`
  - `cardPrice(p, vs: PricingVariant[], now): { final: number; original: number; pct: number; desde: boolean }` (`desde` es true si los precios finales de las variantes difieren; `final` es el menor)
  - `type Availability = { kind: 'in_stock'; stock: number } | { kind: 'backorder'; days: number } | { kind: 'sold_out' }`
  - `getAvailability(v: { stock: number; dias_entrega: number | null }): Availability`
  - `maxOrderQty(a: Availability): number | null` (`null` = sin tope; `0` = no se puede pedir)
  - `availabilityLabel(a: Availability): string`
  - `type DeliveryType = 'domicilio' | 'recogida' | 'corregimiento'` · `type FreeDeliveryMode = 'off' | 'always' | 'threshold'`
  - `freeDeliveryStatus(s: { mode: FreeDeliveryMode; threshold: number | null }, subtotal: number): { applies: boolean; showBar: boolean; remaining: number; progress: number }` (progress entre 0 y 1)
  - `totalLabel(type: DeliveryType, subtotal: number, freeApplies: boolean): string`
  - `normalizeColombianMobile(input: string): string | null`

- [ ] **Paso 1: Escribir los tests con los valores de la spec**
```ts
expect(formatCOP(18900)).toBe('$18.900'); expect(formatCOP(150000)).toBe('$150.000')
expect(roundToHundred(20825)).toBe(20800)
const p = { precio: 24500, descuento_pct: 15, descuento_desde: null, descuento_hasta: '2026-12-31' }
expect(variantPrice(p, { precio: null }, new Date('2026-12-01T12:00:00Z'))).toEqual({ final: 20800, original: 24500, pct: 15 })
expect(activeDiscountPct(p, new Date('2027-01-01T04:30:00Z'))).toBe(15) // 23:30 del 31 en Bogotá
expect(activeDiscountPct(p, new Date('2027-01-01T05:30:00Z'))).toBe(0)
expect(cardPrice({ ...p, descuento_pct: null }, [{ precio: null }, { precio: 22000 }], now)).toEqual({ final: 22000, original: 22000, pct: 0, desde: true })
expect(getAvailability({ stock: 12, dias_entrega: null })).toEqual({ kind: 'in_stock', stock: 12 })
expect(getAvailability({ stock: 0, dias_entrega: 5 })).toEqual({ kind: 'backorder', days: 5 })
expect(getAvailability({ stock: 0, dias_entrega: null })).toEqual({ kind: 'sold_out' })
expect(maxOrderQty({ kind: 'in_stock', stock: 2 })).toBe(2); expect(maxOrderQty({ kind: 'backorder', days: 5 })).toBeNull(); expect(maxOrderQty({ kind: 'sold_out' })).toBe(0)
expect(availabilityLabel({ kind: 'in_stock', stock: 3 })).toBe('Disponible hoy · quedan 3')
expect(availabilityLabel({ kind: 'in_stock', stock: 12 })).toBe('Disponible hoy')
expect(availabilityLabel({ kind: 'backorder', days: 5 })).toBe('Llega en 5 días')
expect(availabilityLabel({ kind: 'backorder', days: 1 })).toBe('Llega en 1 día')
expect(availabilityLabel({ kind: 'sold_out' })).toBe('Agotado')
expect(freeDeliveryStatus({ mode: 'threshold', threshold: 150000 }, 130000)).toEqual({ applies: false, showBar: true, remaining: 20000, progress: 130000 / 150000 })
expect(freeDeliveryStatus({ mode: 'threshold', threshold: 150000 }, 150000).applies).toBe(true)
expect(freeDeliveryStatus({ mode: 'always', threshold: null }, 1).showBar).toBe(false)
expect(freeDeliveryStatus({ mode: 'off', threshold: null }, 999999).applies).toBe(false)
expect(totalLabel('domicilio', 72600, false)).toBe('Subtotal $72.600 + domicilio')
expect(totalLabel('corregimiento', 72600, false)).toBe('Subtotal $72.600 + envío por cotizar')
expect(totalLabel('recogida', 72600, false)).toBe('Total $72.600')
expect(totalLabel('domicilio', 72600, true)).toBe('Total $72.600')
for (const s of ['300 123 4567', '+57 3001234567', '57-300-123-4567', '(300)1234567']) expect(normalizeColombianMobile(s)).toBe('3001234567')
expect(normalizeColombianMobile('12345')).toBeNull(); expect(normalizeColombianMobile('6015551234')).toBeNull()
```
- [ ] **Paso 2:** `pnpm vitest run src/lib/domain` → FALLA.
- [ ] **Paso 3:** Implementar. Usar `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' })` en `bogotaDate`. El descuento está vigente si `desde ≤ hoy ≤ hasta` (los extremos nulos son abiertos). `totalLabel` con domicilio gratis solo aplica a `domicilio`, nunca a `corregimiento`. Un celular válido tiene 10 dígitos y empieza por `3`, tras quitar el prefijo `57`.
- [ ] **Paso 4:** `pnpm vitest run src/lib/domain` → PASA.
- [ ] **Paso 5:** Commit `feat: lógica de dominio (precios, disponibilidad, domicilio, celular)`.

### Tarea 3: Base de datos, RLS y funciones SQL

**Archivos:**
- Crear: `supabase/config.toml` (`pnpm dlx supabase init`), `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_functions.sql`, `supabase/seed.sql`
- Crear: `src/lib/supabase/server.ts`, `client.ts`, `admin.ts`, `src/lib/supabase/types.ts` (generado con `pnpm dlx supabase gen types typescript --local`)
- Test: `tests/integration/db.test.ts` (solo corre con `SUPABASE_TEST=1`; script `pnpm test:db`)

**Interfaces:**
- Produce las tablas de la spec §8 con estos agregados: `variants.familia_color text null`, tabla `color_families (id, nombre, orden)`, `orders.token text unique` (32 hex aleatorios), `orders.idempotency_key text unique`, `orders.acepto_datos_at timestamptz not null`, `orders.codigo text unique` (`'A' || nextval('order_code_seq')`, la secuencia empieza en 1001), enum `order_status ('nuevo','confirmado','entregado','cancelado')`, enum `delivery_type`, enum `free_delivery_mode`. Extensiones `pg_trgm` y `unaccent`. Bucket de Storage `catalogo`, de lectura pública.
- Produce RPC `create_order(payload jsonb) returns table(codigo text, token text)`: inserta el pedido y sus ítems en una transacción. Si la `idempotency_key` ya existe, devuelve el pedido existente. Solo se ejecuta con el service role.
- Produce RPC `set_order_status(p_order uuid, p_status order_status, p_force boolean default false) returns jsonb`: devuelve `{ ok: boolean, shortages: [{variant_id, pedido, stock}] }`. Transiciones válidas: nuevo→confirmado|cancelado, confirmado→entregado|cancelado. Al confirmar descuenta el stock de los ítems que no son bajo pedido (los que en el pedido tienen `bajo_pedido = true` no se tocan). Si falta stock y no hay `p_force`, devuelve `ok:false` sin cambiar nada. Al cancelar un pedido confirmado, devuelve el stock. Requiere `is_admin()`.
- Produce RPC `search_products(q text) returns setof products`, que usa `unaccent` + similitud trigram sobre el nombre del producto, los códigos y nombres de color, el nombre de la categoría y la descripción.
- Produce `is_admin() returns boolean` (`auth.uid()` en `admins`).
- `order_items` incluye `bajo_pedido boolean` y `dias_entrega int null` como copia de lo que había al crear el pedido.
- Produce clientes: `createServerSupabase()` (cookies, anon), `createBrowserSupabase()`, `createAdminSupabase()` (service role, solo servidor, con `import 'server-only'`).

- [ ] **Paso 1: Escribir el test de integración**
  - anon lee productos activos y **no** lee los inactivos.
  - anon **no** puede hacer `select` ni `insert` en `orders`.
  - `create_order` con la misma `idempotency_key` dos veces → mismo `codigo`, y `count(orders)` aumenta 1.
  - el primer código es `A1001`, y el token tiene 32 caracteres hex.
  - `set_order_status` a confirmado: el stock pasa de 12 a 9 con un ítem de 3. Al cancelar vuelve a 12.
  - un ítem bajo pedido al confirmar no cambia el stock (sigue en 0).
  - stock 2 y pedido de 3 → `ok:false` con un faltante, y el stock queda en 2.
  - `search_products('trenza')` encuentra la categoría "Trenzas"; `search_products('jumbo 1b')` encuentra "Cabello Jumbo Premium" color 1B; `search_products('maquíllaje')` encuentra productos de "Maquillaje".
- [ ] **Paso 2:** `pnpm dlx supabase start && SUPABASE_TEST=1 pnpm test:db` → FALLA.
- [ ] **Paso 3:** Escribir las migraciones, la RLS (lectura pública de categorías, productos, variantes, imágenes y banners activos, y de las columnas públicas de `store_settings`; escritura solo con `is_admin()`; `orders` y `order_items` sin políticas para anon) y las funciones. Seed: 4 categorías (Trenzas, Maquillaje, Cuidado, Accesorios), unos 12 productos ficticios con colores 1B/27/613/Ombré (uno en bajo pedido, uno agotado, uno con descuento, uno sin fotos), 2 banners, ajustes con WhatsApp de prueba y familias de color.
- [ ] **Paso 4:** `pnpm dlx supabase db reset && SUPABASE_TEST=1 pnpm test:db` → PASA. Generar `types.ts`.
- [ ] **Paso 5:** Commit `feat: esquema Supabase, RLS y funciones de pedido/stock/búsqueda`.

### Tarea 4: Carrito persistido con tope de stock

**Archivos:**
- Crear: `src/lib/cart/store.ts`
- Test: `src/lib/cart/store.test.ts`

**Interfaces:**
- Consume: `maxOrderQty`, `Availability` (Tarea 2).
- Produce: `type CartLine = { variantId: string; productId: string; slug: string; name: string; colorName: string | null; imageUrl: string | null; unitPrice: number; qty: number; maxQty: number | null; backorderDays: number | null }`, y `useCart` (Zustand con `persist`, clave `'carrito-v1'`) con `lines`, `addLine(line: Omit<CartLine,'qty'>, qty: number): { added: number; capped: boolean }`, `setQty(variantId, qty)`, `removeLine(variantId)`, `applyServerCorrections(problems: CartProblem[])`, `clear()`, y el selector `cartSubtotal(lines): number`.

- [ ] **Paso 1:** Tests:
  - con `maxQty: 2`, `addLine(…, 3)` → qty 2 y `{ added: 2, capped: true }`; otro `addLine(…, 1)` → `{ added: 0, capped: true }`.
  - con `maxQty: null`, la cantidad no tiene tope.
  - `setQty(id, 0)` elimina la línea.
  - `applyServerCorrections` con `exceeds_stock maxQty 1` deja qty 1; con `price_changed newPrice 21000` actualiza `unitPrice`; con `inactive` o `sold_out` elimina la línea.
  - el subtotal de 3×18900 + 1×15900 es `72600`.
- [ ] **Paso 2:** `pnpm vitest run src/lib/cart` → FALLA.
- [ ] **Paso 3:** Implementar (`CartProblem` se importa de la Tarea 5; definirlo primero en `src/lib/orders/types.ts` si se ejecuta antes).
- [ ] **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: carrito con tope de stock`.

### Tarea 5: Validación del pedido, mensaje de WhatsApp y server action

**Archivos:**
- Crear: `src/lib/orders/types.ts`, `validate-cart.ts`, `message.ts`, `src/app/actions/create-order.ts`, `src/lib/rate-limit.ts`
- Test: `src/lib/orders/validate-cart.test.ts`, `message.test.ts`

**Interfaces:**
- Consume: Tarea 2, y `create_order` + `createAdminSupabase` (Tarea 3).
- Produce:
  - `type CartLineInput = { variantId: string; qty: number; expectedUnitPrice: number }`
  - `type VariantRow = { variantId; productId; productName; colorName: string | null; activo: boolean; stock: number; dias_entrega: number | null; product: PricingProduct; variant: PricingVariant }`
  - `type CartProblem = { variantId: string; kind: 'not_found' | 'inactive' | 'sold_out' | 'exceeds_stock' | 'price_changed'; maxQty?: number; newPrice?: number }`
  - `type PricedItem = { variantId; productId; name; colorName; unitPrice; qty; lineTotal; backorderDays: number | null }`
  - `validateCart(lines: CartLineInput[], rows: VariantRow[], now: Date): { ok: true; items: PricedItem[]; subtotal: number } | { ok: false; problems: CartProblem[] }`
  - `type OrderForMessage = { codigo; items: PricedItem[]; subtotal; deliveryType: DeliveryType; freeDelivery: boolean; nombre; celular; direccion?; barrio?; municipio?; notas? }`
  - `buildWhatsAppMessage(o: OrderForMessage): string` · `whatsappUrl(storePhone: string, text: string): string` → `https://wa.me/57XXXXXXXXXX?text=…`
  - `createOrder(input: CreateOrderInput): Promise<{ ok: true; codigo: string; token: string; whatsappUrl: string } | { ok: false; problems?: CartProblem[]; fieldErrors?: Record<string, string>; error?: string }>`, donde `CreateOrderInput = { lines: CartLineInput[]; deliveryType: DeliveryType; nombre: string; celular: string; direccion?: string; barrio?: string; municipio?: string; notas?: string; aceptaDatos: boolean; idempotencyKey: string }`

- [ ] **Paso 1: Tests**
  - `validateCart`: qty 3 con stock 2 → `exceeds_stock` y `maxQty 2`; un `expectedUnitPrice` distinto del precio calculado → `price_changed` con `newPrice`; una variante inactiva o de producto inactivo → `inactive`; agotado sin días → `sold_out`; bajo pedido qty 10 → ok, con `backorderDays 5`; el caso válido devuelve el subtotal 72600 para 3×18900 + 1×15900.
  - `buildWhatsAppMessage` con exactamente el ejemplo de la spec §7.1 (domicilio) → igual, línea por línea, al bloque de la spec. Además: para recogida contiene `Entrega: Recojo en tienda` y no contiene `Dirección:`; para corregimiento contiene `Entrega: ENVÍO POR COTIZAR — Municipio/corregimiento: La Paz`; un ítem bajo pedido contiene `(bajo pedido, llega en 5 días)`; con domicilio gratis contiene `Entrega: Domicilio en Valledupar (¡gratis!)`; sin notas no imprime la línea `Notas:`.
- [ ] **Paso 2:** `pnpm vitest run src/lib/orders` → FALLA.
- [ ] **Paso 3:** Implementar. La action valida con Zod (nombre ≥ 2 caracteres; celular con `normalizeColombianMobile`; dirección obligatoria en domicilio y corregimiento; municipio obligatorio en corregimiento; `aceptaDatos === true`). Luego aplica el rate limit (máximo 5 pedidos cada 10 minutos por IP y por celular; en memoria con `Map`, aceptable para v1), lee las variantes con el cliente admin, llama a `validateCart`, calcula `freeDeliveryStatus` con `store_settings` y llama a `create_order`.
- [ ] **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: validación de pedido, mensaje WhatsApp y createOrder`.

### Tarea 6: Estructura de la tienda (layout, header, barra de domicilio, pie)

**Archivos:**
- Crear: `src/app/(tienda)/layout.tsx`, `src/components/tienda/Header.tsx`, `SearchBox.tsx`, `CartBadge.tsx`, `FreeDeliveryBar.tsx`, `Footer.tsx`, `WholesaleCta.tsx`, `src/lib/catalog/settings.ts`
- Test: `src/components/tienda/FreeDeliveryBar.test.tsx`

**Interfaces:**
- Consume: `freeDeliveryStatus`, `useCart`, `cartSubtotal`, `createServerSupabase`.
- Produce: `getStoreSettings(): Promise<StoreSettings>` (en caché, con tag `'settings'`), `<FreeDeliveryBar settings={{mode, threshold}} />` (lee el subtotal del carrito), `<WholesaleCta phone message />`.

- [ ] **Paso 1:** Tests de `FreeDeliveryBar`:
  - en modo `threshold` 150000 con carrito de 130000 → muestra "🛵 Te faltan $20.000 para domicilio gratis" y una barra de progreso con `aria-valuenow≈87`.
  - con carrito de 150000 → "¡Tu domicilio es gratis!".
  - en modo `always` → "Domicilio gratis en Valledupar", sin barra de progreso.
  - en modo `off` → no renderiza nada.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar según la spec §5 y §6.1 (header fijo, buscador con `shadow-pop` y placeholder "¿Qué te vas a hacer hoy?", pastilla del carrito tinta/amarillo con contador; pie con dirección, horario, "Cómo llegar", WhatsApp, Instagram, datos legales y enlace a `/politica-de-datos`). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: layout de tienda Pop Caribe`.

### Tarea 7: Home y tarjeta de producto

**Archivos:**
- Crear: `src/app/(tienda)/page.tsx`, `src/lib/catalog/queries.ts`, `src/components/tienda/BannerCarousel.tsx`, `CategoryGrid.tsx`, `ProductCard.tsx`, `ProductRail.tsx`, `ProductImage.tsx`
- Test: `src/components/tienda/ProductCard.test.tsx`, `src/lib/catalog/queries.test.ts` (integración, `SUPABASE_TEST=1`)

**Interfaces:**
- Consume: `cardPrice`, `getAvailability`, clientes de Supabase.
- Produce: `type ProductSummary = { id; slug; name; categoryName; images: string[]; product: PricingProduct; variants: (PricingVariant & { id; stock; dias_entrega; colorName; swatchHex })[]; nuevo: boolean }`, y `getHomeData(): Promise<{ banners; categories; enDescuento: ProductSummary[]; nuevos: ProductSummary[]; destacados: ProductSummary[] }>`. `listProducts(filter: { categorySlug?; familia?; disponibleHoy?; enDescuento?; orden?: 'relevancia'|'precio_asc'|'precio_desc'|'nuevos'; q? }): Promise<ProductSummary[]>`. `<ProductImage src alt />`, con una ilustración de relleno de marca si `src` es nulo.
- Solo se devuelven productos con al menos una variante activa. Los banners se filtran por fecha de Bogotá.

- [ ] **Paso 1:** Tests:
  - `ProductCard` con descuento muestra `$20.800`, `$24.500` tachado y un sticker `-15%`.
  - con variantes de precio distinto muestra `desde $18.900`.
  - sin imágenes renderiza el relleno, sin `<img src="null">`.
  - el botón "+" con una sola variante agrega al carrito; con varias variantes enlaza al detalle.
  - integración: `listProducts({})` no incluye el producto sin variantes activas del seed.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar el home según la spec §6.1 (rails "En descuento", "Nuevos", "Lo más pedido 🔥", y el bloque `WholesaleCta`). **Paso 4:** → PASA. Revisar visualmente en `pnpm dev` a 375px contra la opción B de `direcciones-visuales.html`.
- [ ] **Paso 5:** Commit `feat: home y tarjetas de producto`.

### Tarea 8: Catálogo, categoría y búsqueda

**Archivos:**
- Crear: `src/app/(tienda)/categoria/[slug]/page.tsx`, `src/app/(tienda)/buscar/page.tsx`, `src/components/tienda/Filters.tsx`, `src/app/api/sugerencias/route.ts`
- Test: `src/components/tienda/Filters.test.tsx`

**Interfaces:**
- Consume: `listProducts` (Tarea 7), `search_products` (Tarea 3).
- Produce: `GET /api/sugerencias?q=` → `{ items: { slug; name; imageUrl }[] }` (máximo 6, `q` de al menos 2 caracteres). Los filtros viven en los query params `familia`, `hoy=1`, `descuento=1` y `orden`.

- [ ] **Paso 1:** Tests de `Filters`: el chip de familia solo se muestra si hay familias en los resultados; activar "Disponible hoy" escribe `hoy=1` en la URL.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (cuadrícula de 2 columnas; sugerencias en el `SearchBox` con debounce de 200ms). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: catálogo, filtros y búsqueda`.

### Tarea 9: Detalle de producto

**Archivos:**
- Crear: `src/app/(tienda)/producto/[slug]/page.tsx`, `src/components/tienda/ProductDetail.tsx` (cliente), `VariantPicker.tsx`, `QtyStepper.tsx`, `Gallery.tsx`, `src/lib/catalog/product.ts`
- Test: `src/components/tienda/ProductDetail.test.tsx`, integración en `src/lib/catalog/product.test.ts`

**Interfaces:**
- Consume: `variantPrice`, `getAvailability`, `maxOrderQty`, `availabilityLabel`, `useCart.addLine`.
- Produce: `getProductBySlug(slug): Promise<ProductDetailData | null>` (`null` si el producto está inactivo o no tiene variantes activas → `notFound()`), y `generateMetadata` con Open Graph (imagen de la primera variante, nombre y precio formateado).

- [ ] **Paso 1:** Tests:
  - al elegir el color "27" cambian la galería a las fotos de esa variante, la etiqueta de disponibilidad y el precio si es propio.
  - con stock 2 el stepper no pasa de 2 y muestra "Solo quedan 2".
  - una variante agotada se ve tachada en el selector y deshabilita "Agregar +".
  - una variante bajo pedido muestra "Llega en 5 días" y permite agregar.
  - un producto de variante única oculta el selector.
  - la descripción larga va en "Ver más".
  - se muestra el texto de confianza literal.
  - integración: `getProductBySlug` del producto sin variantes activas → `null`.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar según la spec §5 y §6.3 (bloque amarillo con esquinas inferiores redondeadas, pills de color con muestra y código, barra inferior flotante tinta con precio y "Agregar +" amarillo; "También te puede servir" con 4 productos de la categoría). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: detalle de producto`.

### Tarea 10: Carrito, checkout, confirmación y política de datos

**Archivos:**
- Crear: `src/app/(tienda)/carrito/page.tsx`, `src/components/tienda/CheckoutForm.tsx`, `DeliveryOptions.tsx`, `src/app/(tienda)/pedido/[token]/page.tsx`, `src/app/(tienda)/politica-de-datos/page.tsx`, `src/lib/orders/public.ts`
- Test: `src/components/tienda/CheckoutForm.test.tsx`, `e2e/pedido.spec.ts`

**Interfaces:**
- Consume: `useCart`, `createOrder`, `totalLabel`, `freeDeliveryStatus`, `getStoreSettings`.
- Produce: `getPublicOrder(token): Promise<{ codigo; items: { name; colorName; qty; lineTotal }[]; subtotal; deliveryType } | null>`. Solo devuelve esos campos: **ni nombre, ni celular, ni dirección**.

- [ ] **Paso 1:** Tests de `CheckoutForm`:
  - al elegir domicilio aparecen los campos dirección y barrio, y el texto literal de domicilio.
  - al elegir corregimiento aparecen municipio y dirección, y el texto literal de corregimientos.
  - al elegir recogida se muestran dirección, horario y "Cómo llegar".
  - sin marcar la casilla de datos, "Pedir por WhatsApp" queda deshabilitado.
  - el total se muestra con `totalLabel`.
  - si `createOrder` devuelve `problems`, se llama a `applyServerCorrections` y se muestra "Actualizamos tu carrito: …" **sin** abrir WhatsApp.
  - un doble clic envía una sola vez: la `idempotencyKey` se genera una vez por intento y el botón se deshabilita mientras envía.
- [ ] **Paso 2:** e2e `pedido.spec.ts` (con Supabase local y seed): home → producto → color 1B → qty 3 → agregar → carrito → domicilio → datos → aceptar → "Pedir por WhatsApp". Esperado: navega a `/pedido/<token>`, la página muestra `#A10xx` y no contiene el nombre ni el celular, y se generó un enlace `https://wa.me/57…` cuyo `text` decodificado contiene `Pedido #A10`.
- [ ] **Paso 3:** → FALLAN. **Paso 4:** Implementar. Al tener éxito: `clear()` del carrito, `window.location.href = whatsappUrl` y luego `router.replace('/pedido/'+token)`. La confirmación muestra "Tu pedido #A1023 está listo. Si WhatsApp no se abrió, toca aquí" con el enlace. `/politica-de-datos` usa un texto provisional con el aviso "BORRADOR — reemplazar por la política de la empresa", editable más adelante desde los ajustes.
- [ ] **Paso 5:** `pnpm vitest run && pnpm exec playwright test` → PASA.
- [ ] **Paso 6:** Commit `feat: carrito, checkout por WhatsApp y confirmación`.

### Tarea 11: Acceso al admin y panel

**Archivos:**
- Crear: `src/middleware.ts`, `src/app/admin/login/page.tsx`, `src/app/admin/(protegido)/layout.tsx`, `src/app/admin/(protegido)/page.tsx`, `src/lib/admin/auth.ts`, `src/lib/admin/dashboard.ts`, `scripts/create-admin.ts`
- Test: `src/lib/admin/auth.test.ts` (integración)

**Interfaces:**
- Produce: `requireAdmin(): Promise<{ userId: string }>` (redirige a `/admin/login` si no hay sesión o si el usuario no está en `admins`), `getDashboard(): Promise<{ nuevosHoy: number; ventasSemana: number; pocoStock: { variantId; nombre; stock }[] }>` (poco stock significa stock ≤ 3 y > 0), y el script `pnpm admin:create <email>`, que crea el usuario y lo agrega a `admins` (la contraseña se pide por consola).

- [ ] **Paso 1:** Tests: un usuario autenticado que no es admin recibe `redirect`; un admin pasa; `getDashboard` cuenta las ventas de la semana solo con pedidos `confirmado` y `entregado`.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (navegación del admin: Panel, Pedidos, Productos, Categorías, Importar CSV, Banners, Ajustes; sin registro público). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: acceso admin y panel`.

### Tarea 12: Admin de productos, colores, fotos y categorías

**Archivos:**
- Crear: `src/app/admin/(protegido)/productos/page.tsx`, `productos/[id]/page.tsx`, `productos/nuevo/page.tsx`, `productos/actions.ts`, `categorias/page.tsx`, `categorias/actions.ts`, `src/components/admin/ProductForm.tsx`, `VariantEditor.tsx`, `ImageUploader.tsx`, `QuickEditCell.tsx`, `src/lib/admin/slug.ts`, `src/lib/admin/images.ts`
- Test: `src/lib/admin/slug.test.ts`, `src/app/admin/(protegido)/productos/actions.test.ts` (integración)

**Interfaces:**
- Produce: `slugify(name: string): string` y `uniqueSlug(base, exists: (s) => Promise<boolean>): Promise<string>`. `compressImage(file: File): Promise<Blob>` (cliente; máximo 1600px, WebP calidad 0.82). Actions: `saveProduct(data: ProductFormData)`, `quickUpdateVariant(variantId, patch: { stock?: number; precio?: number | null })`, `reorderImages(ids: string[])`, `saveCategory`, `reorderCategories`. Todas llaman a `requireAdmin()` y a `revalidateTag('catalog')`.
- La edición nunca cambia el slug de un producto existente.

- [ ] **Paso 1:** Tests:
  - `slugify('Ombré Miel 1B/27')` → `'ombre-miel-1b-27'`.
  - `uniqueSlug` agrega `-2` cuando el slug está ocupado.
  - integración: `saveProduct` de un producto sin colores crea una variante oculta por defecto.
  - renombrar un producto mantiene su slug.
  - `quickUpdateVariant` con stock negativo falla la validación.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (lista con búsqueda y filtros; edición en línea de stock y precio; formulario con colores, fotos por color con orden por arrastre, descuento con fechas y banderas nuevo/destacado/activo; categorías con imagen y orden). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: admin de productos y categorías`.

### Tarea 13: Importar y exportar CSV

**Archivos:**
- Crear: `src/lib/csv/columns.ts`, `parse.ts`, `plan-import.ts`, `export.ts`, `src/app/admin/(protegido)/importar/page.tsx`, `importar/actions.ts`
- Test: `src/lib/csv/plan-import.test.ts`, `export.test.ts`

**Interfaces:**
- Produce: `CSV_COLUMNS` (exactamente los de la spec §7.5, en ese orden), `parseCsv(text: string): { rows: CsvRow[]; errors: RowError[] }` (acepta separador `,` o `;` y valores "si"/"no"), `planImport(rows: CsvRow[], existing: ExistingCatalog): ImportPlan`, donde `ImportPlan = { productCreates: NewProduct[]; productUpdates: ProductPatch[]; variantCreates: NewVariant[]; variantUpdates: VariantPatch[]; newCategories: string[]; imageUrls: { target: 'variant' | 'product'; key: string; urls: string[] }[]; errors: RowError[] }`, `exportCsv(catalog: ExistingCatalog): string`, y las actions `previewImport(formData)` → `ImportPlan` (resumen) y `applyImport(planId)`, que descarga las imágenes por URL a Storage (`catalogo/`).

- [ ] **Paso 1:** Tests de `planImport`:
  - una fila con `producto_id` y `variante_id` existentes y otro nombre → `productUpdates` con el nombre nuevo **sin** campo `slug`.
  - filas sin IDs con el mismo `producto` y distintos `color_codigo` → 1 `productCreates` y 2 `variantCreates`.
  - una fila sin IDs con un producto y un color que ya existen → error "ya existe, exporta para obtener los IDs".
  - un producto existente ausente del archivo → no aparece en ningún arreglo (nunca se borra).
  - una categoría "Pelucas" inexistente → `newCategories: ['Pelucas']`.
  - `precio` no numérico → `errors[0]` con el número de fila correcto (contando el encabezado como 1).
  - `exportCsv` seguido de `parseCsv` y `planImport` sobre el mismo catálogo → cero creaciones, cero errores, y updates sin cambios efectivos.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (la página tiene una plantilla descargable, la subida, una vista previa con conteos y errores, y "Aplicar"; el botón "Exportar catálogo" descarga un CSV con BOM UTF-8 para que Excel muestre bien las tildes). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: importar/exportar catálogo por CSV`.

### Tarea 14: Admin de pedidos

**Archivos:**
- Crear: `src/app/admin/(protegido)/pedidos/page.tsx`, `pedidos/[id]/page.tsx`, `pedidos/actions.ts`, `src/components/admin/OrderStatusControl.tsx`
- Test: `src/components/admin/OrderStatusControl.test.tsx`

**Interfaces:**
- Consume: `set_order_status` (Tarea 3), `whatsappUrl` (Tarea 5).
- Produce: actions `changeOrderStatus(orderId, status, force?: boolean)` → el resultado de la RPC, y `updateOrderShipping(orderId, { valor_envio: number | null; nota_interna: string | null })`.

- [ ] **Paso 1:** Tests de `OrderStatusControl`:
  - un pedido `nuevo` ofrece "Confirmar" y "Cancelar"; uno `entregado` no ofrece acciones.
  - si "Confirmar" devuelve faltantes, se muestra "No alcanza el stock: Jumbo 1B (pedido 3, hay 2)" con el botón "Confirmar igual".
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (lista con pestañas por estado y búsqueda por código, nombre o celular; el detalle muestra cliente, entrega, ítems con la marca de bajo pedido, valor de envío, nota interna y "Abrir chat" con `wa.me` al celular de la clienta). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: admin de pedidos con estados y stock`.

### Tarea 15: Admin de banners y ajustes

**Archivos:**
- Crear: `src/app/admin/(protegido)/banners/page.tsx`, `banners/actions.ts`, `ajustes/page.tsx`, `ajustes/actions.ts`, `src/components/admin/SettingsForm.tsx`
- Test: `src/components/admin/SettingsForm.test.tsx`

**Interfaces:**
- Produce: `saveSettings(data: StoreSettingsInput)` (WhatsApp normalizado con `normalizeColombianMobile`; `envio_gratis_desde` obligatorio y > 0 solo en modo `threshold`; texto de la política de datos; mensaje para mayoristas; familias de color), `saveBanner` y `reorderBanners`. Las actions hacen `revalidateTag('settings')` o `revalidateTag('catalog')`.

- [ ] **Paso 1:** Tests: el modo `threshold` sin monto muestra un error; el modo `always` oculta el campo del monto; un WhatsApp inválido muestra un error.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: admin de banners y ajustes`.

### Tarea 16: SEO, pulido y despliegue

**Archivos:**
- Crear: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/opengraph-image.tsx`, `README.md`
- Modificar: `next.config.ts` (`images.remotePatterns` para el dominio de Supabase Storage)

- [ ] **Paso 1:** El sitemap incluye home, categorías y productos activos; `robots` bloquea `/admin` y `/pedido`.
- [ ] **Paso 2:** Pasada visual a 375px y 1280px de todas las páginas de la tienda frente a la opción B (bordes, stickers, `shadow-pop`, tipografías). Lighthouse móvil del home ≥ 85 en rendimiento y ≥ 95 en accesibilidad.
- [ ] **Paso 3:** README en español: cómo crear el proyecto en Supabase, aplicar migraciones (`pnpm dlx supabase link` + `db push`), crear el admin (`pnpm admin:create`), variables de entorno en Vercel, conectar el dominio, y el checklist de contenido pendiente (spec §10).
- [ ] **Paso 4:** `pnpm lint && pnpm vitest run && pnpm build` → todo PASA.
- [ ] **Paso 5:** Commit `chore: SEO, README y preparación para Vercel`.
