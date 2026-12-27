import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base, so the built site works at a domain root or any sub-path.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, proxy: { '/api': 'http://localhost:8787' } },
  build: { assetsInlineLimit: 0 },
})
