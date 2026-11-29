# Ventas en el local (POS), inventario, caja y reportes — Documento de diseño

Fecha: 2026-11-29 · Estado: borrador para aprobación
Se construye sobre la tienda existente (rama `feat/tema-c`). Ver `docs/superpowers/specs/2026-11-28-tienda-belleza-design.md`.

## 1. Intención y porqué

Hoy las ventas del local se anotan en un cuaderno: producto, cantidad, precio por unidad, total, costo de esa venta, ganancia y fecha. Después se pasan a Excel para sacar ventas y ganancias por día y por mes, cuánto del dinero es "base" (costo recuperado) y cuánto es ganancia, y los productos más vendidos. La tienda online lleva su propio stock.

El objetivo es que **un solo sistema lleve el inventario real** del local y de la tienda online, **registre las ventas del local** (incluidas las de vendedoras), **cuadre la caja** del día y **reemplace el cuaderno y el Excel** con reportes automáticos.

El dueño no es contador. El sistema debe ser simple y cada número debe poder explicarse ("¿de dónde salió esta ganancia?").

## 2. Metas, no-metas y anti-metas

**Metas**
- Costo de compra por producto/color, con **costo promedio ponderado** que se recalcula en cada entrada de mercancía.
- **Entradas de mercancía** (compras al proveedor) que suben el stock y ajustan el costo.
- **POS** para vender en el local desde el celular: producto, cantidad o gramos, precio con descuento, medio de pago (efectivo, Nequi, Daviplata). Descuenta del mismo inventario que la tienda online.
- **Caja diaria**: apertura con base en efectivo, cierre con conteo y diferencia.
- **Pedidos online** integrados a la contabilidad al marcarse "Entregado".
- **Reportes** por día, mes o rango: ventas, base, ganancia, medios de pago, canal (local/online) y más vendidos, exportables a Excel.
- **Roles**: administrador (todo) y vendedora (solo POS y caja; no ve costos ni ganancias).
- CSV de catálogo con **precio de compra** además del de venta.

**No-metas (v1)**
- Facturación electrónica DIAN, IVA o impuestos, contabilidad formal (PUC, balances).
- Cuentas por pagar a proveedores, créditos o fiados a clientes, nómina.
- Varias sedes o varias cajas abiertas a la vez.
- Impresora térmica o lector de código de barras (el diseño no debe impedirlos después).
- Devoluciones parciales de una venta (en v1 se anula la venta completa y se vuelve a hacer).

**Anti-metas**
- Que la ganancia de ventas pasadas cambie cuando llega mercancía a otro precio.
- Que una vendedora pueda ver costos o ganancias, o anular ventas.
- Que el stock del local y el de la tienda online diverjan.
- Que un número de los reportes no se pueda rastrear hasta la venta, entrada o ajuste que lo produjo.
- Que el POS sea lento o tenga muchos pasos (en el local hay clientas esperando).

## 3. Restricciones

- Mismo stack: Next.js 16, Supabase (Postgres/RLS/Auth/Storage), Vercel. COP, zona `America/Bogota`, español de Colombia.
- Stock en unidades o en **gramos** (venta por peso ya existe: `products.unidad/minimo/salto`). El costo de un producto por peso es **por gramo**.
- Toda operación que mueve stock o dinero debe ser **atómica** (función SQL), igual que `set_order_status` hoy.
- El domicilio lo cobra el domiciliario: **no** entra en ventas ni ganancias.

## 4. Enfoques considerados

1. **Integrado en la app, con el inventario como registro de movimientos — ELEGIDO.** Un POS en `/pos`, y Inventario, Caja y Reportes en `/admin`. Cada cambio de stock es un movimiento con quién, cuándo, cantidad, costo y referencia. Así hay un solo inventario y cada número es rastreable.
2. POS externo (Loyverse, Alegra, Siigo) sincronizado. Descartado: dos inventarios, la venta por gramos no encaja y hay mensualidad.
3. Solo guardar ventas y exportarlas. Descartado: no hay inventario, caja ni costo promedio.

Elegido por el dueño: **enfoque 1** y **costo promedio ponderado**.

## 5. Conceptos y reglas

### 5.1 Costo promedio ponderado (decidido por el dueño)
- Cada variante tiene un `costo_promedio` (por unidad o por gramo).
- En cada **entrada**: `costo_nuevo = (stock_actual × costo_actual + cantidad × costo_entrada) ÷ (stock_actual + cantidad)`. Si `stock_actual ≤ 0` o no hay costo previo, `costo_nuevo = costo_entrada`.
- Ventas y ajustes **no** cambian el costo promedio. Usan el costo vigente y lo **copian** en la línea de venta o movimiento.
- Precisión: el costo se guarda con 4 decimales (por gramo puede ser $40,0000). En pantalla se redondea a pesos.
- Ejemplo: 10 a $2.000 más 10 a $2.400 da costo $2.200. Una venta a $4.000 tiene costo $2.200 y ganancia $1.800.

### 5.2 Movimientos de inventario
Toda variación del stock crea un movimiento (tabla `inventory_movements`) con: variante, tipo, cantidad con signo (+ entra, − sale), costo unitario copiado, precio unitario (si es venta), referencia (entrada, venta, pedido), usuario, fecha y nota.

Tipos:

| Tipo | Cuándo | Cantidad |
|---|---|---|
| `entrada` | se registra una compra al proveedor | + |
| `inicial` | stock inicial al importar por CSV o al crear el producto | + |
| `venta_local` | venta del POS | − |
| `anulacion_local` | se anula una venta del POS | + |
| `venta_online` | pedido online **confirmado** (como hoy) | − |
| `anulacion_online` | pedido online confirmado que se cancela (como hoy) | + |
| `ajuste` | daño, pérdida, conteo físico, corrección | ± (con motivo obligatorio) |

`product_variants.stock` sigue siendo la cifra de stock que leen la tienda y el POS. Se actualiza **en la misma transacción** que el movimiento. Habrá una verificación (prueba) de que `stock = suma de movimientos`.

### 5.3 Venta reconocida (para reportes)
- **Local:** al cobrar en el POS. Fecha = fecha de la venta (Bogotá).
- **Online:** al marcar el pedido **"Entregado"**. Fecha = fecha de entrega. El stock ya salió al confirmar (sin cambio respecto a hoy).
- **Costo de una venta online:** el costo promedio **al confirmar** (cuando sale el stock), copiado en `order_items.costo_unitario`. Para ítems **bajo pedido** (sin stock al confirmar), el costo se copia **al entregar**.
- **Ítems bajo pedido y confirmados "igual" con faltante** *(decisión del diseñador)*: al **entregar**, las unidades que no salieron al confirmar (`cantidad − cantidad_descontada`) salen ahora, con un movimiento `venta_online` al costo vigente. Si al entregar aún no hay stock suficiente, **no se deja entregar**: el admin ve "Falta stock de X: registra la entrada de mercancía o un ajuste". Así el stock siempre es la suma de movimientos y nunca queda negativo.
- **Ganancia** = total cobrado − costo. Si hubo descuento, baja la ganancia y la base queda igual (como en el cuaderno).
- **Base (costo recuperado)** = suma de costos de lo vendido.
- **Ganancia neta** *(decisión del diseñador)*: los reportes muestran la **ganancia de ventas** (la del cuaderno) y además **pérdidas de inventario** (ajustes negativos por daño o pérdida, al costo) y **gastos de caja** (salidas tipo "gasto"). Ganancia neta = ganancia de ventas − pérdidas − gastos. Los **retiros** (sacar efectivo para el dueño o para consignar) no son gasto y no restan.

### 5.4 Medios de pago
`efectivo`, `nequi`, `daviplata`. Una venta tiene **un** medio de pago (los pagos mixtos quedan fuera de v1). Al marcar un pedido online como "Entregado" se pide el medio de pago.

### 5.5 Caja diaria
- Una sola caja abierta a la vez (un local).
- **Apertura:** base inicial en efectivo, quién y cuándo.
- **Durante el día:** suman las ventas del POS; los pedidos online entregados con pago en efectivo **mientras la caja está abierta** quedan asociados a esa caja. Se permiten **salidas de efectivo** de dos tipos, **gasto** o **retiro**, con monto y motivo *(decisión del diseñador: es común y sin ellas la caja nunca cuadra)*.
- **Cierre:** el sistema muestra `efectivo esperado = base + ventas en efectivo − salidas` y los totales esperados de Nequi y Daviplata. *(Decisión del diseñador)* Los esperados de Nequi y Daviplata incluyen, igual que el efectivo, las ventas del POS **y** los pedidos online entregados con ese medio mientras la caja estaba abierta. Quien cierra digita el efectivo contado (obligatorio) y, opcionalmente, lo visto en Nequi y Daviplata. Se guarda la **diferencia** y una nota.
- Una venta del POS **requiere caja abierta**. Si no hay, el POS pide abrirla.
- Un pedido online en efectivo entregado **sin caja abierta** queda registrado sin caja y aparece en reportes como "efectivo fuera de caja" *(decisión del diseñador)*.

### 5.6a Tipo de cliente y precios especiales (decidido por el dueño)
- En el local también venden a **peinadoras** y **mayoristas** con precio especial.
- Cada producto tiene, además del precio público, un **precio peinadora** y un **precio mayorista** opcionales (por gramo en productos por peso). Si están vacíos, se usa el precio público.
- *(Decisión del diseñador)* Los precios especiales van **por producto** (no por color) y **solo se usan en el POS**. La tienda online sigue con precio público (los precios privados para cuentas quedan para después, como se decidió en la tienda).
- *(Decisión del diseñador)* El descuento por fecha de la tienda (§ precio vigente) aplica **solo al precio público**. Los precios peinadora y mayorista son fijos.
- *(Decisión del diseñador)* Sin cantidad mínima para el precio mayorista en v1: la vendedora elige el tipo de cliente.
- En el POS, al comenzar una venta se elige **Cliente: Público / Peinadora / Mayorista** (por defecto Público). El precio de lista de cada línea es el del tipo elegido, y cambiar el tipo recalcula las líneas.
- El precio especial **no cuenta como descuento**. "Descuentos otorgados" solo mide lo rebajado por debajo del precio de lista del tipo de cliente.
- Cada venta guarda el tipo de cliente. Los reportes se pueden filtrar y agrupar por tipo de cliente.

### 5.6 Descuentos en el POS *(decisión del diseñador)*
- Cada línea muestra el **precio de lista** del tipo de cliente elegido (para público, la misma regla de precio de la tienda, con descuentos vigentes). Se puede poner un **precio final** menor o un **% de descuento**.
- Se guardan precio de lista y precio cobrado, para reportar "descuentos otorgados".
- Una vendedora puede dar descuento hasta un **tope configurable** (por defecto 20%). El admin no tiene tope.
- No se puede vender por debajo de $0. Vender por debajo del costo se permite, pero el POS muestra una advertencia **solo al admin**.

### 5.7 Stock insuficiente en el POS *(decisión del diseñador)*
- Igual que en la tienda: no se puede vender más de lo que hay. Los productos por peso siguen las reglas de mínimo y salto.
- Si en el local tienen el producto en la mano pero el sistema dice 0, el **admin** puede hacer un **ajuste rápido** desde el POS (con motivo). Una vendedora ve: "Sin stock en el sistema: pide a la administradora un ajuste".

### 5.8 Anular ventas *(decisión del diseñador)*
- Solo el admin anula una venta del POS, con motivo. Se devuelve el stock al **costo con que salió** (movimiento `anulacion_local`). La venta queda marcada como anulada y sale de los reportes.
- Si la caja de esa venta sigue abierta, el efectivo esperado se recalcula. Si ya se cerró, la anulación aparece en reportes como "anulada después del cierre", sin tocar el cierre guardado.

### 5.9 Roles
- `admin`: todo lo de hoy, más inventario, entradas, ajustes, costos, caja (abrir, cerrar, ver históricos), anular ventas, reportes y gestión de usuarios.
- `vendedor`: solo `/pos` y la caja del día (abrir, ver sus totales sin costos, registrar salidas, cerrar). No ve costos, ganancias, reportes, ni el resto del admin.
- El admin crea y desactiva vendedoras desde Admin → Equipo (nombre, correo y contraseña inicial). Cada venta y cada cierre guarda quién lo hizo.
- *(Decisión del diseñador)* Hay **un solo inicio de sesión** (`/admin/login`, con correo y contraseña como hoy). Después de entrar, la vendedora va a `/pos` y el admin a `/admin` (que tiene un acceso al POS). Una persona tiene un solo rol.
- *(Decisión del diseñador)* Desactivar a una vendedora la **saca de inmediato**: todas las funciones del POS y la caja verifican `staff.activo` en cada llamada, no solo al iniciar sesión.
- *(Decisión del diseñador)* Una vendedora **no** puede reabrir ni corregir un cierre. El admin puede **corregir un cierre** (contado y nota), y la corrección queda registrada con quién y cuándo.

## 6. Pantallas

### 6.1 POS (`/pos`, móvil primero)
- Arriba: estado de la caja (abierta por X desde hh:mm) y botón de cierre.
- Buscador grande (misma búsqueda tolerante a tildes que la tienda) y accesos rápidos a los productos más vendidos.
- Al tocar un producto: elegir color (si tiene) y cantidad o gramos (control con mínimo y salto). Se agrega a la venta actual.
- Venta actual: líneas con cantidad editable, precio de lista y precio final editable (respeta el tope), total por línea y total general.
- Tipo de cliente arriba de la venta: **Público / Peinadora / Mayorista**.
- Medio de pago (3 botones grandes). Para efectivo, campo opcional "recibido" que calcula la **vuelta**.
- **Cobrar**: registra la venta (número `V1001…`), muestra el resumen y ofrece "Enviar resumen por WhatsApp" (enlace `wa.me` con el detalle, sin número fijo) y "Nueva venta".
- Ventas de hoy (de la caja abierta): lista con número, hora, total y medio de pago. Sin costos para la vendedora.

### 6.2 Admin → Inventario
- Tabla por producto/color: stock, costo promedio, valor del inventario (stock × costo), precios (público, peinadora, mayorista) y margen % de cada uno. Filtros: categoría, poco stock, sin costo.
- **Nueva entrada**: proveedor (texto opcional), fecha, líneas (producto/color, cantidad o gramos, costo unitario). Al guardar: movimientos `entrada`, stock y costo promedio recalculados. También se puede importar desde CSV (§7.2).
- **Ajuste**: producto/color, cantidad ± y motivo (daño, pérdida, conteo, otro).
- **Historial (kardex)** por producto/color: todos los movimientos con fecha, tipo, cantidad, costo, referencia, usuario y stock resultante.

### 6.3 Admin → Caja
- Caja abierta, si hay: base, totales por medio, salidas y esperado.
- Historial de cierres: fecha, quién abrió y cerró, esperado vs. contado, diferencia y nota.

### 6.4 Admin → Reportes
- Selector de rango (hoy, ayer, esta semana, este mes, mes anterior, personalizado), filtro de canal (todo, local, online) y de tipo de cliente (todos, público, peinadora, mayorista; online siempre es público).
- Tarjetas: ventas, base (costo), ganancia, margen %, número de ventas, ticket promedio, descuentos otorgados.
- Por medio de pago: efectivo, Nequi, Daviplata (y "efectivo fuera de caja").
- Por día: tabla de fecha, ventas, base, ganancia y número de ventas. Por mes cuando el rango es largo.
- Más vendidos: por cantidad, por ingreso y por ganancia.
- **Exportar** (CSV que abre en Excel): resumen por día y detalle de líneas vendidas (fecha, canal, número, producto, color, cantidad, unidad, precio lista, precio cobrado, total, costo, ganancia, medio de pago, vendedora).
- Aviso si hay ventas con productos **sin costo** (la ganancia de esas líneas no es confiable).

### 6.5 Admin → Pedidos (cambio)
- "Marcar entregado" pide el **medio de pago**. El resto queda igual.

### 6.6 Admin → Equipo
- Lista de usuarios (nombre, correo, rol, activo). Crear vendedora, desactivar, cambiar contraseña.

## 7. CSV

### 7.1 Catálogo (existente) — columnas nuevas `costo`, `precio_peinadora` y `precio_mayorista` (al final)
- `costo` = costo unitario (o por gramo) de esa fila (variante).
- `precio_peinadora` y `precio_mayorista` = precios especiales del producto (vacío = precio público). Son por producto: se toma el valor de la primera fila del producto, igual que el resto de columnas de producto.
- **Variante nueva con stock > 0:** se crea un movimiento `inicial` con ese costo como costo promedio inicial.
- **Variante existente:** si cambia `costo`, se **revaloriza** (el costo promedio pasa a ese valor) y queda un movimiento de 0 unidades tipo `ajuste` con motivo "revalorización por CSV". Si cambia `stock`, se crea un `ajuste` por la diferencia al costo vigente, con motivo "ajuste por CSV". La vista previa ya lista los cambios de stock y además listará los de costo.
- Para registrar compras normales se recomienda **Entradas** (§7.2), no el CSV de catálogo. El README y la pantalla de importar lo dicen.

### 7.2 Entradas de mercancía por CSV (nuevo)
Columnas: `variante_id` (opcional), `producto`, `color_codigo` (opcional), `cantidad`, `costo_unitario`. Se identifica la variante por ID o por producto y color. Hay vista previa con errores antes de aplicar. Se aplica como una sola entrada.

## 8. Modelo de datos (orientativo)

- `staff (user_id pk → auth.users, nombre, rol 'admin'|'vendedor', activo)`. Reemplaza `admins` (se migran como `admin`). `is_admin()` y un nuevo `is_staff()` leen de aquí.
- `variant_costs (variant_id pk, costo_promedio numeric(14,4), actualizado_at)`. Va **aparte** de `product_variants` para que RLS lo oculte de anon y vendedoras.
- `inventory_movements (id, variant_id, tipo, cantidad int, costo_unitario numeric(14,4), precio_unitario numeric(12,2) null, ref_tipo, ref_id, motivo, user_id, created_at, stock_resultante int)`.
- `purchases (id, proveedor, fecha, nota, user_id, created_at)` y `purchase_items (id, purchase_id, variant_id, cantidad, costo_unitario)`.
- `cash_sessions (id, abierta_por, abierta_at, base_inicial, cerrada_por, cerrada_at, efectivo_esperado, efectivo_contado, nequi_contado, daviplata_contado, diferencia, nota)`. Restricción: a lo sumo una con `cerrada_at is null`.
- `cash_movements (id, cash_session_id, tipo 'salida', monto, motivo, user_id, created_at)`.
- `products`: agregar `precio_peinadora`, `precio_mayorista` (nulos = precio público).
- `sales (id, numero 'V'||seq, cash_session_id, user_id, tipo_cliente 'publico'|'peinadora'|'mayorista', medio_pago, total, costo_total, descuento_total, anulada, anulada_por, anulada_at, motivo_anulacion, created_at)`.
- `sale_items (id, sale_id, variant_id, product_id, nombre_snapshot, color_snapshot, unidad, cantidad, precio_lista, precio_unitario, total, costo_unitario, costo_total)`.
- `orders`: agregar `medio_pago`, `entregado_at`, `cash_session_id`. `order_items`: agregar `costo_unitario`.
- `store_settings`: agregar `tope_descuento_vendedor` (por defecto 20).

### 8.1 Funciones SQL (atómicas, security definer, con chequeo de rol)
- `inventory_entry(payload)` (admin): entrada con sus líneas. Recalcula costo promedio, crea movimientos y sube stock.
- `inventory_adjust(variant, cantidad, motivo)` (admin).
- `pos_create_sale(payload, idempotency_key)` (staff): valida caja abierta, stock, reglas de cantidad y tope de descuento según rol. Crea la venta y sus líneas, copia el costo, crea movimientos y baja el stock. Es idempotente, como `create_order`.
- `pos_void_sale(sale_id, motivo)` (admin).
- `cash_open(base)`, `cash_withdraw(monto, motivo)`, `cash_close(contado…)` (staff).
- `set_order_status`: extender para **confirmar** (crear movimientos `venta_online` y copiar costo), **cancelar** (`anulacion_online`) y **entregar** (exigir medio de pago, fijar `entregado_at`, asociar caja si es efectivo y está abierta, copiar costo de ítems bajo pedido).
- Vistas o funciones de reporte que **excluyen** ventas anuladas y agrupan por fecha de Bogotá.

### 8.2 Seguridad
- Anon y vendedoras **no** leen `variant_costs`, `inventory_movements`, `purchases`, ni costos de `sale_items`/`order_items`.
- Las vendedoras usan el POS solo mediante funciones que devuelven datos sin costos (p. ej. `pos_today()`).
- `/pos` exige rol `staff` y `/admin` exige rol `admin` (el `/admin` actual pasa a exigir rol admin).

## 9. Migración de datos existentes
- El stock actual de cada variante entra como movimiento `inicial` **sin costo** (`costo_unitario` nulo). Inventario y reportes marcan esas variantes como **"sin costo"** hasta que el admin lo cargue (CSV de catálogo con `costo`, o editándolo en Inventario, que se trata como revalorización).
- Los pedidos online ya entregados antes de esta versión no tienen costo ni medio de pago. En reportes aparecen con medio "desconocido" y costo "sin dato".

## 10. Queda a criterio del constructor
- Librerías de gráficos (si se incluyen) y el diseño visual del POS dentro del tema C (móvil, botones grandes).
- Estructura de vistas o funciones de reporte, siempre que los números cuadren con las pruebas.
- Paginación y rendimiento del kardex.
- Formato exacto del resumen por WhatsApp del POS.

## 11. Pendiente del dueño (no bloquea)
- Costos de compra actuales de los productos (CSV de catálogo con `costo`).
- Lista de vendedoras (nombres y correos).
- Tope de descuento para vendedoras si no es 20%.
