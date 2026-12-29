import type { Slide } from './Deck'
import { avg, itemOf, question, R } from './data'
import { Chip, Thing } from './parts'

type Row = (typeof R)['age']['top'][number]
/** What an answer is about, and what up and down mean. */
function words({ q: id, item }: Row) {
  const q = question(id)
  if (q.type === 'map') { const [down, up] = item === 'x' ? q.x : q.y; return { head: <b>{down} or {up.toLowerCase()}?</b>, small: 'The family’s average', up, down } }
  if (q.type === 'gradient') return { head: <b>{q.title}</b>, small: 'Where people put the border', up: `Closer to ${q.right.toLowerCase()}`, down: `Closer to ${q.left.toLowerCase()}` }
  if (q.type === 'slider') { const r = q.rows.find((x) => x.id === item)!; return { head: <b>{r.label ?? `${r.left} or ${r.right.toLowerCase()}?`}</b>, small: q.title, up: r.right ?? 'More', down: r.left ?? 'Fewer' } }
  return { head: <Thing item={{ ...itemOf(id, item), audio: undefined }} size={40} />, small: q.title, up: q.ends[0], down: q.ends[1] }
}
/** Everyone from youngest to oldest, and as high as their answer. Rankings use their whole scale, the rest zooms in. */
function Panel({ row }: { row: Row }) {
  const [w, h, size] = [446, 196, 42], us = R.age.order!.filter((u) => u in row.at), v = us.map((u) => row.at[u]), whole = question(row.q).type === 'rank'
  const [lo, hi] = whole ? [0, 1] : [Math.min(...v), Math.max(...v)], x = (k: number) => size / 2 + 4 + (k / (us.length - 1)) * (w - size - 8), y = (a: number) => h - size / 2 - 3 - ((a - lo) / (hi - lo)) * (h - size - 6)
  const mx = (us.length - 1) / 2, my = avg(v), slope = v.reduce((s, a, k) => s + (k - mx) * (a - my), 0) / v.reduce((s, _, k) => s + (k - mx) ** 2, 0), line = (k: number) => y(Math.max(lo, Math.min(hi, my + slope * (k - mx))))
  const { head, small, up, down } = words(row)
  return (
    <article>
      <div className="top">{head}<small>{small}</small></div>
      <small className={slope < 0 ? 'right' : ''}>↑ {up}</small>
      <div className="plane" style={{ width: w, height: h }}>
        <svg width={w} height={h}><line x1={x(0)} y1={line(0)} x2={x(us.length - 1)} y2={line(us.length - 1)} /></svg>
        {us.map((u, k) => <Chip key={u} id={u} size={size} style={{ left: x(k), top: y(v[k]) }} />)}
        <small className={slope > 0 ? 'right' : ''}>↓ {down}</small>
      </div>
    </article>
  )
}
export function age(): Slide[] {
  const a = R.age
  if (!a.order) return []
  return [{ id: 'age', section: 'crystal', title: 'Does age matter?', body: () => <div className="ages">{a.top.map((row) => <Panel key={row.q} row={row} />)}</div>,
    sub: `${a.chance > 0.05 ? 'Not for taste overall: people close in age are no more alike.' : 'Yes: people close in age have more similar taste.'} These answers, from youngest to oldest, follow age most closely${a.luck > a.strong * 0.6 ? ', but luck would give about as many' : ''}.` }]
}
