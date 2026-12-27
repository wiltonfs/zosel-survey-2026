import type { Item, Person, Question, Section } from '../types'
import raw from './questions.json'
import peopleRaw from './people.json'
import clips from './clips.json'
import faceSets from './faces.json'

export const people = peopleRaw as Person[]
const BASE = import.meta.env.BASE_URL
const clipUrls = clips as Record<string, string>

export const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const asset = (p: string) => (/^https?:/.test(p) ? p : BASE + p)
export const personItems: Item[] = people.map((p) => ({ id: p.id, label: p.name, person: p, img: undefined }))

/** Items in questions.json can be "Label", "Label | small text", or a full object. */
function item(x: any, q: any): Item {
  const o: any = typeof x === 'string'
    ? (() => { const [label, sub] = x.split(' | '); return { label, sub } })()
    : { ...x }
  o.id ??= slug(o.label)
  if (o.img) o.img = asset(o.img)
  if (q.media) o.img = asset(`media/${q.media}/${o.id}.webp`)
  if (q.sounds) o.audio = asset(`audio/${q.sounds}/${o.id}.${q.ext ?? 'mp3'}`)
  if (q.clips) o.audio = clipUrls[o.id]
  return o
}

const title = (id: string) => (id[0].toUpperCase() + id.slice(1)).replace(/-/g, ' ')
const faces = (set: string): Item[] =>
  (faceSets as Record<string, string[]>)[set].map((id) => ({ id, label: '', img: asset(`media/faces/${id}.webp`) }))

/** Items come from a list, the family, a face set, or swatches / palettes keyed by name. */
function list(v: any, q: any): Item[] {
  if (v === 'people') return personItems
  if (q.faces) return faces(q.faces)
  if (q.swatches) return Object.entries(q.swatches).map(([id, color]) => ({ id, label: title(id), color: color as string }))
  if (q.palettes) return Object.entries(q.palettes).map(([id, colors]) => ({ id, label: title(id), colors: colors as string[] }))
  return v.map((x: any) => item(x, q))
}
const kindOf = (q: any) =>
  q.kind ?? (q.items === 'people' ? 'people' : q.swatches ? 'swatch' : q.palettes ? 'palette' : q.media || q.faces ? 'image' : q.sounds || q.clips ? 'audio' : 'text')

function question(q: any, section: string): Question {
  const out: any = { ...q, section }
  switch (q.type) {
    case 'rank':
      out.kind = kindOf(q)
      if (q.faces) out.shape = 'face'
      out.items = list(q.items, q)
      out.ends = q.ends ?? ['Favorite', 'Least favorite']
      break
    case 'slider':
      out.rows = q.rows.map((r: any) => ({ min: 0, max: 100, step: 1, ...r }))
      break
    case 'assign':
      out.targets = list(q.targets, q)
      break
    case 'rate':
      out.rows = list(q.rows, q)
      break
    case 'choice':
      out.options = list(q.options, {})
      out.audio = q.audio && asset(q.audio)
      break
    case 'rapid': {
      const shared = q.options && list(q.options, {})
      out.prompts = q.prompts.map((p: any) => {
        if (Array.isArray(p)) return { id: slug(p.join(' or ')), label: '', options: p.map((x) => item(x, {})) }
        const o = typeof p === 'string' ? { label: p } : { ...p }
        o.id ??= slug(o.label)
        o.options = shared
        if (q.sounds) o.audio = asset(`audio/${q.sounds}/${o.id}.${q.ext ?? 'mp3'}`)
        return o
      })
    }
  }
  return out
}

export const sections: Section[] = (raw as any).sections.map((s: any) => ({
  ...s,
  questions: s.questions.map((q: any) => question(q, s.id)),
}))
export const welcome = (raw as any).welcome as {
  intro: string[]; signoff: string; data: string; badge: string; tips: string[]
}
export const questions: Question[] = sections.flatMap((s) => s.questions)
export const sectionOf = (q: Question) => sections.find((s) => s.id === q.section)!

/** Every picture a question needs, for preloading. */
export function imagesOf(q: Question): string[] {
  const items = q.type === 'rank' ? q.items : q.type === 'rate' ? q.rows : []
  return items.flatMap((i) => (i.img ? [i.img] : []))
}
