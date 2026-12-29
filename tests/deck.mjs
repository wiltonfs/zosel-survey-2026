// Walks through every step of the results slideshow in real Chrome.
//   node tests/deck.mjs [results.json] [shots]     "shots" also saves a picture of each step in tests/out/deck
//   node tests/deck.mjs <address> <results.bin>    the slideshow on the built website, used by tests/site.mjs
// Fails on errors, missing files, and anything that sticks out of its slide.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2), shots = args.includes('shots'), RESULTS = args.find((a) => /\.(json|bin)$/.test(a)) ?? 'analysis/out/results.json', online = args.find((a) => a.startsWith('http'))
const out = 'tests/out/deck', SHOW = 'http://localhost:8790'
// Vite runs once per project, so use the slideshow that is already open, if there is one.
let base = SHOW, vite
if (!online && !(await fetch(`${SHOW}/results.html`).then((r) => r.ok, () => false))) {
  base = 'http://localhost:8806'
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'vite.results.config.ts'], { env: { ...process.env, PORT: 8806 }, stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((ok, no) => { vite.stdout.on('data', (d) => /ready in/.test(d) && ok()); vite.on('exit', () => no(new Error('vite stopped'))) })
}
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []
let count = 0
if (shots) { fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }) }
const TV = { width: 1920, height: 1080 }, PHONE = { width: 844, height: 390 }
// Several tabs each walk their own share of the slides.
const tabs = (size, viewport, n) => Array.from({ length: n }, (_, part) => [size, viewport, part / n, (part + 1) / n])
await Promise.all([...tabs('tv', TV, 5), ...tabs('phone', PHONE, 3)].map(async ([size, viewport, from, to]) => {
  const page = await (await browser.newContext({ viewport })).newPage()
  page.on('pageerror', (e) => problems.push(`${size}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && problems.push(`${size}: ${m.text()}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${size}: ${r.status()} ${r.url()}`))
  await page.route(/\/results\.(json|bin)$/, (x) => x.fulfill({ path: RESULTS }))
  await page.goto(online ?? `${base}/results.html`)
  await page.locator('.stage').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const ids = (await page.locator('.deck').getAttribute('data-slides')).split(','), mine = ids.slice(Math.round(from * ids.length), Math.round(to * ids.length))
  await page.evaluate((id) => { location.hash = id }, mine[0])
  for (;;) {
    await page.waitForTimeout(shots && size === 'tv' ? 560 : 40)
    const where = await page.evaluate(() => location.hash.slice(1) || 'start')
    const at = ids.indexOf(where.split('/')[0])
    if (!mine.includes(ids[at])) break
    const bad = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect(), stage = box(document.querySelector('.stage')), sheet = document.querySelector('.sheet')
      const out = []
      for (const e of document.querySelectorAll('.stage *')) {
        if (e.closest('svg') || !e.getClientRects().length || (!e.matches('.face, img, header h1, header p') && ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))) continue
        const r = document.createRange(); r.selectNodeContents(e)
        const a = e.matches('.face, img') ? box(e) : r.getBoundingClientRect(), b = sheet?.contains(e) ? box(sheet) : stage, slack = 2
        if (a.left < b.left - slack || a.right > b.right + slack || a.top < b.top - slack || a.bottom > b.bottom + slack) out.push(`${e.className || e.tagName} “${e.textContent.slice(0, 30)}”`)
      }
      const head = document.querySelector('.stage header')
      if (head && [...head.children].reduce((h, c) => h + c.offsetHeight, 8) > head.offsetHeight) out.push('the title is too tall')
      return out
    })
    for (const b of bad) problems.push(`${size} ${where}: sticks out: ${b}`)
    if (shots && size === 'tv') await page.screenshot({ path: `${out}/${String(at + 1).padStart(2, '0')}-${where.replace('/', '-')}.png` })
    count++
    const next = page.locator('.controls button').last()
    if (await next.isDisabled()) break
    await page.keyboard.press('ArrowRight')
  }
}))
await browser.close()
if (vite) { vite.removeAllListeners('exit'); vite.kill() }
console.log(`${count} steps checked`)
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1) }
