import type { Slide } from './Deck'
import { and, best, byValue, lower, name, nth, person, question, R, spread, type Pair2 } from './data'
import { Chip, Name, Tracks } from './parts'
import { GroupMap, groupSub, steps } from './shared'

const LENS = {
  seen: ['How the family sees each person', 'People close together got similar average rankings from everyone else.', 'seen as'],
  self: ['How people see themselves', 'People close together ranked themselves similarly.', 'seeing themselves as'],
  eyes: ['Who sees the family the same way', 'People close together ranked everyone else similarly. Their own rankings of themselves don’t count.', ''],
} as const

/** Everyone on one trait: the family's average, then where each person put themselves. */
function Trait({ q, open }: { q: string; open: boolean }) {
  const t = R.family.traits[q]
  return <Tracks max={R.people.length} ends={question(q).ends} legend={['Family’s average', 'Own answer']} open={open}
    rows={byValue(t.family).map((p) => ({ id: p, head: <Name id={p} size={40} />, person: p, dot: t.family[p], ring: t.own[p] }))} />
}
function traitSub(q: string) {
  const t = R.family.traits[q], own = Object.keys(t.own), top = own.filter((p) => t.own[p] <= 3).length, [far] = own.sort((a, b) => Math.abs(t.own[b] - t.family[b]) - Math.abs(t.own[a] - t.family[a]))
  return `${top} of ${own.length} people put themselves in the top 3. Biggest gap: ${name(far)}, whose own answer is ${nth(t.own[far])} and the family’s average is ${t.family[far].toFixed(1)}.`
}

function Likely() {
  const v = R.family.votes.likely
  return (
    <div className="likely">{question('likely').prompts.map((p: any) => {
      const [a, ...rest] = byValue(v[p.id], -1)
      const tied = rest.filter((u) => v[p.id][u] === v[p.id][a]), others = rest.filter((u) => !tied.includes(u))
      return <article key={p.id}><b>{p.label}</b><p>{[a, ...tied].map((u) => <span key={u}><Chip id={u} size={tied.length > 1 ? 52 : 66} label /><em>{v[p.id][u]}</em></span>)}</p><p className="rest">{others.map((u) => <span key={u}><Chip id={u} size={38} /><em>{v[p.id][u]}</em></span>)}</p></article>
    })}</div>
  )
}
function FamilyMap({ q: qid, open }: { q: string; open: boolean }) {
  const m = R.family.maps[qid], q = question(qid), [w, h] = [1080, 540], ids = Object.keys(m.family)
  const px = ([x, y]: Pair2): Pair2 => [40 + (x / 100) * (w - 80), h - 40 - (y / 100) * (h - 80)]
  const at = spread(ids.map((u) => px(m.family[u])), 74, w, h, 36)
  return (
    <div className="fourway">
      <b>{q.y[1]}</b><b>{q.x[0]}</b>
      <div className="plane" style={{ width: w, height: h }}>
        <svg width={w} height={h}><path d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} />{open && ids.map((u, i) => m.own[u] && <line key={u} x1={at[i][0]} y1={at[i][1]} x2={px(m.own[u])[0]} y2={px(m.own[u])[1]} style={{ stroke: person(u).color }} />)}</svg>
        {open && ids.map((u) => m.own[u] && <i key={u} className="ring" style={{ left: px(m.own[u])[0], top: px(m.own[u])[1], borderColor: person(u).color }} />)}
        {ids.map((u, i) => <Chip key={u} id={u} size={60} style={{ left: at[i][0], top: at[i][1] }} />)}
      </div>
      <b>{q.x[1]}</b><b>{q.y[0]}</b>
    </div>
  )
}

export function family(): Slide[] {
  const f = R.family, traits = Object.keys(f.traits), section = 'family'
  if (!traits.length) return []
  return [
    ...(f.lenses ? (['seen', 'self', 'eyes'] as const).map((k): Slide => {
      const m = f.lenses![k]
      return { id: `lens-${k}`, section, steps: steps(m), title: LENS[k][0], sub: (s) => (s ? groupSub(m) : LENS[k][1]), body: (s) => <GroupMap m={m} open={s > 0} /> }
    }) : []),
    ...traits.map((q): Slide => { const [top, last] = [1, -1].map((s) => and(best(f.traits[q].family, s).map(name))); return { id: `trait-${q}`, section, steps: 2, title: question(q).title, body: (s) => <Trait q={q} open={s > 0} />,
      sub: (s) => (s ? traitSub(q) : `The family’s average puts ${top} first${/ and /.test(top + last) ? ',' : ' and'} ${last} last. Votes for yourself don’t count.`) } }),
    ...(f.votes.likely ? [{ id: 'likely', section, title: 'Who’s most likely to…', sub: 'Number of votes.', body: () => <Likely /> }] : []),
    ...Object.keys(f.maps).map((q): Slide => ({ id: q, section, steps: 2, title: question(q).title, sub: (s) => (s ? 'The rings are where people put themselves.' : `The average of where everyone else put each person: ${lower(question(q).x[0])} to ${lower(question(q).x[1])}, ${lower(question(q).y[0])} to ${lower(question(q).y[1])}.`), body: (s) => <FamilyMap q={q} open={s > 0} /> })),
  ]
}
