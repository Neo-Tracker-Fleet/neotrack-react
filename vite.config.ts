import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

/**
 * Split vendor code into stable, cacheable chunks. Matching is done on
 * forward-slash-normalised ids so it behaves the same on Windows and POSIX.
 */
function manualChunks(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined
  const normalised = id.replace(/\\/g, '/')

  if (
    normalised.includes('/react-dom/') ||
    normalised.includes('/react/') ||
    normalised.includes('/react-router-dom/') ||
    normalised.includes('/react-router/') ||
    normalised.includes('/scheduler/')
  ) {
    return 'react-vendor'
  }
  if (
    normalised.includes('/@tanstack/react-query/') ||
    normalised.includes('/@tanstack/query-core/')
  ) {
    return 'query-vendor'
  }
  if (
    normalised.includes('/recharts/') ||
    normalised.includes('/d3-') ||
    normalised.includes('/victory-vendor/')
  ) {
    return 'charts-vendor'
  }
  if (
    normalised.includes('/leaflet/') ||
    normalised.includes('/react-leaflet/')
  ) {
    return 'map-vendor'
  }
  if (normalised.includes('/lucide-react/')) {
    return 'icons-vendor'
  }

  return undefined
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
})