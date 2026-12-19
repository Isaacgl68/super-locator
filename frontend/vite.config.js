import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteMockServe } from 'vite-plugin-mock'
import { fileURLToPath } from 'node:url'

const page = (p) => fileURLToPath(new URL(p, import.meta.url))

// Two entry points: index.html = end user app (default), admin/index.html = admin app.
// In dev, any /admin/... path that is not a file gets admin/index.html.
const adminFallback = {
  name: 'admin-fallback',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = req.url.split('?')
      if ((path === '/admin' || path.startsWith('/admin/')) && !path.includes('.')) {
        req.url = `/admin/index.html${query ? `?${query}` : ''}`
      }
      next()
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), adminFallback,
  viteMockServe({
    mockPath: 'mock',
    localEnabled: true,
    prodEnabled: false,
  })],
  server: {
    // API lives in the backend (npm run dev in ../backend, default port 3001)
    proxy: {
      '/super-api': 'http://localhost:3001',
    },
  },
  build: {
    sourcemap: true, // Enable sourcemaps for debugging
    rollupOptions: {
      input: {
        main: page('./index.html'),
        admin: page('./admin/index.html'),
      },
    },
  },
})
