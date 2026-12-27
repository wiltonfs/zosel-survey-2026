// Nine made-up people with planted patterns go through the real server and the real analysis.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import test from 'node:test'
import { people } from './lib.mjs'

const dir = 'tests/out/fake', out = 'tests/out/fake_results'
const analyze = (d, o) => { execFileSync('python', ['analysis/analyze.py', d, o], { stdio: 'pipe' }); return fs.readFileSync(`${o}/index.html`, 'utf8') }
fs.rmSync(dir, { recursive: true, force: true })
execFileSync(process.execPath, ['tests/fake_family.mjs', dir])
const report = analyze(dir, out)
const text = report.replace(/<svg[\s\S]*?<\/svg>/g, '')

test('finds the planted patterns', () => {
  assert.match(text, /Felix and Zariah<\/b> are the closest pair/)
  assert.match(text, /most unusual taste overall belongs to <b>Jonathan/)
  assert.match(text, /Most modest: <b>Seth<\/b> on “Who’s the silliest\?”, by 8\.0 places/)
})

test('the map’s explanation never quotes answers about family members', () => {
  const leans = text.match(/Right side leans:[\s\S]*?<\/p>/)[0]
  for (const p of people) assert.ok(!leans.includes(p.name), p.name)
})

test('copes with a half-finished family, and shows no family averages from under 5 people', () => {
  const few = people.slice(0, 4).map((p) => p.id), half = 'tests/out/fake_half'
  fs.mkdirSync(`${half}/raw`, { recursive: true })
  for (const f of ['answers.csv', 'raw/family_answers.csv']) {
    const [head, ...rows] = fs.readFileSync(`${dir}/${f}`, 'utf8').trim().split(/\r?\n/)
    // The fourth person has only done three sections.
    const keep = rows.filter((r) => few.includes(r.split(',')[0]) && (r.split(',')[0] !== few[3] || /^\w+,(snacks|color|family),/.test(r)))
    fs.writeFileSync(`${half}/${f}`, [head, ...keep].join('\n'))
  }
  const t = analyze(half, `${half}/results`)
  assert.match(t, /4 people/)
  for (const s of ['How you see yourself', 'top pick for each trait', 'Everyone’s colors', 'family maps', 'Most likely to']) assert.ok(!t.includes(s), s)
})
