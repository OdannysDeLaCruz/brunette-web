import Papa from 'papaparse'
import { ENTRY_COLUMNS } from '@/lib/csv/entries'

export function GET() {
  const csv =
    '﻿' +
    Papa.unparse({
      fields: [...ENTRY_COLUMNS],
      data: [
        ['', 'Cabello Jumbo Premium', '1B', '20', '9000'],
        ['', 'Cabello Jumbo Premium', '27', '10', '10500'],
        ['', 'Gel Edge Control', '', '12', '7000'],
        ['', 'Pelo Pesado', '1B', '1000', '44'],
      ],
    })
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="plantilla-entradas.csv"' } })
}
