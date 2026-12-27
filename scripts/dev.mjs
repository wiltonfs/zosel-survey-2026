// Runs the answer server and the live-reloading site together.
import { spawn } from 'node:child_process'
const kids = [['server/server.mjs'], ['node_modules/vite/bin/vite.js']].map((a) => spawn(process.execPath, a, { stdio: 'inherit' }))
const stop = () => { kids.forEach((k) => k.kill()); process.exit() }
kids.forEach((k) => k.on('exit', stop))
process.on('SIGINT', stop)
