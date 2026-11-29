# POS, inventario, caja y reportes — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** Un solo inventario con costo promedio para el local y la tienda online, con un POS móvil para vendedoras, caja diaria, integración de pedidos online y reportes de ventas, base y ganancia.

**Arquitectura:** Todo lo que mueve stock o dinero es una función SQL `security definer` que verifica el rol, escribe un movimiento en `inventory_movements` y actualiza `product_variants.stock` en la misma transacción. Los costos viven en tablas que solo lee el admin (RLS). La lógica de precios, cantidades y costo promedio tiene un espejo puro en TypeScript, probado con Vitest, para la interfaz y las vistas previas, pero la verdad la calcula SQL. Las pantallas nuevas son `/pos` (rol staff) y las secciones Inventario, Caja, Reportes y Equipo en `/admin` (rol admin).

**Stack:** El de la tienda: Next.js 16 (Cache Components, `src/proxy.ts`), Supabase, Tailwind 4 con el tema C, Zustand, Zod, Papaparse, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-pos-inventario-design.md` (léela completa). Base: `docs/superpowers/specs/2026-11-28-tienda-belleza-design.md`.

## Restricciones globales

- Rama `feat/tema-c`. Las migraciones nuevas van después de `20261129000005_weight.sql`.
- Costo promedio ponderado: `(stock × costo + cant × costo_entrada) ÷ (stock + cant)`. Si stock ≤ 0 o el costo es nulo, el resultado es `costo_entrada`. Se guarda en `numeric(14,4)`. Ventas y ajustes no lo cambian.
- El stock nunca queda negativo. `stock = Σ movimientos` debe cumplirse siempre (hay una prueba).
- Medios de pago: `efectivo`, `nequi`, `daviplata`. Tipos de cliente: `publico`, `peinadora`, `mayorista`.
- Tope de descuento de la vendedora: `store_settings.tope_descuento_vendedor` (por defecto 20). Se mide contra el precio de lista del tipo de cliente. El admin no tiene tope.
- Fechas de reportes según el día en Bogotá (`America/Bogota`), con la función `bogotaDate` existente y `AT TIME ZONE 'America/Bogota'` en SQL.
- Montos de venta en pesos enteros. Por peso, el total de la línea se redondea a la centena con `lineAmount` (existente). Costos totales: `round(cantidad × costo_unitario)` a peso entero.
- La vendedora nunca recibe costos ni ganancias: ni en tablas (RLS) ni en el JSON de las funciones del POS.
- Textos fijos de la spec, copiados literal:
  - "Sin stock en el sistema: pide a la administradora un ajuste"
  - "Falta stock de X: registra la entrada de mercancía o un ajuste"
- Funciones idempotentes con `idempotency_key`, como `create_order`.

## Foco de revisión

1. **Última unidad vendida dos veces al mismo tiempo** (POS y confirmación online, o dos celulares del POS). Una operación gana, la otra recibe "sin stock", y el stock nunca queda en −1. *(Prueba en la tarea 8: dos llamadas concurrentes con `Promise.all`.)*
2. **Vendedora que llama la función directamente** con un descuento mayor al tope, con `tipo_cliente` mayorista sin serlo, o intentando anular. Esperado: se rechaza en SQL, no solo en la interfaz. *(Tarea 8.)*
3. **Venta a las 23:30 hora de Bogotá** (04:30 UTC del día siguiente). Esperado: cuenta en el día de Bogotá en los reportes y en la caja de ese día. *(Tarea 11.)*
4. **Costo por gramo con decimales**: 2.350 g a $40,5/g más 1.000 g a $44/g da un costo promedio de 41,5448 por gramo, y una venta de 150 g tiene costo $6.232. *(Tarea 3, en TS y SQL.)*
5. **Cerrar la caja mientras otra persona cobra:** la venta entra en la caja abierta o falla con "No hay caja abierta"; nunca queda asociada a una caja cerrada. *(Tarea 7, con `for update` sobre la caja.)*

---

### Task 1: Roles (admin y vendedora) y gestión de equipo

**Archivos:**
- Crear: `supabase/migrations/20261129000006_staff.sql`
- Modificar: `src/lib/admin/check.ts` (agregar `checkStaff`), `src/lib/admin/auth.ts` (agregar `requireStaff`; `requireAdmin` exige rol admin), `src/app/admin/login/page.tsx` (después de entrar: admin va a `/admin`, vendedora a `/pos`), `scripts/create-admin.mts` (escribe en `staff`)
- Crear: `src/app/admin/(protegido)/equipo/page.tsx`, `equipo/actions.ts`, `src/lib/admin/team.ts`
- Test: `tests/integration/staff.test.ts`

**Interfaces:**
- SQL: tabla `staff(user_id pk → auth.users on delete cascade, nombre text not null, rol text check in ('admin','vendedor'), activo boolean default true, created_at)`. Migrar las filas de `admins` como rol `admin` y luego eliminar la tabla `admins` (el script `create-admin` ya no la usa). `is_admin()` pasa a ser `exists(staff where user_id = auth.uid() and rol = 'admin' and activo)`. Nuevo `is_staff()`: lo mismo para cualquier rol activo. Nuevo `staff_role() returns text`.
- TS: `checkStaff(client) → Promise<{ userId; rol: 'admin' | 'vendedor'; nombre } | null>`. `requireStaff()` redirige a `/admin/login`. `createStaffCore(serviceClient, { nombre, email, password, rol })` y `setStaffActive(serviceClient, userId, activo)` en `team.ts`. Las actions verifican `requireAdmin()` y usan el cliente service role.

- [ ] **Paso 1:** Tests:
  - un admin migrado sigue siendo admin.
  - una vendedora creada con `createStaffCore` → `is_admin()` false, `is_staff()` true.
  - una vendedora desactivada → `is_staff()` false de inmediato, con su misma sesión.
  - `createStaffCore` con una contraseña menor a 8 caracteres → error.
  - una vendedora no puede leer `staff` de otros usuarios.
- [ ] **Paso 2:** `pnpm test:db tests/integration/staff.test.ts` → FALLA.
- [ ] **Paso 3:** Implementar la migración, la RLS de `staff` (admin lee y escribe, cada usuario lee su propia fila), los helpers, la página Equipo (lista, crear, activar/desactivar, cambiar contraseña) y el enlace "Equipo" en la navegación del admin.
- [ ] **Paso 4:** `pnpm test:db` → todo PASA (incluidas las pruebas previas que usan `adminClient()`; actualizar `tests/integration/helpers.ts` para insertar en `staff` y agregar `sellerClient()`).
- [ ] **Paso 5:** Commit `feat: roles admin/vendedora y equipo`.

### Task 2: Esquema de costos, movimientos, precios especiales y migración del stock actual

**Archivos:**
- Crear: `supabase/migrations/20261129000007_inventory.sql`
- Modificar: `supabase/seed.sql` (costos y precios especiales de ejemplo), `src/lib/supabase/types.ts` (regenerar)
- Test: `tests/integration/inventory-schema.test.ts`

**Interfaces:** las tablas de la spec §8: `variant_costs`, `inventory_movements` (con `tipo` en enum `movement_type`: `entrada, inicial, venta_local, anulacion_local, venta_online, anulacion_online, ajuste`), `purchases`, `purchase_items`. Además `products.precio_peinadora int null`, `products.precio_mayorista int null` y `store_settings.tope_descuento_vendedor int not null default 20 check (between 0 and 90)`. La migración inserta un movimiento `inicial` por cada variante con stock > 0 (costo nulo, `stock_resultante = stock`). El seed fija costos con `inventory_entry`, ya en la Tarea 4, o con inserts directos en `variant_costs`, y agrega movimientos `inicial` coherentes.
- RLS: `variant_costs`, `inventory_movements`, `purchases` y `purchase_items` → solo admin. `precio_peinadora` y `precio_mayorista` son públicos (no son secretos de costo). Decisión: se leen en el POS.

- [ ] **Paso 1:** Tests:
  - para cada variante del seed, `stock = Σ inventory_movements.cantidad`.
  - anon y la vendedora reciben `[]` al leer `variant_costs` e `inventory_movements`.
  - el admin lee los costos del seed.
  - `tope_descuento_vendedor` es 20.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** `pnpm test:db` → PASA. Regenerar tipos.
- [ ] **Paso 5:** Commit `feat: esquema de inventario y costos`.

### Task 3: Dominio puro: costo promedio, precio por tipo de cliente y tope de descuento

**Archivos:**
- Crear: `src/lib/domain/costing.ts`, `src/lib/domain/customer-price.ts`
- Test: `src/lib/domain/costing.test.ts`, `customer-price.test.ts`

**Interfaces:**
- `weightedAverageCost(stock: number, cost: number | null, qty: number, unitCost: number): number` (4 decimales).
- `lineCost(qty: number, unitCost: number | null): number | null` (redondeado a peso; `null` si no hay costo).
- `type CustomerType = 'publico' | 'peinadora' | 'mayorista'`.
- `listPrice(t: CustomerType, p: PricingProduct & { precio_peinadora: number | null; precio_mayorista: number | null }, v: PricingVariant, now: Date): number`. Para público usa `variantPrice(...).final`. Para los otros, el precio especial del producto, o el público si es nulo. El descuento por fecha no aplica a los especiales.
- `discountPct(list: number, charged: number): number` (2 decimales) · `withinCap(list, charged, rol: 'admin' | 'vendedor', capPct: number): boolean`.

- [ ] **Paso 1:** Tests con estos valores:
  - `weightedAverageCost(10, 2000, 10, 2400)` → `2200`.
  - `weightedAverageCost(0, 2000, 5, 2500)` → `2500`.
  - `weightedAverageCost(3, null, 5, 2500)` → `2500`.
  - `weightedAverageCost(2350, 40.5, 1000, 44)` → `41.5448`.
  - `lineCost(150, 41.5448)` → `6232`.
  - `lineCost(2, null)` → `null`.
  - `listPrice('peinadora', {precio: 18900, precio_peinadora: 15000, …}, {precio: null}, now)` → `15000`.
  - `listPrice('mayorista', {precio_mayorista: null, precio: 18900, descuento_pct: 10, …})` → `17000` (cae al público con su descuento).
  - `listPrice('peinadora', {precio_peinadora: 15000, descuento_pct: 50, …})` → `15000`.
  - `withinCap(15000, 12000, 'vendedor', 20)` → true · `withinCap(15000, 11900, 'vendedor', 20)` → false · `withinCap(15000, 1, 'admin', 20)` → true.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: dominio de costos y precios por tipo de cliente`.

### Task 4: Entradas y ajustes de inventario (SQL)

**Archivos:**
- Crear: `supabase/migrations/20261129000008_inventory_ops.sql`
- Test: `tests/integration/inventory-ops.test.ts`

**Interfaces:**
- `inventory_entry(payload jsonb) returns uuid` (solo admin). Payload: `{ proveedor?, fecha?, nota?, idempotency_key, items: [{ variant_id, cantidad > 0, costo_unitario ≥ 0 }] }`. Bloquea las variantes con `for update`, recalcula `variant_costs` con la fórmula de las restricciones globales, sube el stock e inserta el movimiento `entrada` con `stock_resultante`. Es idempotente.
- `inventory_adjust(p_variant uuid, p_cantidad int, p_motivo text, p_tipo text default 'ajuste') returns jsonb` (solo admin). `p_cantidad ≠ 0`, el motivo es obligatorio, y si el stock quedaría < 0 devuelve `{ok:false, error:'negative_stock', stock}`. Copia el costo vigente.
- `inventory_revalue(p_variant uuid, p_costo numeric, p_motivo text)` (solo admin): fija el costo promedio y registra un movimiento `ajuste` de cantidad 0 con el motivo.

- [ ] **Paso 1:** Tests:
  - entrada 10 @ 2000 sobre stock 0 → costo 2000 y stock 10; luego 10 @ 2400 → costo 2200 y stock 20; movimientos con `stock_resultante` 10 y 20.
  - entrada de gramos 1000 g @ 44 sobre 2350 g @ 40,5 → costo 41,5448.
  - `inventory_adjust(-3, 'daño')` → stock 17 y movimiento con `costo_unitario` 2200.
  - `inventory_adjust(-50)` → `negative_stock` sin cambios.
  - motivo vacío → error.
  - la misma `idempotency_key` dos veces → una sola entrada.
  - una vendedora no puede ejecutar ninguna de las tres funciones.
  - después de todo, `stock = Σ movimientos`.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: entradas, ajustes y revalorización`.

### Task 5: Admin → Inventario (tabla, entrada, ajuste, kardex, CSV de entradas)

**Archivos:**
- Crear: `src/app/admin/(protegido)/inventario/page.tsx`, `inventario/entrada/page.tsx`, `inventario/[variantId]/page.tsx` (kardex), `inventario/actions.ts`, `src/components/admin/EntryForm.tsx`, `AdjustDialog.tsx`, `src/lib/csv/entries.ts`, `src/lib/admin/inventory.ts`
- Test: `src/lib/csv/entries.test.ts`, `src/components/admin/EntryForm.test.tsx`, `tests/integration/inventory-admin.test.ts`

**Interfaces:**
- `fetchInventory(client, filter: { categoria?; poco?: boolean; sinCosto?: boolean })` → filas `{ variantId, producto, color, unidad, stock, costo: number | null, valor: number | null, precios: { publico; peinadora; mayorista }, margenes: { publico; peinadora; mayorista } | null }`.
- `fetchKardex(client, variantId, page)`.
- `parseEntriesCsv(text, catalog)` → `{ items: { variantId; label; cantidad; costo_unitario }[]; errors: RowError[] }`. Columnas: `variante_id, producto, color_codigo, cantidad, costo_unitario`, con la variante identificada por ID o por producto + código de color.
- Actions: `createEntry(payload)`, `adjustStock(variantId, cantidad, motivo)`, `revalue(variantId, costo, motivo)`.

- [ ] **Paso 1:** Tests:
  - `parseEntriesCsv` resuelve la variante por ID y por "Cabello Jumbo Premium" + "27".
  - un producto inexistente da error con la fila correcta; una cantidad 0 da error.
  - `EntryForm` muestra en vivo el costo promedio resultante de cada línea con `weightedAverageCost`; con Pelo Pesado, cantidades en gramos y "costo por gramo".
  - integración: `fetchInventory` devuelve el valor = stock × costo, y `sinCosto` filtra solo las variantes sin costo.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar (navegación del admin: "Inventario"). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: admin de inventario, entradas y kardex`.

### Task 6: CSV de catálogo con costo y precios especiales; formulario de producto

**Archivos:**
- Modificar: `src/lib/csv/columns.ts` (agregar al final `costo`, `precio_peinadora`, `precio_mayorista`), `parse.ts`, `plan-import.ts` (plan de `costChanges` y movimientos `inicial`/`ajuste`), `export.ts`, `apply.ts` (usa `inventory_adjust` y `inventory_revalue`, y para variantes nuevas un movimiento `inicial` con costo), `src/app/admin/(protegido)/importar/*` (la vista previa lista los cambios de costo)
- Modificar: `src/lib/admin/products.ts`, `src/components/admin/ProductForm.tsx` (precios peinadora y mayorista), `VariantEditor.tsx` (sin costo: el costo se edita en Inventario)
- Test: `src/lib/csv/plan-import.test.ts`, `tests/integration/import.test.ts`, `tests/integration/admin-products.test.ts`

**Interfaces:** `ImportPlan` suma `costChanges: { variantId; from: number | null; to: number }[]` y las variantes nuevas llevan `costo`. `applyImport`: los cambios de stock de variantes existentes se aplican como `inventory_adjust(diff, 'ajuste por CSV')` (ya no con `update` directo); los cambios de costo, con `inventory_revalue(…, 'revalorización por CSV')`; las variantes nuevas con stock crean un movimiento `inicial` y su costo.

- [ ] **Paso 1:** Tests:
  - una fila nueva con `costo` 2000 y stock 10 → `variantCreates[0].costo = 2000`; tras aplicar, `variant_costs` 2000 y movimiento `inicial` de 10.
  - una variante existente con stock 40 → 35 → movimiento `ajuste` −5 con motivo "ajuste por CSV" y `stock = Σ movimientos`.
  - un costo 2000 → 2100 → aparece en `costChanges`, queda revalorizado y su movimiento tiene cantidad 0.
  - `precio_peinadora` y `precio_mayorista` hacen ida y vuelta (exportar → importar = sin cambios).
  - archivos sin las columnas nuevas siguen funcionando.
  - `saveProductCore` guarda los precios especiales.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: CSV con costos y precios especiales`.

### Task 7: Caja diaria (SQL y pantallas)

**Archivos:**
- Crear: `supabase/migrations/20261129000009_cash.sql`, `src/app/pos/caja/page.tsx` (abrir, salidas, cerrar), `src/app/admin/(protegido)/caja/page.tsx` (abierta + historial + corregir), `src/lib/pos/cash.ts`
- Test: `tests/integration/cash.test.ts`, `src/components/pos/CloseCash.test.tsx`

**Interfaces:**
- Tablas `cash_sessions` y `cash_movements` (spec §8). Índice único parcial: a lo sumo una caja con `cerrada_at is null`. `cash_movements.tipo in ('gasto','retiro')`.
- `cash_open(p_base int) returns uuid` (staff; error `already_open` si ya hay una abierta).
- `cash_withdraw(p_tipo text, p_monto int, p_motivo text)` (staff; exige caja abierta).
- `cash_summary(p_session uuid default null) returns jsonb` (staff; caja abierta por defecto) → `{ id, abierta_por, abierta_at, base, ventas: { efectivo, nequi, daviplata }, salidas: { gasto, retiro }, efectivo_esperado }`. Sin costos.
- `cash_close(p_efectivo_contado int, p_nequi int null, p_daviplata int null, p_nota text)` (staff): bloquea la caja con `for update`, calcula y guarda el esperado y la diferencia.
- `cash_correct(p_session, p_efectivo_contado, p_nota)` (solo admin): guarda `corregida_por` y `corregida_at`.
- Las ventas del POS (Task 8) y los pedidos entregados (Task 9) se suman en `cash_summary` según `cash_session_id`.

- [ ] **Paso 1:** Tests:
  - abrir con 50.000 → `efectivo_esperado` 50.000; una segunda apertura → `already_open`.
  - gasto 10.000 → esperado 40.000; cerrar con 38.000 → diferencia −2.000.
  - una vendedora no puede `cash_correct`.
  - cerrar sin caja abierta → error.
  - `CloseCash` muestra el esperado y la diferencia en vivo al digitar lo contado.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: caja diaria`.

### Task 8: Ventas del POS (SQL)

**Archivos:**
- Crear: `supabase/migrations/20261129000010_pos.sql`, `src/lib/pos/sale.ts` (armado del payload y validación previa en TS)
- Test: `tests/integration/pos.test.ts`, `src/lib/pos/sale.test.ts`

**Interfaces:**
- Tablas `sales` y `sale_items` (spec §8, con `tipo_cliente`), con secuencia `V` desde 1001.
- `pos_create_sale(payload jsonb) returns jsonb` (staff). Payload: `{ idempotency_key, tipo_cliente, medio_pago, items: [{ variant_id, cantidad, precio_unitario }] }`. Hace en orden: verificar `is_staff()` activo; exigir caja abierta (`for update`); por cada ítem, bloquear la variante, validar las reglas de cantidad (`minimo`/`salto`), `stock ≥ cantidad` (si no, `{ok:false, error:'no_stock', variant_id, stock}`), calcular el `precio_lista` en SQL con la misma regla que `listPrice` y validar el tope si el rol es vendedor (si no, `discount_cap`); calcular el total de la línea (`round(precio×cant)`, por peso a la centena) y el costo (copia de `variant_costs`); insertar la venta, las líneas y los movimientos `venta_local`; bajar el stock. Devuelve `{ ok, numero, total, items: [sin costos] }`. Idempotente.
- `pos_void_sale(p_sale uuid, p_motivo text)` (solo admin): devuelve el stock con `anulacion_local` al costo de la línea y marca la venta anulada.
- `pos_today() returns jsonb` (staff): ventas de la caja abierta `{ numero, hora, total, medio_pago, tipo_cliente, vendedora }` (sin costos).
- `pos_quick_adjust(p_variant, p_cantidad, p_motivo)`: alias de `inventory_adjust`, solo admin.
- `sale.ts`: `buildSalePayload(lines, tipo, medio, key)` y `validateSaleLocally(lines, rol, cap)` → mensajes de error en español para la interfaz.

- [ ] **Paso 1:** Tests:
  - sin caja abierta → `no_open_cash`.
  - venta de 2 Jumbo 1B a público → total 37.800, `costo_total` = 2 × costo, stock −2, movimiento `venta_local`; `pos_today` no expone costos (`JSON.stringify` sin "costo").
  - peinadora con `precio_peinadora` 15.000 → `precio_lista` 15.000.
  - vendedora cobra 11.900 con lista 15.000 y tope 20% → `discount_cap`; el admin con el mismo precio → ok.
  - Pelo Pesado 120 g → `invalid_qty`; 150 g → total 12.000.
  - **concurrencia:** stock 1 y dos `pos_create_sale` en `Promise.all` → exactamente una ok y la otra `no_stock`; stock final 0.
  - una vendedora con `tipo_cliente` 'mayorista' y precio por debajo del mayorista −20% → `discount_cap`.
  - la misma `idempotency_key` → una sola venta.
  - `pos_void_sale` por una vendedora → prohibido; por el admin → stock restituido, la venta sale de `pos_today` y `stock = Σ movimientos`.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: ventas del POS en SQL`.

### Task 9: Pedidos online en el inventario y la caja

**Archivos:**
- Crear: `supabase/migrations/20261129000011_orders_inventory.sql` (reemplaza `set_order_status`)
- Modificar: `src/app/admin/(protegido)/pedidos/actions.ts`, `src/components/admin/OrderStatusControl.tsx` (al entregar pide medio de pago), `OrderPanel.tsx`
- Test: `tests/integration/db.test.ts` (los casos existentes deben seguir pasando), `tests/integration/orders-inventory.test.ts`, `src/components/admin/OrderStatusControl.test.tsx`

**Interfaces:**
- `orders` suma `medio_pago`, `entregado_at` y `cash_session_id`; `order_items` suma `costo_unitario`.
- Firma nueva: `set_order_status(p_order uuid, p_status order_status, p_force boolean default false, p_medio_pago text default null) returns jsonb`.
  - Confirmar: como hoy, más movimiento `venta_online` por lo descontado y copia del costo.
  - Cancelar un confirmado: `anulacion_online` al costo copiado.
  - Entregar: exige `p_medio_pago` (si no, `{ok:false, error:'payment_required'}`). Descuenta lo pendiente (`cantidad − cantidad_descontada`): si no alcanza → `{ok:false, error:'shortage_on_delivery', shortages}` con el mensaje de la spec. Si alcanza, movimientos `venta_online` y copia del costo de esas unidades (costo promedio ponderado de la línea si salió en dos momentos). Fija `entregado_at` y asocia `cash_session_id` de la caja abierta (cualquier medio de pago).
- `OrderStatusControl` al pulsar "Marcar entregado" muestra tres botones de medio de pago.

- [ ] **Paso 1:** Tests:
  - confirmar 3 → movimiento −3 con costo; cancelar → +3 al mismo costo.
  - un ítem bajo pedido entregado sin stock → `shortage_on_delivery`; tras una entrada de 5 → entregar ok, stock −cantidad y costo copiado = costo de la entrada.
  - confirmar "igual" con 2 de 3 y entregar después de entrar 1 → la línea queda con costo ponderado de las 3.
  - entregar sin medio de pago → `payment_required`.
  - entregar en efectivo con caja abierta → `cash_summary.ventas.efectivo` incluye el subtotal del pedido.
  - `OrderStatusControl` pide medio de pago y llama `change('entregado', false, 'nequi')`.
  - las pruebas viejas de `db.test.ts` pasan ajustadas a la firma nueva.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar. **Paso 4:** → PASA. **Paso 5:** Commit `feat: pedidos online integrados al inventario y la caja`.

### Task 10: Pantalla del POS (`/pos`)

**Archivos:**
- Crear: `src/app/pos/layout.tsx` (exige `requireStaff`; barra con estado de caja, nombre y salir), `src/app/pos/page.tsx`, `src/app/pos/actions.ts`, `src/components/pos/ProductPicker.tsx`, `SaleLines.tsx`, `CustomerTypeSwitch.tsx`, `PaymentBar.tsx`, `SaleReceipt.tsx`, `TodaySales.tsx`, `src/lib/pos/store.ts` (venta en curso con Zustand, sin persistir)
- Test: `src/components/pos/*.test.tsx`, `e2e/pos.spec.ts`

**Interfaces:**
- `usePosSale` (store): `{ tipo, lines: { variantId; name; color; unit; min; step; qty; listPrice; price; maxQty }[], medio, recibido }` con las acciones `add`, `setQty`, `setPrice`, `setTipo` (recalcula `listPrice` y deja `price = listPrice`), `clear`.
- Actions: `searchForPos(q)` (sin costos; incluye precios público, peinadora y mayorista, stock, unidad y reglas), `createSale(payload)` → `pos_create_sale`, `today()` → `pos_today`, `voidSale(id, motivo)` (admin).
- `SaleReceipt` arma un enlace `https://wa.me/?text=…` con el resumen.

- [ ] **Paso 1:** Tests de componentes:
  - cambiar Público → Peinadora recalcula las líneas a 15.000.
  - el % de descuento sobre el tope muestra "Descuento máximo 20%" y deshabilita "Cobrar" para la vendedora.
  - una línea de Pelo Pesado usa el stepper de 50 g.
  - en efectivo, recibido 50.000 sobre un total 37.800 → "Vuelta $12.200".
  - sin caja abierta → "Abre la caja para vender" con un enlace a `/pos/caja`.
  - un producto con stock 0 muestra la frase literal de la spec (para la vendedora).
  - el recibo muestra `V1001`, el total y el enlace de WhatsApp.
  - **solo para el admin**, una línea con precio por debajo del costo muestra "Por debajo del costo" (`searchForPos` incluye el costo solo si el rol es admin; para la vendedora el campo ni siquiera viene).
  - el admin ve "Anular" en las ventas de hoy (pide motivo); la vendedora no.
- [ ] **Paso 2:** e2e `pos.spec.ts` (local, con seed y una vendedora creada en el setup): login de la vendedora → aterriza en `/pos` → abrir caja con 50.000 → buscar "jumbo" → 1B ×2 → Efectivo → Cobrar → ver `V1…` → cerrar caja contando 87.800 → diferencia $0. Además, `/admin` con la vendedora redirige a `/pos`.
- [ ] **Paso 3:** → FALLAN. **Paso 4:** Implementar (móvil primero, tema C). **Paso 5:** → PASAN.
- [ ] **Paso 6:** Commit `feat: pantalla del POS`.

### Task 11: Reportes

**Archivos:**
- Crear: `supabase/migrations/20261129000012_reports.sql`, `src/app/admin/(protegido)/reportes/page.tsx`, `reportes/export/route.ts`, `src/lib/admin/reports.ts`, `src/components/admin/ReportFilters.tsx`
- Test: `tests/integration/reports.test.ts`, `src/lib/admin/reports.test.ts`

**Interfaces:**
- Vista `sales_lines_v` (solo admin) que une las líneas de ventas del POS no anuladas y las de pedidos entregados, con: `fecha` (día de Bogotá de la venta o de `entregado_at`), `canal` ('local'|'online'), `tipo_cliente`, `medio_pago` (pedidos viejos: 'desconocido'), `numero`, producto, color, cantidad, unidad, `precio_lista`, `precio_unitario`, total, costo (nulo si no hay), ganancia, vendedora.
- `report_summary(p_desde date, p_hasta date, p_canal text, p_tipo text) returns jsonb` → `{ ventas, base, ganancia, margen, n_ventas, ticket_promedio, descuentos, perdidas, gastos, ganancia_neta, por_medio: {…, fuera_de_caja}, lineas_sin_costo }`. `perdidas` = Σ |ajustes negativos| × costo con motivo distinto de "ajuste por CSV" y "revalorización"; `gastos` = Σ `cash_movements` tipo gasto.
- `report_daily(...)` → filas por día. `report_top(..., p_por 'cantidad'|'ingreso'|'ganancia', p_limit)`.
- `toCsvDaily(rows)` y `toCsvLines(rows)` en `reports.ts` (con BOM).

- [ ] **Paso 1:** Tests de integración con datos sembrados en el test:
  - una venta local de 2 a 18.900 con costo 9.000 c/u y un pedido online entregado de 1 a 15.900 con costo 7.000 → ventas 53.700, base 25.000, ganancia 28.700.
  - una venta anulada → excluida.
  - una venta creada a las 23:30 de Bogotá (con `created_at` forzado a 04:30Z) → cuenta en el día de Bogotá.
  - filtro canal 'local' → solo el POS; filtro tipo 'peinadora' → solo esas ventas.
  - un ajuste −2 por daño a costo 2.200 → `perdidas` 4.400.
  - un gasto de 10.000 → `gastos` 10.000.
  - `ganancia_neta` = ganancia − 4.400 − 10.000.
  - una variante sin costo → `lineas_sin_costo` 1.
  - unitarios: `toCsvLines` produce el encabezado exacto de la spec §6.4.
- [ ] **Paso 2:** → FALLA. **Paso 3:** Implementar la página (tarjetas, medios, tabla por día o mes, más vendidos, aviso de sin costo, botones Exportar). **Paso 4:** → PASA.
- [ ] **Paso 5:** Commit `feat: reportes de ventas, base y ganancia`.

### Task 12: Cierre (README, seed, verificación)

**Archivos:**
- Modificar: `README.md` (roles, POS, caja, costos, entradas y la recomendación de usar Entradas en vez del CSV de catálogo), `supabase/seed.sql` (una vendedora de ejemplo solo para desarrollo, documentada en `.env.dev-admin`), navegación del admin (Inventario, Caja, Reportes, Equipo y "Abrir POS"), `src/lib/admin/settings.ts` y `SettingsForm.tsx` (campo "Tope de descuento para vendedoras (%)", 0–90, con su prueba en `SettingsForm.test.tsx`: 95 → error).

- [ ] **Paso 1:** `pnpm lint && pnpm vitest run && pnpm test:db && pnpm build && pnpm exec playwright test` → todo PASA.
- [ ] **Paso 2:** Revisión visual a 375px del POS (venta completa, peso, peinadora, caja) y a 1280px de Inventario y Reportes.
- [ ] **Paso 3:** Commit `chore: README y cierre del POS e inventario`.
