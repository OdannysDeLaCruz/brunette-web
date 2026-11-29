/** Columnas del CSV de catálogo, exactamente en este orden (una fila por color/variante). */
export const CSV_COLUMNS = [
  'producto_id',
  'variante_id',
  'producto',
  'categoria',
  'descripcion',
  'peso_g',
  'precio',
  'descuento_pct',
  'color_nombre',
  'color_codigo',
  'color_hex',
  'familia_color',
  'precio_color',
  'stock',
  'dias_entrega',
  'activo',
  'nuevo',
  'destacado',
  'imagenes',
  // venta por peso (al final, para que archivos viejos sigan funcionando)
  'unidad',
  'minimo',
  'salto',
  // costos y precios del local (al final)
  'costo',
  'precio_peinadora',
  'precio_mayorista',
] as const

export type CsvRow = {
  /** número de fila en el archivo (el encabezado es la fila 1) */
  row: number
  producto_id: string | null
  variante_id: string | null
  producto: string
  categoria: string | null
  descripcion: string | null
  peso_g: number | null
  precio: number | null
  descuento_pct: number | null
  color_nombre: string | null
  color_codigo: string | null
  color_hex: string | null
  familia_color: string | null
  precio_color: number | null
  stock: number | null
  dias_entrega: number | null
  activo: boolean | null
  nuevo: boolean | null
  destacado: boolean | null
  imagenes: string[]
  unidad: 'unidad' | 'gramo' | null
  minimo: number | null
  salto: number | null
  /** costo unitario (o por gramo) de la variante; null = no cambiar */
  costo: number | null
  /** undefined = la columna no viene en el archivo (no cambiar); null = vacío (usar precio público) */
  precio_peinadora?: number | null
  precio_mayorista?: number | null
}

export type RowError = { row: number; message: string }
