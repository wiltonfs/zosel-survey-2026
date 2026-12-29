import { people, questions } from '../data'
import type { Item, Question } from '../types'

export type Pair = [string, string]
export type Alike = {
  questions: number
  xy: Record<string, [number, number]>
  share: [number, number]
  leans?: { x: [Pair[], Pair[]]; y: [Pair[], Pair[]] }
  d: Record<string, Record<string, number>>
  twins: Record<string, { order: string[]; sure: number }>
  pairs: { who: Pair; d: number }[]
  odd: { order: [string, number][]; sure: number; chance: number }
  chance: number
  groups: string[][]
  moved: string[]
}
export type Lone = { user: string; q: string; item: string; rank: number; of: number; others: number; gap: number; nearest: number }
type Group = { mean: number; pairs: { who: Pair; place: number }[] }
export type Results = {
  people: string[]
  taste: Alike
  sections: Record<string, Alike & { agreement: [string, number][]; lone: Lone[] }>
  answers: Record<string, Record<string, Record<string, any>>>
  stats: Record<string, { mean: Record<string, number>; first?: Record<string, number>; last?: Record<string, number>; agree?: number }>
  minutes: Record<string, number>
  longest: Record<string, { q: string; seconds: number }>
  family: {
    traits: Record<string, { family: Nums; own: Nums; place: Nums }>
    votes: Record<string, Record<string, Nums>>
    colors: Record<string, { votes: Nums; own: string | null }>
    maps: Record<string, { family: Record<string, Pair2>; own: Record<string, Pair2> }>
    gaps: { user: string; q: string; own: number; family: number; gap: number }[]
    lenses?: Record<'seen' | 'self' | 'eyes', Alike>
  }
  faces: {
    xy?: Record<string, Pair2>; share: Pair2
    agree: Record<string, Record<'everyone' | 'men' | 'women', number>>
    sets: [string, number][]
    score: Record<string, { people: Nums; study: Nums }>
    gender?: { rows: { q: string; item: string; men: number; women: number; of: number }[]; chance: number }
  }
  big5: Record<string, { people: Nums; mean: number; sd: number }>
  bounds: Nums
  age: { order?: string[]; top: { q: string; item: string; r: number; at: Nums }[]; strong: number; luck: number; chance: number }
  bench: { ranks: Record<string, { source: string; values: Record<string, number> }> }
  show: { hide?: string[]; faces?: Nums; parents?: string[]; children?: string[]; groups?: Record<'couples' | 'siblings' | 'parents' | 'joined' | 'everyone', Group> }
  /** Only on the website, where the headshots come with the results. */
  photos?: Record<string, string>
  toy: { rows: string[]; cols: string[]; values: number[][]; xy: Pair2[]; share: number; pull: Pair2[]; links: { x: string; y: string; r: number }[] }
}
export type Pair2 = [number, number]
export type Nums = Record<string, number>

/** Filled in by main.tsx before anything draws. */
export let R: Results
export const setResults = (r: Results) => { R = r }

const byId = new Map(people.map((p) => [p.id, p]))
export const person = (id: string) => byId.get(id)!
export const name = (id: string) => person(id).name
/** Someone's picture: on the website from the unlocked results, on this computer from data/people, if show.json names one. */
export const photo = (id: string) => R.photos?.[id] ?? (R.show.faces?.[id] ? `people/${R.show.faces[id]}.jpg` : undefined)
export const short = (id: string) => name(id).slice(0, 3)
export const question = (id: string) => questions.find((q) => q.id === id)! as Question & Record<string, any>
export const itemOf = (qid: string, id: string): Item => {
  const q = question(qid)
  const it = (q.items ?? q.rows ?? q.targets ?? q.options).find((i: Item) => i.id === id)
  if (!q.sounds) return it
  const l = it.label.replace(/^bpm (\d+)|^bpm-(\d+)/, '$1$2 beats a minute').replace(/-/g, ' ')
  return { ...it, label: l[0].toUpperCase() + l.slice(1) }
}
export const first = (q: string, u: string) => Object.keys(R.answers[q]?.[u] ?? {}).find((i) => R.answers[q][u][i] === 1)
export const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
export const byValue = (o: Nums, sign = 1) => Object.keys(o).sort((a, b) => sign * (o[a] - o[b]))
export const lower = (s: string) => s[0].toLowerCase() + s.slice(1)
export const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
export const nth = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th')
export const best = (o: Record<string, number>, sign = 1) => { const m = Math.min(...Object.values(o).map((v) => v * sign)); return Object.keys(o).filter((k) => o[k] * sign === m) }
export const how = (sure: number) => (sure >= 0.7 ? 'clear' : sure >= 0.5 ? 'likely' : 'close call')

/** Push overlapping dots apart, as little as possible, and keep them inside the box. */
export function spread(points: Pair2[], gap: number, w: number, h: number, pad: number): Pair2[] {
  const p = points.map((a) => [...a] as Pair2)
  for (let n = 0; n < 300; n++) {
    for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) {
      const [dx, dy] = [p[i][0] - p[j][0] || 0.1, p[i][1] - p[j][1] || 0.1]
      const d = Math.hypot(dx, dy)
      if (d < gap) { const k = (gap - d) / d / 2; p[i][0] += dx * k; p[i][1] += dy * k; p[j][0] -= dx * k; p[j][1] -= dy * k }
    }
    for (const a of p) { a[0] = Math.max(pad, Math.min(w - pad, a[0])); a[1] = Math.max(pad, Math.min(h - pad, a[1])) }
  }
  return p
}
/** The same along a line: each dot stays as near its true spot as it can. */
export function fan(xs: number[], gap: number, w: number): number[] {
  const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]), out = [...xs]
  for (let n = 0; n < 400; n++) {
    for (let k = 1; k < order.length; k++) {
      const [a, b] = [order[k - 1], order[k]], d = gap - (out[b] - out[a])
      if (d > 0) { out[a] -= d / 2; out[b] += d / 2 }
    }
    for (const i of order) out[i] = Math.max(gap / 2, Math.min(w - gap / 2, out[i]))
  }
  return out
}
/** Which row each dot goes in so that dots on a line don't overlap. */
export function lanes(xs: number[], gap: number): number[] {
  const ends: number[] = [], out: number[] = []
  for (const i of xs.map((_, k) => k).sort((a, b) => xs[a] - xs[b])) {
    let l = ends.findIndex((e) => xs[i] - e >= gap)
    if (l < 0) l = ends.length
    ends[l] = xs[i]; out[i] = l
  }
  return out
}
