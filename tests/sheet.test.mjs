// Runs google-sheet.gs with stand-ins for Google's services, downloads the made-up Sheet as CSV, and imports it.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import vm from 'node:vm'
import { people, readCsv, startServer } from './lib.mjs'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zosel-sheet-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

function googleSheet() {
  const rows = []
  let locked = false
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: (r) => rows.push(r),
    getRange: (row, col, h, w) => ({ setNumberFormat() { return this }, setValues([v]) {
      assert.ok(locked); assert.equal(row, rows.length + 1); assert.equal(v.length, w)
      assert.ok(v.every((c) => c.length <= 50000 && !/^[=+'\d]/.test(c.replace(/^\d{4}-.*Z$/, ''))))
      rows.push([...v])
    } }),
  }
  let made = false
  const ctx = vm.createContext({
    console,
    LockService: { getScriptLock: () => ({ waitLock: () => (locked = true), releaseLock: () => (locked = false) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => (made ? sheet : null), insertSheet: () => { made = true; return sheet } }), flush() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  })
  vm.runInContext(fs.readFileSync('server/google-sheet.gs', 'utf8'), ctx)
  return { rows, post: (b) => JSON.parse(ctx.doPost({ postData: { contents: typeof b === 'string' ? b : JSON.stringify(b) } })), isLocked: () => locked }
}
const csv = (rows) => rows.map((r) => r.map((c) => (/[",\r\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(',')).join('\r\n')
const sub = (user, answers, status = 'partial') => ({ user, status, answers, device: 'test' })
const a = (v, at = 1) => ({ v, at, ms: 1200 })
function importCsv(text, dir) {
  const file = path.join(tmp, 'sheet.csv')
  fs.writeFileSync(file, text)
  return spawnSync(process.execPath, ['server/server.mjs', '--import', file], { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' })
}

test('the script accepts everyone in the family and refuses bad submissions', () => {
  const g = googleSheet()
  for (const p of people) assert.deepEqual(g.post(sub(p.id, { karaoke: a('wannabe') })), { ok: true })
  assert.equal(g.rows.length, 10)
  for (const [b, error] of [['{oops', 'Not JSON'], ['null', 'Unknown person'], [sub('bob', {}), 'Unknown person'], [sub('andy', {}, 'odd'), 'Bad status'], [sub('andy', []), 'No answers'], [sub('andy', { x: 'y'.repeat(400000) }), 'Too big']])
    assert.deepEqual(g.post(b), { ok: false, error })
  assert.equal(g.rows.length, 10)
  assert.ok(!g.isLocked())
})

test('imported answers match direct submissions, and importing twice changes nothing', async () => {
  const all = [
    sub('andy', { karaoke: a('sweet-caroline', 50), silly: a(people.map((p) => p.id), 50) }, 'complete'),
    sub('andy', { karaoke: a('i-will-survive', 20) }),
    sub('felix', { twin: a('a,"b"\nc =1+1 é', 60) }),
    // Long enough for several cells, with digits, quotes and equals signs wherever the cuts fall.
    sub('seth', { karaoke: a('=1"2,'.repeat(25000), 5) }),
  ]
  const g = googleSheet()
  for (const b of all) assert.ok(g.post(b).ok)
  assert.ok(g.rows.at(-1).length > 6)

  const s = await startServer(8806)
  try {
    for (const b of all) await fetch(`${s.url}/api/submit`, { method: 'POST', body: JSON.stringify(b) })
    const dir = path.join(tmp, 'data')
    const files = ['answers.csv', 'raw/family_answers.csv']
    for (let i = 0; i < 2; i++) {
      const r = importCsv(csv(g.rows), dir)
      assert.equal(r.status, 0, r.stderr)
      assert.match(r.stdout, /Added 4 submissions/)
      for (const f of files) assert.equal(fs.readFileSync(path.join(dir, f), 'utf8'), fs.readFileSync(path.join(s.dir, f), 'utf8'))
      assert.equal(fs.readdirSync(path.join(dir, 'raw/history')).length, 4)
    }
    assert.equal(readCsv(path.join(dir, 'answers.csv')).find((r) => r.user === 'andy').value, 'sweet-caroline')
  } finally { await s.stop(); fs.rmSync(s.dir, { recursive: true, force: true }) }
})

test('bad rows are reported and the good ones still go in', () => {
  const ok = JSON.stringify(sub('ania', { karaoke: a('wannabe') }))
  const r = importCsv(csv([['received', 'user', 'status', 'answers'], ['2026-12-26T10:00:00.000Z', 'ania', 'partial', ok, ''], ['2026-12-26T10:00:00.000Z', 'ania', 'partial', '{cut off'], ['someday', 'ania', 'partial', ok], ['2026-12-26T10:00:00.000Z', 'bob', 'partial', ok.replace('ania', 'bob')]]), path.join(tmp, 'bad'))
  assert.match(r.stdout, /Added 1 submissions .*left out 3/)
  assert.match(r.stderr, /Row 3 .*not readable[\s\S]*Row 4 .*Bad date[\s\S]*Row 5 .*Unknown person/)
})
