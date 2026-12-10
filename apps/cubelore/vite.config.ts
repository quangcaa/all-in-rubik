import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const sharedSrc = fileURLToPath(new URL('../../packages/shared/src', import.meta.url))
const proxy = { '/api/v1/catalog': `http://127.0.0.1:${process.env.CUBELORE_API_PORT || '5175'}` }

export default defineConfig({
  envDir: fileURLToPath(new URL('../../', import.meta.url)),
  resolve: { alias: { '@rubik/shared': sharedSrc, '@': sharedSrc } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand/*.svg', 'brand/*.png'],
      manifest: {
        name: 'CubeLore',
        short_name: 'CubeLore',
        description: 'Học giải Rubik và khám phá công thức F2L, OLL, PLL với cube 3D.',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        icons: [
          { src: 'brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
    }),
  ],
  server: { port: 5174, strictPort: true, proxy },
  preview: { port: 4174, strictPort: true, proxy },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['cubing'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
