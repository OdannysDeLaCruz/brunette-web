import type { NextConfig } from 'next'

const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321')

const nextConfig: NextConfig = {
  // Probar desde el celular en la misma wifi (pnpm dev:celular)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*'],
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: supabase.protocol.replace(':', '') as 'http' | 'https',
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: '/storage/v1/object/public/**',
      },
      // En desarrollo desde el celular las imágenes ya guardadas siguen apuntando a 127.0.0.1
      ...(process.env.NODE_ENV !== 'production'
        ? [{ protocol: 'http' as const, hostname: '127.0.0.1', port: '54321', pathname: '/storage/v1/object/public/**' }]
        : []),
    ],
    // Supabase local (127.0.0.1) en desarrollo
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production' || supabase.hostname === '127.0.0.1',
  },
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
}

export default nextConfig
