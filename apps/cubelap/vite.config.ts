import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

const sharedSrc = fileURLToPath(new URL('../../packages/shared/src', import.meta.url))

export default defineConfig({
  envDir: fileURLToPath(new URL('../../', import.meta.url)),
  resolve: { alias: { '@rubik/shared': sharedSrc, '@': sharedSrc } },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'cubelap-cubing-worker',
      apply: 'build',
      enforce: 'pre',
      transform(code, id) {
        if (!/[/\\]cubing[/\\]dist[/\\]lib[/\\]cubing[/\\]chunks[/\\]/.test(id)) return
        const workerLookup = /import\.meta\.resolve\("\.\/search-worker-entry\.js"\)|new URL\("\.\/search-worker-entry\.js", import\.meta\.url\)|\(await import\("\.\/search-worker-entry\.js"\)\)\.WORKER_ENTRY_FILE_URL/g
        if (!workerLookup.test(code)) return

        // All cubing.js lookup strategies need the worker build, not the client module graph.
        return `import cubingWorkerURL from './search-worker-entry.js?worker&url'\n${code.replace(workerLookup, 'cubingWorkerURL')}`
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['brand/*.svg', 'brand/*.png'],
      manifest: {
        name: 'CubeLap',
        short_name: 'CubeLap',
        description: 'Bấm giờ Rubik, phân tích thành tích và luyện tập với cube 3D.',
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
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  // cubing.js sinh scramble trong Web Worker dạng ES module
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['cubing'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
