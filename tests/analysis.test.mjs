// Nine made-up people with planted patterns go through the real server and the real analysis.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import test from 'node:test'
import { pack, trim } from '../scripts/publish.mjs'
import { all, people } from './lib.mjs'

const dir = 'tests/out/fake', out = 'tests/out/fake_results'
const analyze = (d, o) => { execFileSync('python', ['analysis/analyze.py', d, o], { stdio: 'pipe' }); return JSON.parse(fs.readFileSync(`${o}/results.json`, 'utf8')) }
fs.rmSync(dir, { recursive: true, force: true })
execFileSync(process.execPath, ['tests/fake_family.mjs', dir])
fs.writeFileSync(`${dir}/show.json`, JSON.stringify({ couples: [['felix', 'zariah'], ['andy', 'renea']], parents: ['andy', 'renea'], children: ['seth', 'ania'], ages: Object.fromEntries(people.map((p, i) => [p.id, 91 + ((i * 4) % 9)])) }))
const r = analyze(dir, out)
const familyIds = all.filter((q) => q.about === 'family').map((q) => q.id)

test('finds the planted patterns', () => {
  assert.deepEqual(r.taste.pairs[0].who, ['felix', 'zariah'])
  assert.equal(r.taste.twins.felix.order[0], 'zariah')
  assert.ok(r.taste.twins.felix.sure > 0.95)
  assert.equal(r.taste.odd.order[0][0], 'jonathan')
  const modest = r.family.gaps.at(-1)
  assert.deepEqual([modest.user, modest.q, modest.gap], ['seth', 'silly', -8])
  assert.equal(r.show.groups.couples.pairs[0].place, 1)
})

test('every map has three groups: everyone is in one, and at most one person is alone', () => {
  for (const m of [r.taste, ...Object.values(r.sections), ...Object.values(r.family.lenses)]) {
    assert.equal(m.groups.length, 3)
    assert.deepEqual(m.groups.flat().sort(), [...r.people].sort())
    assert.ok(m.groups.filter((g) => g.length === 1).length < 2)
    assert.ok(m.moved.every((u) => r.people.includes(u)))
  }
  assert.ok(r.taste.groups.some((g) => g.includes('felix') && g.includes('zariah')))
})

test('family predictions and answers never count as taste', () => {
  // The made-up people all pick the same signature color, and a question without differences is dropped.
  const taste = all.filter((q) => q.about !== 'family' && q.section !== 'crystal' && !['gear', 'highest-pitch', 'signature'].includes(q.id))
  assert.equal(r.taste.questions, taste.length)
})

test('answers about family members leave only as averages, counts and people’s own placement', () => {
  for (const id of familyIds) assert.ok(!(id in r.answers) && !(id in r.stats), id)
  assert.ok(!r.lone.some((l) => familyIds.includes(l.q)))
  assert.deepEqual(Object.keys(r.family).sort(), ['colors', 'gaps', 'lenses', 'maps', 'traits', 'votes'])
  // The three lenses hold distances between people and nothing about which answers made them.
  const alike = ['chance', 'd', 'groups', 'moved', 'odd', 'pairs', 'questions', 'share', 'twins', 'xy']
  for (const l of Object.values(r.family.lenses)) assert.deepEqual(Object.keys(l).sort(), alike)
  for (const t of Object.values(r.family.traits)) {
    assert.deepEqual(Object.keys(t).sort(), ['family', 'own', 'place'])
    for (const part of Object.values(t)) for (const v of Object.values(part)) assert.equal(typeof v, 'number')
  }
  for (const m of Object.values(r.family.maps)) assert.deepEqual(Object.keys(m).sort(), ['family', 'own'])
  for (const c of Object.values(r.family.colors)) assert.deepEqual(Object.keys(c).sort(), ['own', 'votes'])
  for (const v of Object.values(r.family.votes)) for (const counts of Object.values(v)) for (const n of Object.values(counts)) assert.ok(Number.isInteger(n))
})

test('the website’s file is encrypted and holds only what its pages show', async () => {
  const bin = `${out}/results.bin`, { key } = await pack(`${out}/results.json`, dir, bin), file = fs.readFileSync(bin)
  assert.ok(!/katarina|"answers"/.test(file.toString('latin1')))
  const open = async (k) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: file.subarray(0, 12) }, await crypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), 'AES-GCM', false, ['decrypt']), file.subarray(12))))
  const site = await open(key)
  await assert.rejects(open('AAAAAAAAAAAAAAAAAAAAAA'))
  assert.equal((await pack(`${out}/results.json`, dir, bin)).key, key, 'the link stays the same')
  assert.deepEqual({ ...site, photos: undefined }, { ...trim(r), photos: undefined })
  for (const id of familyIds) assert.ok(!(id in site.answers) && !(id in site.stats), id)
  assert.deepEqual(Object.keys(site.family).sort(), ['colors', 'lenses', 'maps', 'traits', 'votes'])
  for (const l of Object.values(site.family.lenses)) assert.deepEqual(Object.keys(l).sort(), ['chance', 'groups', 'moved', 'questions', 'share', 'xy'])
  // Something new in results.json must not reach the website by itself.
  assert.ok(!JSON.stringify(trim({ ...r, secret: 'leak', show: { ...r.show, ages: 'leak' }, family: { ...r.family, raw: 'leak' } })).includes('leak'))

})

test('ages stay out of the results: only their order is there', () => {
  assert.ok(!('ages' in r.show))
  assert.deepEqual(r.age.order, people.map((p, i) => [p.id, (i * 4) % 9]).sort((a, b) => a[1] - b[1]).map(([id]) => id))
  assert.equal(r.age.top.length, 6)
  assert.equal(new Set(r.age.top.map((t) => t.q)).size, 6)
  for (const t of r.age.top) for (const v of Object.values(t.at)) assert.ok(v >= 0 && v <= 1)
})

test('the map’s edges never quote answers about family members', () => {
  for (const m of [r.taste, ...Object.values(r.sections)]) for (const [q] of [...m.leans.x, ...m.leans.y].flat()) assert.ok(!familyIds.includes(q))
})

test('copes with a half-finished family, and shows no family averages from under 5 people', () => {
  const few = people.slice(0, 4).map((p) => p.id), half = 'tests/out/fake_half'
  fs.mkdirSync(`${half}/raw`, { recursive: true })
  for (const f of ['answers.csv', 'raw/family_answers.csv']) {
    const [head, ...rows] = fs.readFileSync(`${dir}/${f}`, 'utf8').trim().split(/\r?\n/)
    // The fourth person has only done three sections.
    const keep = rows.filter((x) => few.includes(x.split(',')[0]) && (x.split(',')[0] !== few[3] || /^\w+,(snacks|color|family),/.test(x)))
    fs.writeFileSync(`${half}/${f}`, [head, ...keep].join('\n'))
  }
  const h = analyze(half, `${half}/results`)
  assert.equal(h.people.length, 4)
  assert.deepEqual(h.taste.groups, [])   // too few people for three groups
  for (const part of ['traits', 'votes', 'colors', 'maps', 'gaps']) assert.equal(Object.keys(h.family[part]).length, 0, part)
})

test('the quiz’s own build contains nothing from the slideshow', { skip: !fs.existsSync('dist') }, () => {
  assert.ok(!fs.existsSync('dist/results.html') && !fs.existsSync('dist/results.json'))
  for (const f of fs.readdirSync('dist/assets').filter((x) => x.endsWith('.js'))) assert.ok(!fs.readFileSync(`dist/assets/${f}`, 'utf8').includes('How the maps work'), f)
})
