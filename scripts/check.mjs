// Checks questions.json: unique ids, known types, and that every picture and sound exists.
import fs from 'node:fs'
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const { sections } = read('src/data/questions.json')
const clips = read('src/data/clips.json')
const faces = read('src/data/faces.json')
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const idOf = (x) => (typeof x === 'string' ? slug(x.split(' | ')[0]) : x.id ?? slug(x.label))
const bad = []
const ids = new Set()
let n = 0
const need = (q, f) => fs.existsSync(`public/${f}`) || bad.push(`${q.id}: missing public/${f}`)
for (const s of sections) for (const q of s.questions) {
  n++
  if (ids.has(q.id)) bad.push(`${q.id}: used twice`)
  ids.add(q.id)
  if (!['rank', 'slider', 'gradient', 'wheel', 'map', 'assign', 'rapid', 'rate', 'choice'].includes(q.type)) bad.push(`${q.id}: unknown type "${q.type}"`)
  if (!q.title) bad.push(`${q.id}: no title`)
  const src = q.items ?? q.targets ?? q.rows ?? (q.prompts?.every((p) => !Array.isArray(p)) ? q.prompts : undefined)
  const list = q.faces ? faces[q.faces] : q.swatches || q.palettes ? Object.keys(q.swatches ?? q.palettes) : Array.isArray(src) ? src.map(idOf) : []
  if (q.faces && !list) { bad.push(`${q.id}: unknown face set`); continue }
  if (q.type === 'rank' && q.items !== 'people' && list.length < 3) bad.push(`${q.id}: too few items`)
  if (new Set(list).size !== list.length) bad.push(`${q.id}: two items share an id`)
  for (const i of list) {
    if (q.faces) need(q, `media/faces/${i}.webp`)
    if (q.media) need(q, `media/${q.media}/${i}.webp`)
    if (q.sounds) need(q, `audio/${q.sounds}/${i}.${q.ext ?? 'mp3'}`)
    if (q.clips && !clips[i]) bad.push(`${q.id}: no song clip for ${i}`)
  }
  if (q.audio) need(q, q.audio)
  if (Array.isArray(q.options)) for (const o of q.options) if (o.img) need(q, o.img)
}
console.log(`${sections.length} sections, ${n} questions`)
if (bad.length) { console.error(`\n${bad.length} problems:\n  ${bad.join('\n  ')}`); process.exit(1) }
console.log('All good')
