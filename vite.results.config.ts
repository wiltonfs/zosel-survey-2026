// Serves the results slideshow on this computer only. The quiz's own build never includes it.
import fs from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const file = 'analysis/out/results.json'
export default defineConfig({
  plugins: [react(), {
    name: 'results-data',
    configureServer: (server) => {
      // Family photos stay in the private data folder.
      server.middlewares.use('/people', (req, res, next) => {
        const pic = /^\/\d+\.jpg$/.test(req.url ?? '') && `data/people${req.url}`
        if (pic && fs.existsSync(pic)) { res.setHeader('Content-Type', 'image/jpeg'); res.end(fs.readFileSync(pic)) } else next()
      })
      server.middlewares.use('/results.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        if (fs.existsSync(file)) res.end(fs.readFileSync(file))
        else { res.statusCode = 404; res.end('{}') }
      })
    },
  }],
  server: { port: Number(process.env.PORT ?? 8790), strictPort: true, open: process.env.PORT ? false : '/results.html', watch: { ignored: ['**/tests/out/**'] } },
})
