import type { Slide } from './Deck'
import { avg, byValue, name, question, R, type Nums } from './data'
import { ChoiceGrid, Strip, Thing } from './parts'
import { agreement, lone, ranking, sectionMap } from './shared'

const row = (q: string, r: string): Nums => Object.fromEntries(R.people.filter((u) => R.answers[q][u]?.[r] != null).map((u) => [u, R.answers[q][u][r]]))
/** Sliders with real units, zoomed to the answers people gave. */
function Units({ rows }: { rows: [string, string, number, number][] }) {
  return <div className="lines">{rows.map(([q, r, lo, hi]) => {
    const o = question(q).rows.find((x: any) => x.id === r), v = row(q, r), m = avg(Object.values(v))
    const [a, b] = [Math.min(lo, ...Object.values(v)), Math.max(hi, ...Object.values(v))]
    return <Strip key={r} title={o.label} left={`${a} ${a === 1 ? o.unit.replace(/s$/, '') : o.unit}`} right={`${b} ${o.unit}`} at={Object.fromEntries(Object.entries(v).map(([u, x]) => [u, (x - a) / (b - a)]))} marks={[{ t: (m - a) / (b - a), label: `Average ${m >= 20 ? m.toFixed(0) : m.toFixed(1)}` }]} />
  })}</div>
}
const span = (q: string, r: string, unit = '') => { const v = row(q, r), o = byValue(v); return `${v[o[0]]}${unit} (${name(o[0])}) to ${v[o[o.length - 1]]}${unit} (${name(o[o.length - 1])})` }
export function odds(): Slide[] {
  const section = 'odds', blobs = question('blobs')
  return [
    sectionMap(section, 'Odds & Ends'),
    { id: 'sandwich', section, title: 'How much of a sandwich is it?', sub: 'Left: not a sandwich. Right: a sandwich.', body: () => (
      <div className="lines tight">{question('sandwich').rows.map((r: any) => <Strip key={r.id} side title={r.id === 'open-faced' ? 'One slice, toppings' : r.label} at={Object.fromEntries(Object.entries(row('sandwich', r.id)).map(([u, v]) => [u, v / 100]))} />)}</div>
    ) },
    { id: 'old-late', section, title: 'Where do you draw the line?', sub: `“Old” starts anywhere from ${span('old-late', 'old')}.`, body: () => <Units rows={[['old-late', 'old', 40, 90], ['old-late', 'late', 0, 20], ['old-late', 'airport', 0, 3]]} /> },
    { id: 'few-many', section, title: 'More lines', sub: `Uses before washing a towel: ${span('few-many', 'towel')}.`, body: () => <Units rows={[['few-many', 'few', 2, 6], ['few-many', 'towel', 1, 16], ['few-many', 'room', 62, 78]]} /> },
    { id: 'blobs', section, title: blobs.title, body: () => (
      <ChoiceGrid head={470} rows={blobs.prompts.map((p: any) => ({ id: p.id, node: p.label }))} cols={blobs.prompts[0].options.map((o: any) => ({ id: o.id, node: <Thing item={o} size={76} /> }))} get={(u, r) => R.answers.blobs[u]?.[r]} />
    ) },
    ...agreement(section),
    ranking(section, 'fonts'),
    lone(section),
  ]
}
