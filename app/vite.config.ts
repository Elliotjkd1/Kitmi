import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { aiProxy } from './server/aiProxy'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // aiProxy is off unless .env.local sets KW_AI_PROVIDER (see .env.example); keys never reach the browser
  plugins: [react(), aiProxy(loadEnv(mode, process.cwd(), ''))],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { chunkSizeWarningLimit: 1200 }, // three.js dominates the bundle; acceptable for a local prototype
}))
