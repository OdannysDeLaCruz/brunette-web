import { CsvImporter } from '@/components/admin/CsvImporter'
import { requireAdmin } from '@/lib/admin/auth'

export default async function ImportarPage() {
  await requireAdmin()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Importar y exportar catálogo</h1>
      <div className="space-y-2 rounded-xl border border-black/10 bg-white p-5 text-sm leading-relaxed">
        <p>
          <b>Una fila por color.</b> Para productos sin colores, deja vacías las columnas de color.
        </p>
        <p>
          <b>Para editar lo que ya existe</b>, primero exporta el catálogo: el archivo trae <code>producto_id</code> y <code>variante_id</code>. Edita precios, stock, etc. y vuelve a importarlo.
        </p>
        <p>
          <b>Para crear</b>, deja vacíos los IDs. Nada se borra al importar: para ocultar un producto pon <code>activo</code> = no.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <a href="/admin/importar/plantilla" className="rounded-lg border border-black/15 px-3 py-2 font-semibold">
            Descargar plantilla
          </a>
          <a href="/admin/importar/exportar" className="rounded-lg border border-black/15 px-3 py-2 font-semibold">
            Exportar catálogo
          </a>
        </div>
      </div>
      <CsvImporter />
    </div>
  )
}
