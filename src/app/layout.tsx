import type { Metadata, Viewport } from 'next'
import { bricolage, jakarta } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Tienda de belleza', template: '%s · Tienda de belleza' },
  description: 'Cabello para trenzas, maquillaje y cuidado. Pide por WhatsApp en Valledupar.',
}

export const viewport: Viewport = { themeColor: '#fff7ef' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-CO" className={`${bricolage.variable} ${jakarta.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
