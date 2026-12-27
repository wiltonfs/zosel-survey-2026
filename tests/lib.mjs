import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Start the real server on its own port with its own throwaway data folder. */
export async function startServer(port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zosel-test-'))) {
  const proc = spawn(process.execPath, ['server/server.mjs'], { env: { ...process.env, PORT: String(port), DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((ok, no) => { proc.stdout.on('data', (d) => String(d).includes('Survey running') && ok()); proc.on('exit', () => no(new Error('server exited'))) })
  const stop = () => new Promise((ok) => { proc.removeAllListeners('exit'); proc.on('exit', ok); proc.kill() })
  return { url: `http://localhost:${port}`, dir, stop }
}
export function readCsv(file) {
  const [head, ...rows] = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].slice(0, 9).map((m) => m[1].replace(/^"|"$/g, '').replaceAll('""', '"')))
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}
export const content = JSON.parse(fs.readFileSync('src/data/questions.json', 'utf8'))
export const people = JSON.parse(fs.readFileSync('src/data/people.json', 'utf8'))
export const all = content.sections.flatMap((s) => s.questions.map((q) => ({ ...q, section: s.id })))
