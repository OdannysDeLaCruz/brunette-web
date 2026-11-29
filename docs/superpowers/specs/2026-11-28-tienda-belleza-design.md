# Tienda online de belleza — Documento de diseño

Fecha: 2026-11-28 · Estado: borrador para aprobación

## 1. Intención y porqué

Una empresa de belleza de **Valledupar, Colombia**, legalmente constituida y con marca propia, vende cabello sintético para trenzas, maquillaje, cuidado y accesorios. Tiene muchas referencias. Hoy vende sobre todo por recomendación: las **peinadoras** recomiendan productos a sus clientas, y esas **consumidoras finales** llegan a comprar con una indicación concreta ("el 1B, 3 paquetes"). También hay **negocios de corregimientos** que compran por volumen.

La tienda online es para la **consumidora final**. Debe permitirle encontrar rápido lo que le recomendaron, elegir color y cantidad, y enviar el pedido por **WhatsApp**, sin pasarela de pago. La sensación buscada es la de **Rappi**: simple a la vista, un detalle de producto sin ruido, un botón de agregar y un carrito claro. El diseño debe ser **moderno, bonito y con personalidad propia**, nunca con cara de plantilla genérica.

El dueño gestiona todo (productos, pedidos, banners, ajustes) desde un **admin** propio.

## 2. Metas, no-metas y anti-metas

**Metas (v1)**
- Que una consumidora encuentre un producto y su color, y envíe su pedido por WhatsApp en menos de un minuto desde el celular.
- Catálogo de muchas referencias, con varios colores por producto, cada color con sus propias fotos, stock y disponibilidad.
- Que cada pedido quede registrado (con número) antes de abrir WhatsApp, para que el dueño tenga historial y estados.
- Un admin usable por alguien no técnico, incluida la carga masiva por CSV.
- Desplegable en Vercel con base de datos Supabase.

**No-metas (v1, quedan para después)**
- Precios diferenciados para peinadoras o mayoristas, cuentas de cliente, códigos de referida y fidelización. La v1 maneja **solo precio público**. La base de datos debe permitir agregar esto después sin rehacer nada (ver 7.9).
- Pasarela de pago, facturación electrónica, cálculo automático de envío.
- App nativa.

**Anti-metas (fracaso aunque funcione)**
- Que se vea como una plantilla genérica de e-commerce o de Shopify.
- Que el detalle de producto se llene de ruido (pestañas, reseñas falsas, banners, pop-ups).
- Que el cliente vea un costo de domicilio inventado o un total "final" que luego cambia sin aviso.
- Que el dueño reciba pedidos por WhatsApp que no queden registrados en el sistema.
- Que publique precios mayoristas.

## 3. Restricciones

- Hosting: **Vercel**. Base de datos, autenticación y archivos: **Supabase**.
- Moneda: **COP**, formato `$18.900` (punto como separador de miles, sin decimales).
- Idioma de toda la interfaz: **español (Colombia)**.
- Uso principal en **celular** (mobile-first). Escritorio debe verse bien, pero es secundario.
- Sin pasarela de pago: el cierre es por WhatsApp.
- Logo y colores actuales de la marca: existen, pero aún no se han entregado y el dueño está abierto a ajustarlos. El sistema visual debe permitir cambiar la paleta en un solo lugar (tokens).

## 4. Enfoques considerados

1. **Una sola app Next.js con tienda y admin (`/admin`) — ELEGIDO.** Un único proyecto en Vercel, con Supabase para datos, auth e imágenes. Es más simple de mantener, la tienda es rápida y comparte bien (SEO y vista previa en WhatsApp), y el admin queda a la medida (CSV, colores con fotos, estados de pedido).
2. Tienda y admin como dos apps separadas. Descartado: duplica despliegue y mantenimiento sin beneficio a esta escala.
3. Tienda propia y Supabase Studio como admin. Descartado: es inusable para un dueño no técnico (colores con fotos, CSV, estados).

Elegido por el dueño: **enfoque 1**.

## 5. Dirección visual (decidida)

Dirección **"Pop Caribe"** (B en las propuestas), más la **barra de progreso de domicilio gratis** de la dirección C.

- **Carácter:** energético, joven, costeño, memorable. Bordes marcados (2px oscuros), sombra sólida desplazada en el buscador o en elementos clave (`3px 3px 0`), etiquetas tipo *sticker* ligeramente rotadas ("-15%", "¡Nuevo!", "★ HASTA -20%"), esquinas muy redondeadas (14–24px).
- **Paleta provisional** (se reemplaza o ajusta con la de la marca, conservando el contraste y la energía):
  - Fondo crema `#fff7ef` · Tinta/oscuro `#1d0f2b` · Primario fucsia `#ff3d7f` · Acento amarillo `#ffe14d` · Éxito `#0aa36b`.
  - Fondos pastel para tarjetas y categorías: `#ffd6e5`, `#c9f2e0`, `#e3d9ff`.
- **Tipografía:** *Bricolage Grotesque* (títulos, precios, botones; pesos 700–800, tracking negativo) + *Plus Jakarta Sans* (texto, metadatos).
- **Elementos clave:**
  - Header: logo, ícono de carrito con contador (pastilla oscura con texto amarillo) y buscador grande debajo ("¿Qué te vas a hacer hoy?").
  - Barra de domicilio gratis (de C): "🛵 Te faltan $20.000 para domicilio gratis", con barra de progreso. Solo aparece si el modo de domicilio gratis está activo (ver 7.6).
  - Tarjeta de producto: fondo blanco, borde oscuro, imagen sobre fondo pastel, nombre, precio grande y botón "+" fucsia.
  - Detalle: imagen grande sobre bloque de color con esquinas inferiores redondeadas; selector de color en *pills* con muestra y código (1B, 27, 613, Ombré); barra inferior flotante oscura con precio y botón amarillo "Agregar +".
- Referencia visual: `.superpowers/brainstorm/*/content/direcciones-visuales.html`, opción B.

## 6. Páginas de la tienda

### 6.1 Home (`/`)
- Header fijo (logo, buscador, carrito).
- Barra de domicilio gratis (si aplica).
- **Carrusel de banners** administrables (imagen, título, subtítulo, enlace a categoría, producto o búsqueda).
- **Categorías** como cuadrícula de íconos o tarjetas de color.
- Secciones de productos en carrusel horizontal: **"En descuento"**, **"Nuevos"**, **"Lo más pedido"** (marcado manual en el admin en v1).
- Botón/bloque discreto: **"¿Eres peinadora o quieres vender por mayor?"**, que abre WhatsApp con un mensaje predefinido editable en el admin.
- Pie: dirección, horario, "Cómo llegar" (Google Maps), WhatsApp, Instagram y datos legales de la empresa.

### 6.2 Catálogo / categoría / búsqueda (`/categoria/[slug]`, `/buscar?q=`)
- Cuadrícula de 2 columnas en móvil.
- Filtros simples: categoría, color (familia), "disponible hoy", "en descuento". Orden: relevancia, precio, nuevos.
- Búsqueda tolerante a tildes y errores leves, sobre nombre, código de color, categoría y descripción. Muestra sugerencias mientras se escribe.

### 6.3 Detalle de producto (`/producto/[slug]`)
- Galería de las fotos **del color seleccionado** (o generales si el producto no tiene colores).
- Categoría, nombre, peso y descripción corta (la larga va en un "Ver más" desplegable).
- Selector de color, que cambia las fotos, el stock, la disponibilidad y el precio si es distinto.
- Precio, con precio anterior tachado y etiqueta de % si hay descuento.
- Disponibilidad: "Disponible hoy · quedan N" / "Llega en N días" / "Agotado".
- Selector de cantidad + **Agregar**.
- Línea de confianza: "Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos".
- "También te puede servir": hasta 4 productos de la misma categoría.
- Metadatos Open Graph (imagen, nombre y precio) para una buena vista previa al compartir en WhatsApp.

### 6.4 Carrito (panel lateral o página `/carrito`)
- Ítems con foto, nombre, color, cantidad editable y subtotal.
- Barra de domicilio gratis.
- **Tipo de entrega** (obligatorio):
  1. **Domicilio en Valledupar**: pide dirección y barrio. Texto: *"El domicilio se cobra aparte según la distancia. Te confirmamos el valor por WhatsApp."* Si aplica la gratuidad: *"¡Tu domicilio es gratis!"*.
  2. **Recoger en tienda**: muestra dirección, horario y botón "Cómo llegar". Sin costo.
  3. **Envío a corregimiento o municipio**: pide municipio/corregimiento y dirección. Texto: *"El envío se cotiza con la transportadora. Te enviamos el valor por WhatsApp antes de confirmar tu pedido."*
- Datos: nombre y celular (obligatorios), notas (opcional).
- **Autorización de tratamiento de datos (Ley 1581, habeas data)** *(decisión del diseñador)*: una casilla obligatoria, corta, con enlace a `/politica-de-datos`. Se guarda la fecha y hora de la aceptación en el pedido. El texto de la política lo entrega el dueño; mientras tanto se usa uno provisional marcado como borrador.
- Total: *"Subtotal $XX.XXX + domicilio"* / *"+ envío por cotizar"* / *"Total $XX.XXX"* (en recogida o con domicilio gratis).
- Botón **"Pedir por WhatsApp"**.
- El carrito persiste en el dispositivo (localStorage).

### 6.5 Confirmación (`/pedido/[token]`)
- "Tu pedido #A1023 está listo. Si WhatsApp no se abrió, toca aquí". *(Decisión del diseñador)* La URL usa un **token aleatorio no adivinable**, no el código corto. La página muestra solo productos, cantidades, totales y tipo de entrega. **Nunca muestra nombre, celular ni dirección.**

## 7. Comportamiento y reglas

### 7.1 Flujo del pedido
1. El cliente toca "Pedir por WhatsApp".
2. El servidor **recalcula precios y disponibilidad desde la base de datos** (nunca confía en el precio del navegador), crea el pedido con un código corto legible (p. ej. `A1023`) y estado **Nuevo**, y devuelve el enlace `wa.me`.
3. Se abre WhatsApp al número de la tienda con el mensaje armado; luego se muestra la confirmación.
4. Si algún ítem quedó sin stock en ese momento, se avisa antes de crear el pedido y el cliente ajusta.

Formato del mensaje (editable solo en código en v1):
```
¡Hola! Quiero hacer este pedido 🛍️
Pedido #A1023

• 3 × Cabello Jumbo Premium — 1B — $56.700
• 1 × Gel Edge Control — $15.900

Subtotal: $72.600
Entrega: Domicilio en Valledupar (valor por confirmar)
Dirección: Cra 9 #12-34, Barrio Novalito
Nombre: Laura Pérez · Cel: 300 000 0000
Notas: …
```
Para recogida: "Entrega: Recojo en tienda". Para corregimientos: "Entrega: ENVÍO POR COTIZAR — Municipio/corregimiento: La Paz".

### 7.2 Productos y colores
- Todo producto tiene **una o más variantes** (colores). Un producto sin colores tiene una variante única y oculta, y el selector no se muestra.
- Por variante: nombre del color, código (1B, 27…), muestra (hex o imagen pequeña), fotos propias, stock, días de entrega si no hay stock y precio opcional propio (si está vacío usa el del producto).
- **Disponibilidad derivada** *(decisión del diseñador)*:
  - stock > 0 → "Disponible hoy · quedan N" (mostrar N solo si N ≤ 10, si no solo "Disponible hoy").
  - stock = 0 y `dias_entrega` definido → "Llega en N días" (se puede pedir, bajo pedido).
  - stock = 0 sin `dias_entrega` → "Agotado" (no se puede agregar).
- **Descuento** a nivel producto: porcentaje y fechas opcionales de inicio y fin. Se muestra el precio tachado y la etiqueta.
- **Regla única de precio** *(decisión del diseñador)*: precio final de una variante = (precio propio de la variante o, si no tiene, precio del producto) × (1 − descuento vigente), redondeado a la centena. Una sola función compartida calcula esto para la tarjeta, el detalle, el carrito, la verificación del servidor y el precio guardado en el pedido. Si las variantes tienen precios distintos, la tarjeta muestra "desde $X" (el menor precio final) y la etiqueta "-15%". El umbral de "Gratis desde $X" se mide contra el **subtotal ya con descuento**.
- **Familia de color** *(decisión del diseñador)*: campo opcional por variante, elegido de una lista fija editable en el admin (p. ej. Negro, Castaño, Rubio, Rojizo, Ombré, Fantasía). Alimenta el filtro "color" del catálogo; si ninguna variante de la vista tiene familia, el filtro no se muestra.
- Peso en gramos, mostrado como "165 g".
- Banderas: activo/oculto, nuevo, destacado ("lo más pedido").

### 7.3 Stock *(decisión del diseñador)*
- El stock **se descuenta cuando el admin marca el pedido como Confirmado**, no al crearlo. Así los pedidos que nunca se cierran no bloquean inventario. Si un pedido confirmado se cancela, el stock se devuelve.
- El admin ve una alerta si al confirmar un pedido algún ítem no alcanza.
- **Cantidad máxima = stock (decidido por el dueño).** Si una variante tiene stock > 0, el selector de cantidad, el carrito y la verificación del servidor **no permiten pedir más que el stock** ("Solo quedan 2"). No se mezcla "parte disponible, parte bajo pedido".
- *(Decisión del diseñador)* Una variante con stock = 0 y `dias_entrega` definido es **bajo pedido**: se puede pedir sin tope y el mensaje de WhatsApp la marca como "(bajo pedido, llega en N días)". Al confirmar el pedido, su stock no se descuenta ni queda negativo, y la alerta de "no alcanza" no aplica a esos ítems.

### 7.4 Estados del pedido
`Nuevo → Confirmado → Entregado`, más `Cancelado` desde cualquier estado previo a Entregado. El admin puede registrar el **valor del domicilio o envío** acordado y una nota interna.

### 7.5 Admin (`/admin`)
- Acceso con correo y contraseña (Supabase Auth). Solo usuarios marcados como admin. Sin registro público.
- **Panel:** pedidos nuevos de hoy, ventas confirmadas de la semana y productos con poco stock.
- **Productos:** lista con búsqueda y filtros; crear y editar con colores, fotos (subida con compresión automática y orden por arrastre), stock, días, precios, descuento y banderas. Edición rápida de stock y precio desde la lista.
- **Importar/Exportar CSV:** una fila por variante. Columnas mínimas: `producto_id, variante_id, producto, categoria, descripcion, peso_g, precio, descuento_pct, color_nombre, color_codigo, color_hex, familia_color, precio_color, stock, dias_entrega, activo, nuevo, destacado, imagenes` (URLs separadas por `|`, opcional). Antes de aplicar muestra una vista previa con errores y con el conteo de lo que se crea y lo que se actualiza. Las fotos también pueden subirse luego desde el admin.
  - **Reglas de re-importación** *(decisión del diseñador)*: el CSV exportado incluye `producto_id` y `variante_id`. Una fila **con IDs actualiza** ese producto o variante, incluido el renombre, y el slug no cambia para no romper enlaces compartidos. Una fila **sin IDs crea**: se agrupa en un producto por nombre de producto, y en una variante por código de color. **Nunca se borra nada** por no estar en el archivo; para ocultar se usa `activo = no`. Las categorías que no existen se crean automáticamente y se señalan en la vista previa. Las imágenes por URL **se copian a Supabase Storage** al importar.
- **Categorías:** crear, ordenar, imagen o ícono, activar.
- **Pedidos:** lista por estado, detalle, cambio de estado, valor de envío, botón "Abrir chat" (wa.me al cliente).
- **Banners:** imagen (móvil), título, subtítulo, enlace, orden, activo y fechas opcionales.
- **Ajustes de la tienda:** número de WhatsApp, dirección, horario, enlace de Google Maps, redes, datos legales, mensaje de "¿Eres peinadora o mayorista?" y **domicilio gratis** (ver 7.6).

### 7.6 Domicilio gratis
Configuración con tres modos: **Apagado** (siempre "según distancia"), **Siempre gratis** (promo) y **Gratis desde $X**. Solo aplica a domicilio en Valledupar; nunca a corregimientos. La barra de progreso del home y del carrito solo aparece en el modo "Gratis desde $X". En el modo "Siempre gratis" se muestra un aviso fijo ("Domicilio gratis en Valledupar").

### 7.7 Seguridad y datos
- RLS en Supabase: lectura pública solo de productos, categorías, banners y ajustes públicos activos. Pedidos: solo los crea el servidor (service role, vía server action) y solo los lee el admin.
- Protección básica contra spam en la creación de pedidos: límite por IP o teléfono y validación del formato de celular colombiano.

### 7.8 Rendimiento y SEO
- Páginas de tienda renderizadas en servidor con revalidación al editar en el admin.
- Imágenes optimizadas (Next/Image).
- Sitemap y metadatos por producto y categoría.

### 7.9 Preparado para el futuro (no se construye en v1)
Precios por tipo de cliente (peinadora, mayorista), cuentas de cliente, códigos de referida y saldo de fidelización. La v1 solo debe evitar decisiones que lo impidan. Por ejemplo, guardar el precio en la variante y el precio unitario como copia en cada ítem del pedido, para que luego pueda existir una tabla de listas de precios.

## 8. Modelo de datos (orientativo)

- `categories` (id, nombre, slug, imagen, orden, activa)
- `products` (id, nombre, slug, category_id, descripcion, peso_g, precio, descuento_pct, descuento_desde, descuento_hasta, nuevo, destacado, activo, timestamps)
- `product_variants` (id, product_id, nombre_color, codigo_color, muestra_hex, muestra_img, precio nullable, stock, dias_entrega nullable, orden, activa, oculta_por_defecto)
- `product_images` (id, product_id, variant_id nullable, url, orden)
- `banners` (id, imagen, titulo, subtitulo, enlace, orden, activo, desde, hasta)
- `store_settings` (fila única: whatsapp, direccion, horario, maps_url, redes, legal, msg_mayoristas, envio_gratis_modo, envio_gratis_desde)
- `orders` (id, codigo, nombre, celular, tipo_entrega, direccion, barrio, municipio, notas, subtotal, valor_envio nullable, estado, nota_interna, timestamps)
- `order_items` (id, order_id, product_id, variant_id, nombre_snapshot, color_snapshot, precio_unitario, cantidad)
- `admins` (user_id)

## 9. Queda a criterio del constructor
- Librerías concretas (p. ej. Tailwind, componentes del admin, validación de formularios), la estructura de carpetas y el método de búsqueda (trigram o full-text).
- El diseño exacto del admin: limpio y funcional, sin el estilo Pop de la tienda. Puede usar la misma tipografía.
- Las microinteracciones (animación al agregar, toasts) dentro del carácter Pop Caribe.
- Datos de ejemplo (seed) con productos ficticios para desarrollo.

## 10. Pendiente de entregar por el dueño (no bloquea construir)
Logo en SVG o PNG, colores de marca, número de WhatsApp, dirección, horario, redes, datos legales, fotos reales y el catálogo inicial (CSV).
