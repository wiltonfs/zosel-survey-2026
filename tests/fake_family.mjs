// Fills a data folder with nine made-up people, through the real server, for testing the analysis.
//   node tests/fake_family.mjs <data folder>
// Planted: Felix and Zariah are taste twins, Jonathan is the oddball, everyone agrees Seth is silliest
// except Seth (who ranks himself last), and Elizabeth's face rankings follow the published averages.
import fs from 'node:fs'
import { all, content, people, startServer } from './lib.mjs'

const dir = process.argv[2]
fs.mkdirSync(dir, { recursive: true })
const s = await startServer(8805, dir)
let seed = 11
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647)
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd())
const slug = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const ids = (xs) => (xs === 'people' ? people.map((p) => p.id) : xs.map((x) => (typeof x === 'string' ? slug(x.split(' | ')[0]) : x.id ?? slug(x.label))))
const faces = JSON.parse(fs.readFileSync('src/data/faces.json')), pub = JSON.parse(fs.readFileSync('analysis/faces.json'))
const common = {}, own = {}
/** Each person's hidden liking for an item: part shared by the family, part their own. */
const liking = (u, k) => {
  common[k] ??= gauss()
  const me = u === 'zariah' ? 'felix' : u
  own[me + k] ??= gauss()
  const shared = { jonathan: -0.8 }[me] ?? 0.8
  return shared * common[k] + 0.8 * own[me + k] + 0.25 * gauss()
}
const unit = (x) => 1 / (1 + Math.exp(-1.2 * x))
for (const { id: u } of people) {
  const answers = {}
  for (const q of all) {
    const k = (i) => liking(u, `${q.id}:${i}`)
    let v
    const list = q.faces ? faces[q.faces] : q.swatches || q.palettes ? Object.keys(q.swatches ?? q.palettes) : q.items && ids(q.items)
    if (q.type === 'rank') {
      const score = (i) => (q.id === 'silly' && i === 'seth' ? (u === 'seth' ? -99 : 99) : q.id.startsWith('face-') && u === 'elizabeth' ? pub[q.faces].faces[i].mean : k(i))
      const sc = Object.fromEntries(list.map((i) => [i, score(i)]))
      v = [...list].sort((a, b) => sc[b] - sc[a])
    } else if (q.type === 'slider') v = Object.fromEntries(q.rows.map((r) => { const [a, b] = [r.min ?? 0, r.max ?? 100]; return [r.id, Math.round(a + unit(k(r.id)) * (b - a))] }))
    else if (q.type === 'gradient') v = { t: +(0.25 + 0.4 * unit(k('t'))).toFixed(4), hex: '#112233', hue: 170, flipped: 0 }
    else if (q.type === 'wheel') v = { hex: '#3366cc', h: 220, s: 60, l: 50 }
    else if (q.type === 'map') v = Object.fromEntries(people.map((p) => [p.id, [Math.round(100 * unit(k(p.id + 'x'))), Math.round(100 * unit(k(p.id + 'y')))]]))
    else if (q.type === 'assign') v = Object.fromEntries(ids(q.targets).map((i) => [i, q.palette[Math.floor(unit(k(i)) * q.palette.length)]]))
    else if (q.type === 'rate') v = Object.fromEntries((q.faces ? faces[q.faces] : ids(q.rows)).map((i) => [i, 1 + Math.floor(unit(k(i)) * 6.99)]))
    else if (q.type === 'choice') { const o = ids(q.options).filter((i) => !q.notSelf || i !== u); v = o[Math.floor(unit(k('c')) * o.length)] }
    else if (q.type === 'rapid') v = Object.fromEntries(q.prompts.map((p) => { const o = Array.isArray(p) ? p.map(slug) : ids(q.options); const id = Array.isArray(p) ? slug(p.join(' or ')) : p.id ?? slug(p); return [id, o[Math.floor(unit(k(id)) * o.length)]] }))
    answers[q.id] = rnd() < 0.015 ? { skipped: true, ms: 900, at: 5 } : { v, ms: Math.round(4000 + rnd() * 30000), at: 5, shown: list }
  }
  const r = await fetch(`${s.url}/api/submit`, { method: 'POST', body: JSON.stringify({ user: u, status: 'complete', answers }) })
  if (!r.ok) throw new Error(await r.text())
}
await s.stop()
console.log(`${people.length} made-up people, ${content.sections.length} sections, in ${dir}`)
