import type { ReactNode } from 'react'
import type { Question } from '../types'
import { sectionOf } from '../data'
import { hashFor } from '../utils/address'
import { avg, itemOf, nth, R } from '../results/data'
import { holdouts } from '../results/wrap'
import { Chip, Thing } from '../results/parts'
import { Breakdown } from './Breakdown'
import { Meter } from './Site'

/** Most and least agreed on, in the whole survey or else in the section. */
function badge(q: Question): string | undefined {
  const all = Object.values(R.sections).flatMap((s) => s.agreement).sort((a, b) => b[1] - a[1]), here = R.sections[q.section]?.agreement ?? []
  const place = (xs: [string, number][]) => (xs.length > 1 ? (xs[0][0] === q.id ? 'Most' : xs[xs.length - 1][0] === q.id ? 'Least' : '') : '')
  const [whole, part] = [place(all), place(here)]
  return whole ? `${whole} agreed on in the whole survey` : part ? `${part} agreed on in ${sectionOf(q).name}` : undefined
}
/** An answer inside a sentence. Colors and faces have no name to write, so they are shown. */
function Small({ q, id }: { q: string; id: string }) {
  const it = { ...itemOf(q, id), audio: undefined }
  return it.color || it.colors || !it.label || it.font ? <span className="s-small"><Thing item={it} size={26} /></span> : <b>{it.label}</b>
}
const Who = ({ id }: { id: string }) => <span className="s-small"><Chip id={id} size={30} /></span>

/** What stands out in a ranking: something nearly everyone put first or last, and the answer furthest from the rest. */
function notes(q: string): ReactNode[] {
  const st = R.stats[q], n = Object.keys(st.mean).length, out: ReactNode[] = [], told = new Set<string>()
  const us = R.people.filter((u) => R.answers[q][u])
  for (const [k, c] of [['first', st.first!], ['last', st.last!]] as const) for (const i of Object.keys(c)) if (us.length > 5 && c[i] === us.length) out.push(<>Everyone put <Small q={q} id={i} /> {k}.</>)
  for (const h of holdouts([q])) { told.add(h.who + h.item); out.push(<>Everyone but <Who id={h.who} /> put <Small q={q} id={h.item} /> {h.place === 1 ? 'first' : 'last'}. They put it {nth(h.theirs)}.</>) }
  let far: { u: string; i: string; rank: number; others: number; gap: number } | undefined
  for (const u of us) for (const i of Object.keys(st.mean)) {
    const rank = R.answers[q][u][i], rest = us.filter((x) => x !== u).map((x) => R.answers[q][x][i]).filter((x) => x != null)
    if (rank == null || rest.length < 2) continue
    const others = avg(rest), gap = Math.abs(rank - others) / (n - 1)
    if (gap > (far?.gap ?? 0.6)) far = { u, i, rank, others, gap }
  }
  if (far && !told.has(far.u + far.i)) out.push(<><Who id={far.u} /> put <Small q={q} id={far.i} /> {nth(far.rank)}. Everyone else’s average: {far.others.toFixed(1)}.</>)
  return out
}

export function QuestionCard({ q, n }: { q: Question; n: number }) {
  const agree = q.type === 'rank' && q.about !== 'family' ? R.stats[q.id]?.agree : undefined, b = badge(q)
  const missing = q.about === 'family' ? [] : R.people.filter((u) => !R.answers[q.id]?.[u])
  return (
    <article className="s-card" id={q.id} data-type={q.type}>
      <header>
        {b && <span className="s-badge">{b}</span>}
        <h3><a href={hashFor(q.id)} aria-label={`Link to question ${n}`}>{n}</a> {q.title}</h3>
        {q.hint && <p className="s-hint">{q.hint}</p>}
        {agree != null && <p className="s-agree"><Meter value={agree} /> {Math.round(agree * 100)}% agreement</p>}
        {q.about === 'family' && <p className="s-agree">Averages and votes only</p>}
      </header>
      <Breakdown q={q} />
      {agree != null && notes(q.id).map((x, i) => <p className="s-note" key={i}>{x}</p>)}
      {missing.length > 0 && <p className="s-note s-skipped">Skipped by {missing.map((u) => <Who key={u} id={u} />)}</p>}
    </article>
  )
}
