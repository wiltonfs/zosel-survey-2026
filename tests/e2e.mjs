// Takes the quiz in real Chrome. Needs a fresh `npm run build`.
//   node tests/e2e.mjs phone      every question by touch
//   node tests/e2e.mjs shots      the same, slower, with a screenshot of each in tests/out/shots
//   node tests/e2e.mjs desktop    every question by mouse
//   node tests/e2e.mjs behaviour  resuming, dragging, scrolling, audio, skipping, failed sends
// With no argument, phone, desktop and behaviour run side by side.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { all, content, readCsv, startServer } from './lib.mjs'

const mode = process.argv[2]
if (!mode) {
  const codes = await Promise.all(['phone', 'desktop', 'behaviour'].map((m) => new Promise((ok) => spawn(process.execPath, ['tests/e2e.mjs', m], { stdio: 'inherit' }).on('exit', ok))))
  process.exit(codes.some(Boolean) ? 1 : 0)
}
const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }
const DESK = { viewport: { width: 1280, height: 800 } }
const srv = await startServer({ phone: 8801, desktop: 8802, behaviour: 8803, shots: 8804 }[mode])
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []
async function open(user, opts) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`${user}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && !/ERR_CONNECTION|Failed to load resource/.test(m.text()) && problems.push(`${user}: ${m.text()}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto(`${srv.url}/?user=${user}`)
  return page
}
const saved = (page, user) => page.evaluate((u) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('zosel26:') && k.endsWith(`:${u}`)))), user)
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)]

/** Answer whatever question is on screen, through the interface only. */
async function answer(page, q, touch) {
  const press = (l) => (touch ? l.tap() : l.click())
  const at = async (l, fx, fy = 0.5) => {
    await l.scrollIntoViewIfNeeded()
    const b = await l.boundingBox()
    const [x, y] = [b.x + b.width * fx, b.y + b.height * fy]
    await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  }
  if (q.type === 'rank') {
    const cards = page.locator('.card')
    const n = await cards.count()
    const blind = !!q.blind
    const ids = await cards.evaluateAll((els) => els.map((e) => e.dataset.id))
    for (const id of ids.sort(() => Math.random() - 0.5).slice(0, blind ? n : n - 1)) {
      const card = page.locator(`.card[data-id="${id}"]`)
      if (blind) { await press(card.locator('.play')); await page.waitForFunction((i) => !document.querySelector(`.card[data-id="${i}"]`).classList.contains('unheard'), id) }
      await press(card.locator(q.items === 'people' || !blind ? ':scope' : '.label'))
    }
    await page.locator('.settled').waitFor()
  } else if (q.type === 'slider') {
    for (const t of await page.locator('.track').all()) await at(t, 0.08 + Math.random() * 0.84)
  } else if (q.type === 'gradient') await at(page.locator('.track'), 0.1 + Math.random() * 0.8)
  else if (q.type === 'wheel') await at(page.locator('.wheel'), 0.3 + Math.random() * 0.4, 0.3 + Math.random() * 0.4)
  else if (q.type === 'map') for (let i = 0; i < 9; i++) await at(page.locator('.map'), 0.12 + 0.38 * (i % 3), 0.14 + 0.36 * Math.floor(i / 3))
  else if (q.type === 'assign') { const n = await page.locator('.target').count(); for (let i = 0; i < n; i++) { if (q.sounds) await press(page.locator('.play-big')); await press(pick(await page.locator('.swatches button').all())) } }
  else if (q.type === 'rapid') for (let i = 0; i < q.prompts.length; i++) {
    const label = page.locator('.rapid-n', { hasText: new RegExp(`^${i + 1} of`) })
    await label.waitFor()
    if (q.sounds) await press(page.locator('.play-big'))
    await press(pick(await page.locator('.option').all()))
  }
  else if (q.type === 'rate') for (const r of await page.locator('.rate-row').all()) await press(r.locator('button').nth(Math.floor(Math.random() * 7)))
  else if (q.type === 'choice') await press(pick(await page.locator('.option').all()))
  await page.getByRole('button', { name: 'Next', exact: true }).waitFor({ timeout: 4000 })
}

async function fullRun(user, opts, shots) {
  const touch = !!opts.hasTouch
  const page = await open(user, opts)
  const dir = `tests/out/${mode}`
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const shoot = (name) => shots && page.screenshot({ path: `${dir}/${name}.jpg`, quality: 70, type: 'jpeg' })
  await shoot('000-welcome')
  await page.getByRole('button', { name: 'Let’s go' }).click()
  let i = 0
  for (const s of content.sections) {
    for (const q of s.questions) {
      assert.equal(await page.locator('.ask h1').innerText(), q.title)
      await page.waitForFunction(() => [...document.querySelectorAll('.panel img')].every((im) => im.complete && im.naturalWidth), null, { timeout: 5000 }).catch(() => problems.push(`${q.id}: a picture didn't load`))
      const wide = await page.evaluate(() => { const b = document.querySelector('.body'); return b.scrollWidth - b.clientWidth })
      if (wide > 1) problems.push(`${q.id}: scrolls sideways by ${wide}px`)
      const n = String(++i).padStart(3, '0')
      await shoot(`${n}-${q.id}-a`)
      await answer(page, q, touch)
      if (shots) { await page.waitForTimeout(450); await shoot(`${n}-${q.id}-b`) }
      await page.getByRole('button', { name: 'Next', exact: true }).click()
    }
    await page.locator('.break').waitFor()
    await shoot(`${String(i).padStart(3, '0')}-zz-break`)
    await page.locator('.break .primary').click()
  }
  assert.match(await page.locator('h1').innerText(), /every single one/)
  await page.getByRole('button', { name: 'Submit my answers' }).click()
  await page.getByText('That’s everything').waitFor()
  await shoot('999-done')

  // Every saved row must match what this browser holds, with family answers only in the raw file.
  const mine = (await saved(page, user)).answers
  const taste = readCsv(`${srv.dir}/answers.csv`).filter((r) => r.user === user)
  const fam = readCsv(`${srv.dir}/raw/family_answers.csv`).filter((r) => r.user === user)
  const isFam = new Set(all.filter((q) => q.about === 'family').map((q) => q.id))
  assert.ok(taste.every((r) => !isFam.has(r.question)), 'family answer leaked into answers.csv')
  assert.ok(fam.every((r) => isFam.has(r.question)))
  let checked = 0
  for (const q of all) {
    const rows = [...taste, ...fam].filter((r) => r.question === q.id)
    const v = mine[q.id].v
    if (Array.isArray(v)) { assert.deepEqual(rows.map((r) => [r.item, +r.value]), v.map((id, k) => [id, k + 1]), q.id); assert.ok(rows.every((r) => +r.shown_position >= 1)) }
    else if (typeof v === 'string') assert.equal(rows[0].value, v)
    else assert.deepEqual(rows.map((r) => r.value), Object.values(v).flat().map(String), q.id)
    assert.ok(mine[q.id].ms > 0, `${q.id} has no timing`)
    checked += rows.length
  }
  console.log(`${mode}: ${all.length} questions answered, ${checked} saved values match`)
}

async function behaviour() {
  const user = 'seth'
  let page = await open(user, PHONE)
  const cdp = await page.context().newCDPSession(page)
  const touchAt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  const jump = async (id) => {
    await page.getByLabel('Jump to a question').first().click()
    await page.locator('.dots button').nth(all.findIndex((q) => q.id === id)).click()
    await page.locator('.ask h1', { hasText: all.find((q) => q.id === id).title }).first().waitFor()
  }
  await page.getByRole('button', { name: 'Let’s go' }).click()

  // No default answers: nothing can be submitted untouched.
  assert.equal(await page.getByRole('button', { name: 'Next', exact: true }).count(), 0)
  // Half a ranking survives closing the tab.
  const first = page.locator('.card')
  const firstId = await first.nth(2).getAttribute('data-id')
  await first.nth(2).tap(); await first.nth(0).tap()
  await page.waitForTimeout(100)
  await page.reload()
  await page.getByRole('button', { name: 'Carry on' }).click()
  assert.equal(await page.locator(`.card[data-id="${firstId}"] .badge`).innerText(), '1')
  // Tapping again takes the number away and the rest move up.
  await page.locator(`.card[data-id="${firstId}"]`).tap()
  assert.equal(await page.locator('.badge.on').count(), 1)
  assert.equal(await page.locator('.badge.on').innerText(), '1')
  console.log('behaviour: half-finished answers survive a reload, and taps can be undone')

  // Hold and drag reorders a finished ranking.
  await page.getByRole('button', { name: 'Start over' }).tap()
  await answer(page, all[0], true)
  const order = () => page.locator('.card').evaluateAll((e) => e.map((x) => x.dataset.id))
  const before = await order()
  await page.waitForTimeout(500)
  let [x, y] = await mid(page.locator('.card').first())
  const [tx, ty] = await mid(page.locator('.card').last())
  await touchAt('touchStart', x, y); await page.waitForTimeout(260)
  for (let k = 1; k <= 12; k++) { await touchAt('touchMove', x + ((tx - x) * k) / 12, y + ((ty - y) * k) / 12); await page.waitForTimeout(16) }
  await touchAt('touchEnd'); await page.waitForTimeout(400)
  assert.deepEqual(await order(), [...before.slice(1), before[0]])
  assert.deepEqual((await saved(page, user)).answers.skittles.v, [...before.slice(1), before[0]])

  // A quick swipe over cards scrolls instead of dragging or ranking.
  await jump('books-a')
  await page.setViewportSize({ width: 390, height: 520 })
  ;[x, y] = await mid(page.locator('.card').nth(0))
  await touchAt('touchStart', x, y)
  for (let k = 1; k <= 10; k++) { await touchAt('touchMove', x, y - k * 14); await page.waitForTimeout(12) }
  await touchAt('touchEnd'); await page.waitForTimeout(300)
  assert.ok(await page.evaluate(() => document.querySelector('.body').scrollTop) > 40, 'swipe did not scroll')
  assert.equal(await page.locator('.badge.on').count(), 0)
  // The same goes for swiping over sliders.
  await jump('sandwich')
  ;[x, y] = await mid(page.locator('.track').nth(0))
  await touchAt('touchStart', x, y)
  for (let k = 1; k <= 10; k++) { await touchAt('touchMove', x, y - k * 14); await page.waitForTimeout(12) }
  await touchAt('touchEnd'); await page.waitForTimeout(200)
  assert.equal(await page.locator('.thumb').count(), 0, 'scrolling set a slider')
  await page.setViewportSize(PHONE.viewport)
  console.log('behaviour: hold-to-drag reorders; swiping scrolls without answering')

  // Play never ranks, and only one clip plays at a time.
  await jump('beats')
  await page.locator('.play').nth(0).tap()
  await page.locator('.play.is-playing').waitFor()
  await page.locator('.play').nth(1).tap()
  await page.waitForFunction(() => document.querySelectorAll('.play')[1].classList.contains('is-playing'))
  assert.equal(await page.locator('.play.is-playing').count(), 1)
  assert.equal(await page.locator('.badge.on').count(), 0)
  // A sound that hasn't been played can't be ranked: the first tap plays it instead.
  await page.locator('.card').nth(2).locator('.label').tap()
  assert.equal(await page.locator('.badge.on').count(), 0)
  await jump('songs-a')
  await page.locator('.play').nth(0).tap()
  await page.locator('.play.is-playing').waitFor({ timeout: 15000 })
  console.log('behaviour: play buttons never rank, one clip at a time, real songs stream')

  // Drag a placed person on the map.
  await jump('map-plans')
  await answer(page, all.find((q) => q.id === 'map-plans'), true)
  const pin = page.locator('.pin').first(); const pid = await pin.getAttribute('data-id')
  const was = (await saved(page, user)).answers['map-plans'].v[pid]
  ;[x, y] = await mid(pin)
  await touchAt('touchStart', x, y); await touchAt('touchMove', x + 40, y + 30); await touchAt('touchMove', x + 80, y + 60); await touchAt('touchEnd')
  await page.waitForTimeout(100)
  const now = (await saved(page, user)).answers['map-plans'].v[pid]
  assert.ok(now[0] > was[0] && now[1] < was[1], `pin moved from ${was} to ${now}`)

  // The menu hides unopened titles.
  await page.getByLabel('Jump to a question').first().click()
  assert.match(await page.locator('.dots button').nth(60).getAttribute('aria-label'), /Unopened/)
  await page.getByRole('button', { name: 'Finish and submit' }).click()
  assert.match(await page.locator('.lead').innerText(), /questions are still open/)

  // The connection drops during submit: nothing is lost, and Retry works.
  await page.waitForTimeout(500)
  await page.route('**/api/submit', (r) => r.abort())
  await page.getByRole('button', { name: 'Submit my answers' }).click()
  await page.getByRole('alert').waitFor()
  await page.getByRole('button', { name: 'Download my answers' }).waitFor()
  await page.unroute('**/api/submit')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('That’s everything').waitFor()
  const rec = JSON.parse(fs.readFileSync(`${srv.dir}/raw/people/seth.json`))
  assert.equal(rec.status, 'complete')
  assert.ok(rec.answers.skittles && rec.answers['map-plans'] && !rec.answers.beats)
  console.log('behaviour: map dragging, hidden titles, failed send and retry all work')

  page = await open('nobody', PHONE)
  assert.equal(await page.locator('.option.person').count(), 9)
}

try {
  if (mode === 'phone') await fullRun('andy', PHONE, false)
  if (mode === 'shots') await fullRun('zariah', PHONE, true)
  if (mode === 'desktop') await fullRun('renea', DESK, false)
  if (mode === 'behaviour') await behaviour()
  assert.deepEqual([...new Set(problems)], [])
  console.log(`${mode}: passed`)
} catch (e) {
  console.error(`${mode}: FAILED`, e.message, '\n', e.stack?.split('\n').slice(1, 5).join('\n'), [...new Set(problems)])
  process.exitCode = 1
} finally {
  await browser.close(); await srv.stop()
  fs.rmSync(srv.dir, { recursive: true, force: true })
}
