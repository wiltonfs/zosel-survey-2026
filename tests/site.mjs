// Checks the website in real Chrome. Needs a fresh `npm run build-site`.
//   node tests/site.mjs [results.json] [data folder] [shots] [only=questions]     (defaults: the made-up family from tests/analysis.test.mjs)
// "shots" also saves pictures of every question and person in tests/out/site.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { pack } from '../scripts/publish.mjs'
import { all, people } from './lib.mjs'

const args = process.argv.slice(2), shots = args.includes('shots'), only = args.find((a) => a.startsWith('only='))?.slice(5) ?? '', [RESULTS = 'tests/out/fake_results/results.json', DATA = 'tests/out/fake'] = args.filter((a) => a !== 'shots' && !a.startsWith('only='))
const out = 'tests/out/site', PORT = 8807, BASE = `http://localhost:${PORT}/`
if (shots) fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
// The site itself is the real build. Only the encrypted file is swapped, so a clone without anyone's answers can run this.
const BIN = `${out}/results.bin`, { key } = await pack(RESULTS, DATA, BIN), R = JSON.parse(fs.readFileSync(RESULTS, 'utf8'))
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--config', 'vite.site.config.ts'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok, no) => { vite.stdout.on('data', (d) => /localhost/.test(d) && ok()); vite.on('exit', () => no(new Error('vite stopped'))) })
const browser = await chromium.launch({ channel: 'chrome' }), problems = []
const PHONE = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, DESK = { viewport: { width: 1280, height: 850 } }

async function open(size, opts) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`${size}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && problems.push(`${size}: ${m.text()}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${size}: ${r.status()} ${r.url()}`))
  await ctx.route('**/results.bin', (x) => x.fulfill({ path: BIN, contentType: 'application/octet-stream' }))
  return page
}
/** Nothing scrolls sideways and nothing sticks out of its card. */
const layout = (page, size) => page.evaluate((s) => {
  const bad = [], w = document.documentElement.clientWidth
  if (document.documentElement.scrollWidth > w) bad.push(`${s}: the page scrolls sideways (${document.documentElement.scrollWidth} > ${w})`)
  for (const card of document.querySelectorAll('.s-card')) {
    const c = card.getBoundingClientRect(), seen = new Set()
    for (const e of card.querySelectorAll('*')) {
      if (e.closest('svg, .sr') || !e.getClientRects().length) continue
      const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), r = document.createRange(); r.selectNodeContents(e)
      const b = text ? r.getBoundingClientRect() : e.getBoundingClientRect()
      if ((b.left < c.left - 1 || b.right > c.right + 1) && !seen.has(e.className)) { seen.add(e.className); bad.push(`${s} ${card.id || card.textContent.slice(0, 20)}: ${e.tagName}.${e.className} sticks out`) }
    }
  }
  return bad
}, size)

async function questions(size, opts) {
  const page = await open(size, opts)
  await page.goto(`${BASE}#k=${key}`)
  await page.locator('.s-card').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  const cards = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.s-card')].map((c) => [c.id, {
    text: c.textContent, who: [...new Set([...c.querySelectorAll('.who')].map((e) => e.title))],
    rows: [...c.querySelectorAll('.s-row')].map((r) => r.querySelectorAll('.s-places .who').length), places: [...c.querySelectorAll('.s-row')].map((r) => [...r.querySelectorAll('.s-places > span')].map((p) => [...p.querySelectorAll('.who')].map((e) => e.title))),
  }])))
  assert.deepEqual(Object.keys(cards), all.map((q) => q.id), 'every question, in the order of the quiz')
  for (const q of all) {
    const c = cards[q.id]
    if (q.about === 'family') { if (/Not enough/.test(c.text)) problems.push(`${size} ${q.id}: empty`); continue }
    const answered = people.filter((p) => R.answers[q.id]?.[p.id]).map((p) => p.name)
    for (const n of answered) if (!c.who.includes(n)) problems.push(`${size} ${q.id}: ${n} is missing`)
    if (q.type === 'rank') {
      const items = Object.entries(R.stats[q.id].mean).sort((a, b) => a[1] - b[1]).map(([i]) => i)
      assert.equal(c.rows.length, items.length, q.id)
      items.forEach((i, k) => { if (items.filter((x) => R.stats[q.id].mean[x] === R.stats[q.id].mean[i]).length === 1) for (const p of people) { const r = R.answers[q.id][p.id]?.[i]; if (r && !c.places[k][r - 1].includes(p.name)) problems.push(`${size} ${q.id}: ${p.name} is in the wrong place for ${i}`) } })
    }
  }
  assert.equal(Object.values(cards).filter((c) => /Most agreed on in the whole survey/.test(c.text)).length, 1)
  problems.push(...await layout(page, size))
  // Following someone dims everyone else.
  await page.locator('.s-everyone .who').nth(2).click()
  assert.equal(await page.locator('.who:not(.dim)').evaluateAll((e) => new Set(e.map((x) => x.title)).size), 1)
  if (shots) await page.screenshot({ path: `${out}/${size}-top.png` })
  await page.locator('.s-following').click()
  assert.equal(await page.locator('.who.dim').count(), 0)
  await page.locator('.s-sections a').nth(3).click()
  await page.waitForFunction(() => Math.abs(document.getElementById('sound').getBoundingClientRect().top - 64) < 4)
  assert.equal(new URL(page.url()).hash, `#k=${key}&at=sound`)
  if (shots) {
    await page.locator('.s-card img[loading=lazy]').evaluateAll((xs) => { for (const x of xs) x.loading = 'eager' })
    await page.waitForFunction(() => [...document.images].every((i) => i.complete))
    await page.addStyleTag({ content: '.s-sections, .s-following { display: none !important; }' })
    for (const s of await page.locator('.s-section').all()) await s.screenshot({ path: `${out}/${size}-${await s.getAttribute('id')}.png` })
  }
}
async function everyone(size, opts) {
  const page = await open(size, opts)
  await page.goto(`${BASE}#k=${key}&at=people`)
  for (const p of people) {
    await page.locator('.s-everyone .who').nth(R.people.indexOf(p.id)).click()
    await page.locator('.s-person h2', { hasText: p.name }).waitFor()
    assert.ok(await page.locator('.s-picks > div').count() > 25, p.id)
    problems.push(...await layout(page, `${size} ${p.id}`))
    if (shots && p === people[0]) await page.screenshot({ path: `${out}/${size}-people.png`, fullPage: true })
  }
}
async function access() {
  const page = await open('access', PHONE), closed = page.getByText('The survey is closed'), card = page.locator('.s-card').first()
  for (const at of ['', '?user=andy', '#k=AAAAAAAAAAAAAAAAAAAAAA', '#k=nonsense!', 'slideshow.html']) { await page.goto('about:blank'); await page.goto(BASE + at); await closed.waitFor(); assert.equal(await card.count(), 0) }
  // The full link pasted into the same tab, then a visit without the key, then a bad key on a device that knows the good one.
  await page.goto(BASE); await closed.waitFor()
  await page.evaluate((k) => { location.hash = `k=${k}` }, key); await card.waitFor()
  for (const at of ['', '?user=andy', '#k=AAAAAAAAAAAAAAAAAAAAAA']) { await page.goto('about:blank'); await page.goto(BASE + at); await card.waitFor(); assert.ok(page.url().includes(`#k=${key}`), 'the address has the key again') }
  await page.getByText('Slideshow', { exact: true }).click(); await page.locator('.stage').waitFor()
  assert.ok(page.url().includes(`slideshow.html#k=${key}`))
  await page.locator('.controls button').last().click()
  assert.ok(/&at=how$/.test(page.url()), page.url())
  await page.setViewportSize({ width: 740, height: 360 })
  await page.evaluate(() => {
    const t = (type, x) => document.querySelector('.deck').dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchstart' ? [new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 100 })] : [], changedTouches: [new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 100 })] }))
    t('touchstart', 400); t('touchend', 250)
  })
  await page.waitForFunction(() => location.hash.endsWith('at=how/1'))
  await page.getByLabel('Every question').click(); await card.waitFor()
  assert.ok(page.url().endsWith(`/#k=${key}`), page.url())
}
function privacy() {
  const bin = fs.readFileSync(BIN).toString('latin1'), built = fs.readdirSync('dist-site', { recursive: true }).filter((f) => /\.(js|html|css|json)$/.test(f))
  for (const w of ['"answers"', '"people"', 'katarina', 'data:image']) assert.ok(!bin.includes(w), w)
  assert.ok(!built.some((f) => /results\.json/.test(f)))
  for (const f of built) { const t = fs.readFileSync(`dist-site/${f}`, 'utf8'); assert.ok(!t.includes(key) && !t.includes('"minutes":{') && !t.includes('script.google.com/macros'), f) }
}
const run = (name, job) => name.startsWith(only) && Promise.resolve().then(job).then(() => console.log(`ok   ${name}`), (e) => problems.push(`${name}: ${e.message}`))
/** The slideshow's own walk through every slide, on the built and encrypted site. */
const slides = () => new Promise((ok, no) => spawn(process.execPath, ['tests/deck.mjs', `${BASE}slideshow.html#k=${key}`, BIN], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error('see above')) : ok())))
await Promise.all([run('privacy', privacy), run('access', access), run('questions on a phone', () => questions('phone', PHONE)), run('questions on a computer', () => questions('desktop', DESK)),
  run('people on a phone', () => everyone('phone', PHONE)), run('people on a computer', () => everyone('desktop', DESK)), run('slideshow', slides)])
await browser.close()
vite.removeAllListeners('exit'); vite.kill()
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1) }
