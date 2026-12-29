import assert from 'node:assert/strict'
import fs from 'node:fs'
import test, { after, before } from 'node:test'
import { people, readCsv, startServer } from './lib.mjs'

let s
before(async () => { s = await startServer(8804) })
after(async () => { await s.stop(); fs.rmSync(s.dir, { recursive: true, force: true }) })
const post = (body) => fetch(`${s.url}/api/submit`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
const sub = (user, answers, status = 'partial') => ({ user, status, answers })
const a = (v, at = 1, extra = {}) => ({ v, at, ms: 1200, ...extra })
const taste = () => readCsv(`${s.dir}/answers.csv`)
const family = () => readCsv(`${s.dir}/raw/family_answers.csv`)

test('nine people submitting at the same moment, twice each, are all saved once', async () => {
  const rs = await Promise.all([...people, ...people].map((p) => post(sub(p.id, { karaoke: a('wannabe'), silly: a(people.map((x) => x.id)) }, 'complete'))))
  assert.ok(rs.every((r) => r.ok))
  assert.equal(taste().filter((r) => r.question === 'karaoke').length, 9)
  assert.equal(family().filter((r) => r.question === 'silly').length, 81)
  assert.ok(!taste().some((r) => r.question === 'silly'))
})
test('newer answers win, older retries do not undo them, and finished stays finished', async () => {
  await post(sub('andy', { karaoke: a('sweet-caroline', 50) }))
  await post(sub('andy', { karaoke: a('i-will-survive', 20) }))
  const r = taste().find((r) => r.user === 'andy' && r.question === 'karaoke')
  assert.equal(r.value, 'sweet-caroline'); assert.equal(r.status, 'complete')
})
test('skips, maps and odd characters come through', async () => {
  await post(sub('felix', { spice: { skipped: true, at: 60, ms: 5 }, twin: a('a,"b"\nc', 60), 'map-days': a({ seth: [10, 90] }, 60) }))
  assert.equal(taste().find((r) => r.question === 'spice').value, 'SKIPPED')
  assert.match(fs.readFileSync(`${s.dir}/answers.csv`, 'utf8'), /"a,""b""\nc"/)
  assert.deepEqual(family().filter((r) => r.question === 'map-days').map((r) => [r.item, r.value]), [['seth.x', '10'], ['seth.y', '90']])
  await post(sub('felix', { twin: a('andy', 70) }))
})
test('a skip never replaces a real answer, whichever comes first', async () => {
  const skip = (at) => ({ skipped: true, at, ms: 5 })
  const value = () => taste().find((r) => r.user === 'seth' && r.question === 'karaoke').value
  await post(sub('seth', { karaoke: a('sweet-caroline', 100) }))
  await post(sub('seth', { karaoke: skip(200) }))
  assert.equal(value(), 'sweet-caroline')
  await post(sub('renea', { spice: skip(200) }))
  await post(sub('renea', { spice: a({ heat: 5 }, 100) }))
  assert.equal(taste().find((r) => r.user === 'renea' && r.question === 'spice').value, '5')
})
test('bad requests are refused', async () => {
  for (const b of ['nope', {}, sub('stranger', {}), sub('andy', []), sub('andy', { karaoke: { v: 'x' } }), sub('andy', {}, 'done')]) assert.equal((await post(b)).status, 400)
  assert.equal((await post('x'.repeat(2_100_000)).catch(() => ({ status: 413 }))).status, 413)
  for (const p of ['/../package.json', '/..%2fdata%2fraw%2ffamily_answers.csv', '/data/answers.csv']) assert.ok((await fetch(s.url + p)).status >= 400, p)
})
test('sound files support range requests, which Safari needs', async () => {
  const r = await fetch(`${s.url}/audio/test.mp3`, { headers: { Range: 'bytes=0-1' } })
  assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 2)
})
