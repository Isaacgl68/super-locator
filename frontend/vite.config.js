import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteMockServe } from 'vite-plugin-mock'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),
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
  },
})
