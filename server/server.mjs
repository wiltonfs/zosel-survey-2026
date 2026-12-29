// Serves the built quiz and saves answers on this computer. No dependencies.
//   --csv             only rebuild the CSVs
//   --import <file>   add the answers from the Google Sheet's CSV download
//   data/answers.csv               tastes, one row per answer item
//   data/raw/family_answers.csv    answers about family members, with names
//   data/raw/people/<user>.json    everything a person has sent (the CSVs are rebuilt from these)
//   data/raw/history/              an untouched copy of every submission
import http from 'node:http'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const DATA = path.resolve(process.env.DATA_DIR ?? path.join(ROOT, 'data'))
const PORT = Number(process.env.PORT ?? 8787)
const MAX = 2_000_000

const readJson = async (f) => JSON.parse(await fs.readFile(f, 'utf8'))
const people = await readJson(path.join(ROOT, 'src/data/people.json'))
const content = await readJson(path.join(ROOT, 'src/data/questions.json'))
const questions = new Map(content.sections.flatMap((s) => s.questions.map((q) => [q.id, { ...q, section: s.id }])))
await fs.mkdir(path.join(DATA, 'raw/people'), { recursive: true })
await fs.mkdir(path.join(DATA, 'raw/history'), { recursive: true })

/** Turn one answer into [item, value, position shown] rows. Rankings become 1 = first. */
export function rows(q, a) {
  if (a.skipped) return [['', 'SKIPPED', '']]
  if (Array.isArray(a.v)) return a.v.map((id, i) => [id, i + 1, (a.shown ?? []).indexOf(id) + 1 || ''])
  if (a.v && typeof a.v === 'object')
    return Object.entries(a.v).flatMap(([k, v]) => (Array.isArray(v) ? [[`${k}.x`, v[0], ''], [`${k}.y`, v[1], '']] : [[k, v, '']]))
  return [['choice', a.v, '']]
}
const cell = (v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))

async function writeAtomic(file, text) {
  const tmp = `${file}.tmp`
  await fs.writeFile(tmp, text)
  await fs.rename(tmp, file)
}

async function rebuildCsv() {
  const head = 'user,section,question,type,item,value,shown_position,seconds,status\n'
  const out = { taste: [head], family: [head] }
  for (const p of people) {
    const rec = await readJson(path.join(DATA, 'raw/people', `${p.id}.json`)).catch(() => null)
    if (!rec) continue
    for (const [qid, q] of questions) {
      const a = rec.answers[qid]
      if (!a) continue
      for (const [item, value, shown] of rows(q, a))
        out[q.about === 'family' ? 'family' : 'taste'].push([p.id, q.section, qid, q.type, item, value, shown, (a.ms / 1000).toFixed(1), rec.status].map(cell).join(',') + '\n')
    }
  }
  await writeAtomic(path.join(DATA, 'answers.csv'), out.taste.join(''))
  await writeAtomic(path.join(DATA, 'raw/family_answers.csv'), out.family.join(''))
}

function validate(b) {
  if (!people.some((p) => p.id === b?.user)) return 'Unknown person'
  if (!['partial', 'complete'].includes(b.status)) return 'Bad status'
  if (!b.answers || typeof b.answers !== 'object' || Array.isArray(b.answers)) return 'No answers'
  for (const a of Object.values(b.answers)) if (!a || typeof a !== 'object' || !Number.isFinite(a.at) || !Number.isFinite(a.ms)) return 'Malformed answer'
}

// One save at a time, so simultaneous submissions can't overwrite each other.
let queue = Promise.resolve()
let n = 0
const inTurn = (job) => (queue = queue.then(job, job))

async function saveSubmission(b, received = new Date(), tag = ++n) {
  const stamp = received.toISOString().replace(/[:.]/g, '-')
  await fs.writeFile(path.join(DATA, 'raw/history', `${stamp}-${tag}-${b.user}-${b.status}.json`), JSON.stringify(b))
  const file = path.join(DATA, 'raw/people', `${b.user}.json`)
  const rec = await readJson(file).catch((e) => { if (e.code === 'ENOENT') return { user: b.user, status: 'partial', answers: {} }; throw e })
  for (const [qid, a] of Object.entries(b.answers)) {
    if (!questions.has(qid)) continue
    // Newest change wins, so an older phone or a late retry never undoes newer answers.
    // A skip never replaces a real answer: a phone that lost its progress sends skips for questions answered before.
    const old = rec.answers[qid]
    if (!old || (!a.skipped === !old.skipped ? a.at >= old.at : !a.skipped)) rec.answers[qid] = a
  }
  if (b.status === 'complete') { rec.status = 'complete'; rec.completedAt = received.getTime() }
  rec.device = String(b.device ?? '').slice(0, 300)
  await writeAtomic(file, JSON.stringify(rec))
  // The answers are safe by now. If a CSV is open in Excel it can't be replaced; it catches up on the next save.
  await rebuildCsv().catch((e) => console.warn(`Couldn't update the CSV files (open in Excel?): ${e.code}. Answers are safe; run "npm run csv" later.`))
}

function parseCsv(text) {
  const out = [[]]
  for (const [, quoted, plain, end] of text.replace(/^\uFEFF/, '').matchAll(/(?:"([^"]*(?:""[^"]*)*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    out.at(-1).push(quoted?.replaceAll('""', '"') ?? plain)
    if (end !== ',') out.push([])
  }
  return out.filter((r) => r.some(Boolean))
}

/** Rows come from google-sheet.gs: received, user, status, then the answers in one or more cells. Safe to repeat. */
async function importSheet(file) {
  let good = 0, bad = 0
  for (const [i, [received, , , ...cells]] of parseCsv(await fs.readFile(file, 'utf8')).entries()) {
    if (i === 0 && received === 'received') continue
    const at = new Date(received)
    let b, problem
    try { b = JSON.parse(cells.map((c) => c.replace(/^~/, '')).join('')); problem = validate(b) } catch { problem = 'Answers are not readable' }
    if (!problem && isNaN(at)) problem = 'Bad date'
    if (problem) { bad++; console.warn(`Row ${i + 1} left out: ${problem}`); continue }
    await saveSubmission(b, at, 'sheet')
    good++
  }
  console.log(`Added ${good} submissions to ${DATA}${bad ? `, left out ${bad}` : ''}`)
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' }

async function serveFile(req, res) {
  let p
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400).end(); return }
  const file = path.join(DIST, p === '/' ? 'index.html' : p)
  if (!file.startsWith(DIST + path.sep)) { res.writeHead(403).end(); return }
  let buf
  try { buf = await fs.readFile(file) } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return }
  const head = { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'X-Robots-Tag': 'noindex',
    'Cache-Control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : /\.(webp|mp3|wav|svg)$/.test(p) ? 'public, max-age=3600' : 'no-cache' }
  // Safari only plays audio from servers that answer range requests.
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, buf.length - Number(m[2]))
    const end = m[1] && m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${buf.length}` }).end(); return }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${buf.length}`, 'Content-Length': end - start + 1 })
    res.end(req.method === 'HEAD' ? undefined : buf.subarray(start, end + 1))
    return
  }
  res.writeHead(200, { ...head, 'Content-Length': buf.length })
  res.end(req.method === 'HEAD' ? undefined : buf)
}

const reply = (res, code, body) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))

const server = http.createServer(async (req, res) => {
  try {
    if (req.url.split('?')[0] === '/api/submit') {
      if (req.method !== 'POST') return reply(res, 405, { ok: false, error: 'POST only' })
      const chunks = []
      let size = 0
      // Read an oversized upload to the end (without keeping it), so the refusal reaches the sender cleanly.
      for await (const c of req) { size += c.length; if (size <= MAX) chunks.push(c); else if (size > MAX * 10) return req.destroy() }
      if (size > MAX) return reply(res, 413, { ok: false, error: 'Too big' })
      let b
      try { b = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return reply(res, 400, { ok: false, error: 'Not JSON' }) }
      const bad = validate(b)
      if (bad) return reply(res, 400, { ok: false, error: bad })
      await inTurn(() => saveSubmission(b))
      console.log(`${new Date().toLocaleTimeString()}  ${b.user}: ${Object.keys(b.answers).length} answers (${b.status})`)
      return reply(res, 200, { ok: true })
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, { ok: false })
    await serveFile(req, res)
  } catch (e) {
    console.error(e)
    if (!res.headersSent) reply(res, 500, { ok: false, error: 'Could not save' })
  }
})

if (process.argv.includes('--csv')) { await rebuildCsv(); console.log(`Rebuilt the CSV files in ${DATA}`) }
else if (process.argv.includes('--import')) {
  const file = process.argv[process.argv.indexOf('--import') + 1]
  if (!file) { console.error('Usage: npm run import -- <the CSV file downloaded from the Google Sheet>'); process.exit(1) }
  await importSheet(file)
} else server.listen(PORT, () => {
  const lan = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address
  console.log(`\nSurvey running. Answers go to ${DATA}\n`)
  for (const p of people) console.log(`  ${p.name.padEnd(10)} http://localhost:${PORT}/?user=${p.id}`)
  if (lan) console.log(`\nOn the same Wi-Fi, swap localhost for ${lan}. Windows may ask to allow it.\n`)
})
