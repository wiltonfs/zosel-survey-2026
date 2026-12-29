import type { Slide } from './Deck'
import { and, name, question, R, type Alike } from './data'
import { LoneWolves, PlaneMap, RankGrid } from './parts'

/** Two steps for any map of the family: the dots, then three groups. */
export const steps = (m: Alike) => (m.groups.length ? 2 : 1)
export const groupSub = (m: Alike) => `Three groups, based on all ${m.questions} questions. ${m.moved.length ? `Going by the dots alone, ${and(m.moved.map(name))} would switch.` : 'The dots alone would give the same ones.'}`
export const GroupMap = ({ m, open }: { m: Alike; open: boolean }) => (
  <PlaneMap map={m} groups={open ? m.groups : []}
    note={m.chance > 0.05 ? `Could be luck: random answers give a map this spread out ${Math.round(m.chance * 100)}% of the time.` : 'Not luck: random answers almost never give a map this spread out.'} />
)
/** Every section opens the same way: its map, then the question people agreed on most, then least. */
export function sectionMap(id: string, title: string): Slide {
  const m = R.sections[id]
  return { id: `${id}-map`, section: id, title, steps: steps(m), sub: (s) => (s ? groupSub(m) : `${m.questions} questions on one map.`), body: (s) => <GroupMap m={m} open={s > 0} /> }
}
export function agreement(id: string): Slide[] {
  const a = R.sections[id].agreement, chance = 1 / R.people.length
  const say = (q: string, w: number) => `“${question(q).title}”: ${Math.round(w * 100)}% agreement. Random answers would give about ${Math.round(chance * 100)}%.`
  const [[top, hi], [low, lo]] = [a[0], a[a.length - 1]]
  return [
    { id: `${id}-agree`, section: id, title: 'What we agreed on most', sub: say(top, hi), body: () => <RankGrid q={top} /> },
    { id: `${id}-split`, section: id, title: 'What we agreed on least', sub: say(low, lo), body: () => <RankGrid q={low} /> },
  ]
}
export const lone = (id: string): Slide => ({ id: `${id}-alone`, section: id, title: 'On their own', sub: 'The answers furthest from everyone else’s. The line runs from first place to last.', body: () => <LoneWolves section={id} /> })
/** Everyone's ranking of one question. */
export const ranking = (section: string, q: string, title?: string, sub?: string): Slide => ({ id: q, section, title: title ?? question(q).title, sub: sub ?? 'Point at a person to see only their ranking.', body: () => <RankGrid q={q} /> })
