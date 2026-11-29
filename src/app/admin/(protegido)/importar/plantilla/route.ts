import Papa from 'papaparse'
import { CSV_COLUMNS } from '@/lib/csv/columns'

export function GET() {
  const csv =
    '﻿' +
    Papa.unparse({
      fields: [...CSV_COLUMNS],
      data: [
        ['', '', 'Cabello Jumbo Premium', 'Trenzas', 'Fibra suave, sin picor', '165', '18900', '', 'Negro natural', '1B', '#1b1512', 'Negro', '', '40', '', 'si', 'si', 'no', '', 'unidad', '1', '1'],
        ['', '', 'Cabello Jumbo Premium', 'Trenzas', 'Fibra suave, sin picor', '165', '18900', '', 'Miel', '27', '#c27f3d', 'Rubio', '22000', '0', '5', 'si', 'si', 'no', '', 'unidad', '1', '1'],
        ['', '', 'Gel Edge Control', 'Cuidado', 'Fijación fuerte', '100', '15900', '', '', '', '', '', '', '30', '', 'si', 'no', 'no', '', 'unidad', '1', '1'],
        ['', '', 'Pelo Pesado', 'Trenzas', 'Se vende por gramos', '', '80', '', 'Negro natural', '1B', '#1b1512', 'Negro', '', '2350', '', 'si', 'no', 'no', '', 'gramo', '100', '50'],
      ],
    })
  return new Response(csv, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="plantilla-catalogo.csv"' },
  })
}
