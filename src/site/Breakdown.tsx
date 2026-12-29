import { useEffect, useState, type ReactNode } from 'react'
import type { AssignQ, ChoiceQ, GradientQ, Item, MapQ, Question, RankQ, RapidQ, RateQ, SliderQ } from '../types'
import { Food } from '../components/questions/Sliders'
import { along, css, hex, ink } from '../utils/color'
import { avg, best, byValue, fan, itemOf, lower, nth, person, R, spread, type Nums, type Pair2 } from '../results/data'
import { Chip, Thing } from '../results/parts'

/** Room inside a card, in pixels. */
function useWidth() {
  const read = () => { const w = Math.max(320, document.documentElement.clientWidth); return w < 640 ? w - 44 : Math.min(860, w - 48) - 56 }
  const [w, set] = useState(read)
  useEffect(() => { const f = () => set(read()); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return w
}
const wide = (w: number) => w > 600

/** Everyone who answered this part of a question, with their value. */
const values = (q: string, item = 'value'): Nums => Object.fromEntries(R.people.filter((u) => R.answers[q]?.[u]?.[item] != null).map((u) => [u, R.answers[q][u][item]]))
const chose = (q: string, item: string, option: string) => R.people.filter((u) => R.answers[q]?.[u]?.[item] === option)
const Chips = ({ ids, size = 32 }: { ids: string[]; size?: number }) => <span className="s-chips">{ids.map((u) => <Chip key={u} id={u} size={size} />)}</span>

/** An answer option with its second line, such as a song's artist. */
const What = ({ item, sub, size = 48 }: { item: Item; sub?: boolean; size?: number }) => <span className="s-what"><Thing item={item} size={size} />{sub && item.sub && <small>{item.sub}</small>}</span>

/** One row per item, one box per place or score, and everyone in the box they chose. */
function Boxes({ rows, n, ends }: { rows: { id: string; head: ReactNode; at: Nums; tail?: ReactNode }[]; n: number; ends: [string, string] }) {
  const w = useWidth(), head = wide(w) ? 230 : 0, room = (w - head - (head ? 16 : 0) - 4 * (n - 1)) / n
  const size = Math.max(24, Math.min(36, Math.floor((room - 6) / 2))), lap = Math.min(1.5, (room - 2 * size - 1) / 4)
  return (
    <div className="s-boxes" style={{ ['--n' as string]: n, ['--head' as string]: `${head}px`, ['--lap' as string]: `${lap}px` }}>
      <p className="s-ends"><span>1: {lower(ends[0])}</span><span>{n}: {lower(ends[1])}</span></p>
      {rows.map((r) => (
        <div className="s-row" key={r.id}>
          <div className="s-head">{r.head}{r.tail && <span className="s-tail">{r.tail}</span>}</div>
          <div className="s-places">{Array.from({ length: n }, (_, k) => {
            const here = Object.keys(r.at).filter((u) => r.at[u] === k + 1)
            return <span key={k} className={here.length ? '' : 'none'}>{here.length ? here.map((u) => <Chip key={u} id={u} size={size} />) : k + 1}</span>
          })}</div>
        </div>
      ))}
    </div>
  )
}
/** Places by the published averages, among the things we asked about. */
function published(q: string) {
  const b = R.bench.ranks[q], ids = Object.keys(R.stats[q].mean)
  if (!b || ids.some((i) => b.values[i] == null)) return
  return { word: /poll|candy/i.test(b.source) ? 'Poll' : 'Study', place: Object.fromEntries(ids.map((i) => [i, 1 + ids.filter((o) => b.values[o] > b.values[i]).length])) as Nums }
}
function Ranking({ q }: { q: RankQ }) {
  const mean = R.stats[q.id].mean, ref = published(q.id), size = q.shape === 'face' || q.kind === 'image' ? 64 : 48
  return <Boxes n={q.items.length} ends={q.ends} rows={byValue(mean).map((i) => ({ id: i, at: values(q.id, i), head: <What item={itemOf(q.id, i)} size={size} sub={q.kind !== 'book'} />,
    tail: <><b>{mean[i].toFixed(1)}</b>{ref && <small>{ref.word}: {nth(ref.place[i])}</small>}</> }))} />
}

/** Everyone along a line. Where they crowd, thin lines lead to the exact spots. */
type Mark = { t: number; label: string }
function Line({ at, title, left, right, back, marks = [], band }: { at: Nums; title?: ReactNode; left?: string; right?: string; back?: string; marks?: Mark[]; band?: [number, number] }) {
  const w = useWidth(), ids = Object.keys(at), size = Math.min(40, Math.floor(w / ids.length) - 3), up = 20
  const x = ids.map((u) => Math.max(0, Math.min(1, at[u])) * w), place = fan(x, size + 2, w)
  return (
    <div className="s-line">
      {title && <h4>{title}</h4>}
      <div className="s-on" style={{ height: size + up }}>
        <svg width={w} height={size + up} aria-hidden>{ids.map((u, i) => <line key={u} x1={place[i]} y1={size - 4} x2={x[i]} y2={size + up} />)}</svg>
        {ids.map((u, i) => <Chip key={u} id={u} size={size} style={{ left: place[i] }} />)}
      </div>
      <div className={`s-axis ${back ? 'colored' : ''}`} style={{ background: back }}>
        {band && <em style={{ left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` }} />}
        {back && x.map((v, i) => <u key={ids[i]} style={{ left: v }} />)}
        {marks.map((m, k) => <i key={m.label} className={k ? 'other' : ''} style={{ left: `${m.t * 100}%` }} />)}
      </div>
      {(left || right) && <p className="s-ends"><span>{left}</span><span>{right}</span></p>}
      {marks.length > 0 && <p className="s-key">{marks.map((m, k) => <span key={m.label}><i className={k ? 'other' : ''} />{m.label}</span>)}</p>}
    </div>
  )
}
const Lines = ({ children }: { children: ReactNode }) => <div className="s-lines">{children}</div>

function Sliders({ q }: { q: SliderQ }) {
  return <Lines>{q.rows.map((r) => {
    const v = values(q.id, r.id), xs = Object.values(v)
    if (!r.unit) return <Line key={r.id} title={r.label} left={r.left} right={r.right} at={Object.fromEntries(Object.entries(v).map(([u, x]) => [u, (x - r.min) / (r.max - r.min)]))} />
    // Real units zoom in on the answers people gave.
    const lo = Math.max(r.min, Math.floor(Math.min(...xs))), hi = Math.max(lo + 1, Math.ceil(Math.max(...xs))), m = avg(xs), say = (x: number) => `${x} ${x === 1 ? r.unit!.replace(/s$/, '').replace(/^hours/, 'hour') : r.unit}`
    return <Line key={r.id} title={r.label} left={say(lo)} right={say(hi)} at={Object.fromEntries(Object.entries(v).map(([u, x]) => [u, (x - lo) / (hi - lo)]))} marks={[{ t: (m - lo) / (hi - lo), label: `Average: ${m >= 20 ? m.toFixed(0) : m.toFixed(1)}` }]} />
  })}</Lines>
}
function Gradient({ q }: { q: GradientQ }) {
  const v = values(q.id)
  if (q.mode !== 'boundary') {
    const mode = q.mode
    return <><p className="s-ends"><span>{q.left}</span><span>{q.right}</span></p><div className="s-foods">{byValue(v).map((u) => <figure key={u}><Food mode={mode} color={hex(along(q.stops, v[u]))} /><Chip id={u} size={36} /></figure>)}</div></>
  }
  const back = `linear-gradient(90deg, ${Array.from({ length: 41 }, (_, i) => css(along(q.stops, i / 40))).join(',')})`
  return <Line at={v} back={back} left={q.left} right={q.right} marks={[{ t: avg(Object.values(v)), label: 'Family average' }, { t: R.bounds[q.id], label: 'Large online color survey' }]} />
}
function Signature() {
  const v = R.answers.signature
  return <div className="s-swatches">{R.people.filter((u) => v[u]).map((u) => <figure key={u}><i className="s-sw" style={{ background: v[u].value }} /><Chip id={u} size={36} /></figure>)}</div>
}
function SoundColors({ q }: { q: AssignQ }) {
  return <div className="s-sounds">{q.targets.map((t) => <div key={t.id}><Thing item={itemOf(q.id, t.id)} /><p>{R.people.map((u) => <span key={u}><i style={{ background: R.answers[q.id][u]?.[t.id] }} /><Chip id={u} size={28} /></span>)}</p></div>)}</div>
}

/** One block per prompt, one column per option. */
function Prompts({ q }: { q: RapidQ }) {
  const sorted = q.id === 'this-or-that' ? [...q.prompts].sort((a, b) => gap(q.id, b) - gap(q.id, a)) : q.prompts
  return <div className="s-prompts">{sorted.map((p) => (
    <div key={p.id}>
      {(p.label || p.audio) && <h4><Thing item={{ id: p.id, label: p.label, audio: p.audio }} /></h4>}
      <div style={{ gridTemplateColumns: `repeat(${p.options.length}, 1fr)` }}>{p.options.map((o) => <div key={o.id}><Thing item={o} size={44} /><Chips ids={chose(q.id, p.id, o.id)} size={30} /></div>)}</div>
    </div>
  ))}</div>
}
const gap = (q: string, p: RapidQ['prompts'][number]) => Math.abs(chose(q, p.id, p.options[0].id).length - chose(q, p.id, p.options[1].id).length)

const KHZ = [8, 10, 12, 13, 14, 15, 16, 17, 18]
function Pitch({ q }: { q: string }) {
  const heard = (u: string, id: string) => R.answers[q][u]?.[id] === 'i-hear-it', top = (u: string) => Math.max(0, ...KHZ.filter((k) => heard(u, `k${k}`)))
  return (
    <div className="s-pitch">
      <span />{KHZ.map((k) => <b key={k}>{k}</b>)}<b>Trick</b>
      {R.people.filter((u) => R.answers[q][u]).sort((a, b) => top(b) - top(a)).map((u) => [<Chip key={u} id={u} size={32} />, ...KHZ.map((k) => <i key={u + k} className={heard(u, `k${k}`) ? 'yes' : ''} />), <i key={`${u}s`} className={heard(u, 'silent') ? 'trick' : ''} />])}
      <p className="s-note">Filled: heard it, in kilohertz. “Trick” was silence. Speakers and headphones cut off high notes differently.</p>
    </div>
  )
}

function Scores({ q }: { q: RateQ }) {
  const mean = R.stats[q.id].mean, faces = R.faces.score?.[q.id], order = faces ? byValue(mean, -1) : q.rows.map((r) => r.id)
  const t = (v: number) => (v - 1) / 6
  return (
    <>
      <Boxes n={7} ends={[q.low, q.high]} rows={order.map((i) => ({ id: i, at: values(q.id, i), head: <What item={itemOf(q.id, i)} size={64} />, tail: <b>{mean[i].toFixed(1)}</b> }))} />
      {faces && <Lines><Line title="Each person’s average score" left="1" right="7" at={Object.fromEntries(Object.entries(faces.people).map(([u, v]) => [u, t(v)]))} marks={[{ t: t(avg(Object.values(faces.people))), label: 'Family average' }, { t: t(faces.study.everyone), label: `Original raters: ${faces.study.everyone.toFixed(1)}` }]} /></Lines>}
      {q.id === 'tipi-b' && Object.keys(R.big5).length > 0 && (
        <Lines>
          <p className="s-note">The ten answers combined into five traits. Gray: where about two thirds of 1,800 people landed. The mark is their average.</p>
          {Object.entries(R.big5).map(([k, b]) => <Line key={k} title={k} left="Less" right="More" at={Object.fromEntries(Object.entries(b.people).map(([u, v]) => [u, t(v)]))} band={[Math.max(0, t(b.mean - b.sd)), Math.min(1, t(b.mean + b.sd))]} marks={[{ t: t(b.mean), label: `Average: ${b.mean.toFixed(1)}` }]} />)}
        </Lines>
      )}
    </>
  )
}

function Choice({ q }: { q: ChoiceQ }) {
  const win = q.id === 'family-skittle' ? best(R.stats.skittles.mean) : []
  return <div className="s-options">{q.options.map((o) => <div key={o.id} className={win.includes(o.id) ? 'win' : ''}>{q.id === 'family-skittle' ? <Thing item={itemOf('skittles', o.id)} size={40} /> : <b>{o.label}</b>}<Chips ids={chose(q.id, 'choice', o.id)} size={36} />{win.includes(o.id) && <small>The real favorite</small>}</div>)}</div>
}
/** What people predicted next to what happened. */
function Guesses({ heads, rows }: { heads: [string, string]; rows: { u: string; guess: ReactNode; real: ReactNode; right: boolean }[] }) {
  return <div className="s-guesses"><span /><b>{heads[0]}</b><b>{heads[1]}</b><span />{rows.map((r) => [<Chip key={r.u} id={r.u} size={40} />, <span key={`${r.u}g`}>{r.guess}</span>, <span key={`${r.u}r`}>{r.real}</span>, <span key={`${r.u}x`}>{r.right ? 'Right' : ''}</span>])}</div>
}

/* ---------- questions about the family: averages, votes, and where people put themselves ---------- */
function Trait({ q }: { q: RankQ }) {
  const t = R.family.traits[q.id], n = R.people.length, at = (v: number) => `${((v - 1) / (n - 1)) * 100}%`
  return (
    <div className="s-trait">
      <p className="s-ends"><span>1: {lower(q.ends[0])}</span><span>{n}: {lower(q.ends[1])}</span></p>
      {byValue(t.family).map((p) => (
        <div key={p}>
          <p>{t.own[p] != null && <><em style={{ left: at(Math.min(t.own[p], t.family[p])), width: `${(Math.abs(t.own[p] - t.family[p]) / (n - 1)) * 100}%`, background: person(p).color }} /><i style={{ left: at(t.own[p]), borderColor: person(p).color }} /></>}<Chip id={p} size={36} style={{ left: at(t.family[p]) }} /></p>
          <small><b>{t.family[p].toFixed(1)}</b>{t.own[p] != null && `, own ${t.own[p]}`}</small>
        </div>
      ))}
      <p className="s-note">Photo: the average of everyone else’s answers. Ring: where they put themselves.</p>
    </div>
  )
}
function FamilyMap({ q }: { q: MapQ }) {
  const w = useWidth(), h = Math.min(w * 1.05, 520), m = R.family.maps[q.id], ids = Object.keys(m.family), size = wide(w) ? 52 : 38, pad = size / 2 + 4
  const px = ([x, y]: Pair2): Pair2 => [pad + (x / 100) * (w - 2 * pad), h - pad - (y / 100) * (h - 2 * pad)], at = spread(ids.map((u) => px(m.family[u])), size + 4, w, h, pad)
  return (
    <div className="s-map">
      <b>{q.y[1]}</b>
      <div className="plane" style={{ width: w, height: h }}>
        <svg width={w} height={h} aria-hidden><path d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} />{ids.map((u, i) => m.own[u] && <line key={u} x1={at[i][0]} y1={at[i][1]} x2={px(m.own[u])[0]} y2={px(m.own[u])[1]} style={{ stroke: person(u).color }} />)}</svg>
        {ids.map((u) => m.own[u] && <i key={u} className="s-ring" style={{ left: px(m.own[u])[0], top: px(m.own[u])[1], borderColor: person(u).color }} />)}
        {ids.map((u, i) => <Chip key={u} id={u} size={size} style={{ left: at[i][0], top: at[i][1] }} />)}
      </div>
      <b>{q.y[0]}</b>
      <p className="s-ends"><span>← {q.x[0]}</span><span>{q.x[1]} →</span></p>
      <p className="s-note">Photo: the average of where everyone else put them. Ring: where they put themselves.</p>
    </div>
  )
}
const Votes = ({ v }: { v: Nums }) => <span className="s-votes">{byValue(v, -1).map((u) => <span key={u}><Chip id={u} size={36} /><b>{v[u]}</b></span>)}</span>
function Likely({ q }: { q: RapidQ }) {
  return <div className="s-likely">{q.prompts.map((p) => <div key={p.id}><h4>{p.label}</h4><Votes v={R.family.votes[q.id][p.id]} /></div>)}<p className="s-note">Number of votes.</p></div>
}
function PeopleColors() {
  const c = R.family.colors
  return (
    <div className="s-paint">
      <span /><b>From the family</b><b>Own pick</b>
      {Object.keys(c).map((p) => [<Chip key={p} id={p} size={40} />, <p key={`${p}v`}>{Object.entries(c[p].votes).sort((a, b) => b[1] - a[1]).map(([x, n]) => <i key={x} style={{ background: x, flexGrow: n, color: ink(x) }}>{n}</i>)}</p>, <i key={`${p}o`} className="s-sw" style={{ background: c[p].own ?? 'none' }} />])}
      <p className="s-note">The numbers are votes, their own included.</p>
    </div>
  )
}
function Oddball({ v }: { v: Nums }) {
  const o = R.taste.odd.order, ds = o.map((x) => x[1]), [hi, lo] = [Math.max(...ds), Math.min(...ds)]
  return <><h4>The family’s votes</h4><Votes v={v} /><Lines><Line title="How far each person’s answers really are from everyone else’s" left="Most typical" right="Most unusual" at={Object.fromEntries(o.map(([u, d]) => [u, (d - lo) / (hi - lo)]))} /></Lines></>
}
function Slowest({ v }: { v: Nums }) {
  const top = Math.max(...Object.values(R.minutes))
  return <><h4>The family’s votes</h4><Votes v={v} /><h4>Time spent</h4><div className="s-bars">{byValue(R.minutes, -1).map((u) => [<Chip key={u} id={u} size={34} />, <span key={`${u}b`}><i style={{ width: `${(R.minutes[u] / top) * 70}%` }} />{Math.round(R.minutes[u])} min</span>])}</div></>
}

export function Breakdown({ q }: { q: Question }) {
  const None = <p className="s-note">Not enough answers.</p>
  if (q.about === 'family') {
    if (q.type === 'rank') return R.family.traits[q.id] ? <Trait q={q} /> : None
    if (q.type === 'map') return R.family.maps[q.id] ? <FamilyMap q={q} /> : None
    if (q.type === 'assign') return Object.keys(R.family.colors).length ? <PeopleColors /> : None
    const v = R.family.votes[q.id]
    if (!v) return None
    return q.type === 'rapid' ? <Likely q={q} /> : q.id === 'oddball' ? <Oddball v={v.choice} /> : <Slowest v={v.choice} />
  }
  if (!Object.keys(R.answers[q.id] ?? {}).length) return None
  if (q.id === 'twin') return <Guesses heads={['Guess', 'Closest match']} rows={Object.keys(R.answers.twin).map((u) => { const g = R.answers.twin[u].choice, r = R.taste.twins[u].order[0]; return { u, guess: <Chip id={g} size={40} />, real: <Chip id={r} size={40} />, right: g === r } })} />
  if (q.id === 'my-silliness' && R.family.traits.silly) return <><Guesses heads={['Guess', 'The family’s ranking']} rows={Object.keys(R.answers[q.id]).map((u) => { const g = R.answers[q.id][u].place, r = R.family.traits.silly.place[u]; return { u, guess: nth(g), real: nth(r), right: g === r } })} /><p className="s-note">1st is the silliest, 9th the most serious.</p></>
  switch (q.type) {
    case 'rank': return <Ranking q={q} />
    case 'slider': return <Sliders q={q} />
    case 'gradient': return <Gradient q={q} />
    case 'wheel': return <Signature />
    case 'assign': return <SoundColors q={q} />
    case 'rapid': return q.id === 'highest-pitch' ? <Pitch q={q.id} /> : <Prompts q={q} />
    case 'rate': return <Scores q={q} />
    case 'choice': return <Choice q={q} />
    default: return None
  }
}
