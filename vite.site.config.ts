// The website: every question with its answers, and the slideshow. The quiz is not part of it.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'site',
  base: './',
  publicDir: '../public',
  plugins: [react()],
  build: { outDir: '../dist-site', emptyOutDir: true, assetsInlineLimit: 0, rollupOptions: { input: ['site/index.html', 'site/slideshow.html'] } },
  preview: { port: Number(process.env.PORT ?? 8792), strictPort: true },
})
