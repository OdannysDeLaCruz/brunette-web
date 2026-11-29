import { ImageResponse } from 'next/og'
import { getStoreSettings } from '@/lib/catalog/settings'

export const alt = 'Cabello para trenzas, maquillaje y cuidado — pide por WhatsApp'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OG() {
  const s = await getStoreSettings()
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#ff3d7f', padding: 72, position: 'relative', fontFamily: 'sans-serif' }}>
        <div style={{ position: 'absolute', right: -80, top: -80, width: 460, height: 460, borderRadius: 9999, background: '#ffe14d' }} />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: 'white', maxWidth: 780 }}>
          <div style={{ display: 'flex', background: '#1d0f2b', color: '#ffe14d', fontSize: 30, fontWeight: 800, padding: '8px 22px', borderRadius: 999, alignSelf: 'flex-start', transform: 'rotate(-3deg)' }}>
            {s.nombre_tienda}
          </div>
          <div style={{ fontSize: 86, fontWeight: 800, lineHeight: 0.95, marginTop: 28, letterSpacing: -3 }}>Trenzas, maquillaje y cuidado</div>
          <div style={{ fontSize: 34, marginTop: 20 }}>Pide por WhatsApp · Valledupar</div>
        </div>
      </div>
    ),
    size,
  )
}
