import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  root: '.',
  base: process.env.QUBIT_CONTROL_UI_BASE_PATH ?? '/',
  plugins: [react()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  build: {
    outDir: '../../dist/control-ui',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.QUBIT_DASHBOARD_PORT ?? 18790}`,
        changeOrigin: true,
      },
    },
  },
})
