import { questions } from '../data'
import type { Slide } from './Deck'
import { and, how, name, nth, R, lanes, type Pair } from './data'
import { Chip, Name, PlaneMap } from './parts'
import { groupSub, steps } from './shared'


/** Two columns of the example against each other. */
function Plot({ x, y, r }: { x: string; y: string; r: number }) {
  const { rows, cols, values } = R.toy, [w, h, left, top, size] = [362, 262, 62, 14, 188]
  const px = (v: number) => left + 10 + v * 21.5, py = (v: number) => top + size - v * (size / 10)
  const dots = new Map<string, { x: number; y: number; who: string[] }>()   // animals with the same two numbers share a dot
  rows.forEach((who, i) => {
    const [a, b] = [values[i][cols.indexOf(x)], values[i][cols.indexOf(y)]], d = dots.get(`${a},${b}`)
    if (d) d.who.push(who); else dots.set(`${a},${b}`, { x: a, y: b, who: [who] })
  })
  const all = [...dots.values()], leftward = (d: (typeof all)[0]) => d.x === 10 || all.some((o) => o.x > d.x && o.x - d.x < 3 && Math.abs(o.y - d.y) < 3)
  return (
    <figure>
      <figcaption>{r > 0.7 ? 'Go together' : r < -0.7 ? 'Opposites' : 'Not linked'}</figcaption>
      <svg width={w} height={h}>
        {[0, 5, 10].map((v) => <g key={v}>
          <line x1={px(0)} x2={px(10)} y1={py(v)} y2={py(v)} /><line x1={px(v)} x2={px(v)} y1={py(0)} y2={py(10)} />
          <text className="tick" x={px(0) - 12} y={py(v) + 6} textAnchor="end">{v}</text><text className="tick" x={px(v)} y={py(0) + 25} textAnchor="middle">{v}</text>
        </g>)}
        <text className="axis" x={px(5)} y={h - 6} textAnchor="middle">{x}</text>
        <text className="axis" transform={`translate(20 ${py(5)}) rotate(-90)`} textAnchor="middle">{y}</text>
        {all.map((d) => <g key={d.who.join()}><circle cx={px(d.x)} cy={py(d.y)} r={9} /><text x={px(d.x) + (leftward(d) ? -15 : 15)} y={py(d.y) + 7} textAnchor={leftward(d) ? 'end' : 'start'}>{d.who.join(', ')}</text></g>)}
      </svg>
    </figure>
  )
}

/** The example: the table, then pairs of columns, then the map with what drives its two directions. */
function Toy({ step }: { step: number }) {
  const { rows, cols, values, xy, pull } = R.toy
  const [w, h] = [746, 590], xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1])
  const f = Math.min((w - 250) / (Math.max(...xs) - Math.min(...xs)), (h - 230) / (Math.max(...ys) - Math.min(...ys)))
  const at = xy.map(([x, y]) => [w / 2 + (x - (Math.max(...xs) + Math.min(...xs)) / 2) * f, h / 2 - (y - (Math.max(...ys) + Math.min(...ys)) / 2) * f])
  const drives = (axis: 0 | 1, sign: 1 | -1) => cols.filter((_, k) => pull[k][axis] * sign > 0.45)
  const sides = [['right', drives(0, 1), '→'], ['left', drives(0, -1), '←'], ['top', drives(1, 1), '↑'], ['bottom', drives(1, -1), '↓']] as const
  return (
    <div className="toy">
      <table>
        <thead><tr><th />{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r}><th>{r}</th>{values[i].map((v, k) => <td key={k} style={{ background: `rgb(37 99 200 / ${0.05 + v * 0.075})`, color: v > 5 ? '#fff' : undefined }}>{v}</td>)}</tr>
          ))}
          {step > 0 && <tr className={step === 2 ? 'pull' : 'pull off'}><th>Pulls</th>{pull.map(([x, y], k) => (
            <td key={k}><svg width={96} height={76} viewBox="-48 -38 96 76"><g transform={`rotate(${(-Math.atan2(y, x) * 180) / Math.PI}) scale(${Math.hypot(x, y) / 0.75})`}><path d="M-34 0H30M16 -13L31 0L16 13" /></g></svg></td>
          ))}</tr>}
        </tbody>
      </table>
      {step === 1 && <div className="plots">{R.toy.links.map((l) => <Plot key={l.x + l.y} {...l} />)}</div>}
      {step === 2 && <div className="plane" style={{ width: w, height: h }}>
        {sides.map(([side, names, arrow]) => names.length > 0 && <span key={side} className={`drive ${side}`}><b>{arrow}</b>{names.map((c) => <span key={c}>{c}</span>)}</span>)}
        {rows.map((r, i) => <span className="dot" key={r} style={{ left: at[i][0], top: at[i][1] }}><i />{r}</span>)}
      </div>}
    </div>
  )
}

function Twins() {
  return (
    <div className="twins">
      <span className="head">Person</span><span className="head">Closest match</span><span className="head">Everyone else, from closer to further</span>
      {R.people.map((u) => {
        const t = R.taste.twins[u]
        return [
          <Name key={u} id={u} />, <span key={`${u}m`}><Name id={t.order[0]} /><small>{how(t.sure)}</small></span>,
          <span key={`${u}o`}>{t.order.slice(1).map((o) => <Chip key={o} id={o} size={50} />)}</span>,
        ]
      })}
    </div>
  )
}

function Bullseye({ step, go }: { step: number; go: (n: number) => void }) {
  const u = R.people[step], t = R.taste.twins[u], ds = R.taste.pairs.map((p) => p.d), lo = ds[0], hi = ds[ds.length - 1]
  const c = 316, r = (d: number) => 96 + ((d - lo) / (hi - lo)) * 186
  return (
    <div className="bull">
      <div className="pick">{R.people.map((p, i) => <Chip key={p} id={p} label size={52} dim={p !== u} onClick={() => go(i)} />)}<small>The closer to the middle, the more alike.</small></div>
      <div className="plane" style={{ width: 2 * c, height: 2 * c }}>
        <svg width={2 * c} height={2 * c}>{[96, 158, 220, 282].map((x) => <circle key={x} cx={c} cy={c} r={x} />)}</svg>
        {R.people.map((p) => {
          const k = t.order.indexOf(p), a = (k / t.order.length) * 2 * Math.PI - Math.PI / 2
          return <Chip key={p} id={p} size={p === u ? 92 : 58} style={p === u ? { left: c, top: c } : { left: c + Math.cos(a) * r(R.taste.d[u][p]), top: c + Math.sin(a) * r(R.taste.d[u][p]) }} />
        })}
      </div>
      <ol>{t.order.map((p) => <li key={p}><Name id={p} size={48} /></li>)}</ol>
    </div>
  )
}

const ROWS = [['couples', 'Couples'], ['siblings', 'Siblings'], ['parents', 'Parent and child'], ['joined', 'Joined later']] as const
function Pairs({ step }: { step: number }) {
  const g = R.show.groups!, total = R.taste.pairs.length, w = 1130, x = (place: number) => 42 + ((place - 1) / (total - 1)) * (w - 84)
  return (
    <div className="pairs">
      {ROWS.map(([key, label], k) => {
        const ps = g[key]?.pairs ?? [], lane = lanes(ps.map((p) => x(p.place)), 94)
        return (
          <div key={key} className={k > 0 && step === 0 ? 'off' : ''}>
            <h3>{label}</h3>
            <div style={{ width: w }}>{ps.map((p, i) => <span key={p.who.join()} style={{ left: x(p.place), top: 70 + (lane[i] - Math.max(...lane) / 2) * 47 }}><Chip id={p.who[0]} size={46} /><Chip id={p.who[1]} size={46} /></span>)}</div>
          </div>
        )
      })}
      <p className="poles"><span>1st: most alike</span><span>{nth(total)}: least alike</span></p>
    </div>
  )
}

function Parents() {
  const [a, b] = R.show.parents!, kids = R.show.children!, d = R.taste.d
  const lean = kids.map((k) => d[k][a] - d[k][b]), top = Math.max(0.08, ...lean.map(Math.abs))
  return (
    <div className="lean">
      <Chip id={a} size={104} label /><div>
        {kids.map((k, i) => <p key={k}><Chip id={k} size={74} label style={{ left: `${50 + (lean[i] / top) * 46}%` }} /></p>)}
      </div><Chip id={b} size={104} label />
    </div>
  )
}

export function opening(): Slide[] {
  const t = R.taste, n = steps(t)
  const g = R.show.groups, total = Object.values(R.minutes).reduce((a, b) => a + b, 0)
  return [
    { id: 'start', title: 'The Great Zosel Survey', bare: true, body: () => (
      <div className="cover">
        <h1>The Great<br />Zosel Survey</h1>
        <div>{R.people.map((u) => <Chip key={u} id={u} size={108} label />)}</div>
        <p>{R.people.length} people, {questions.length} questions, {Math.round(total / 60)} hours of answering</p>
      </div>
    ) },
    { id: 'how', title: 'How the maps work', steps: 3, body: (s) => <Toy step={s} />,
      sub: (s) => ['Each row is one animal’s answers. Which animals are most alike?', 'Each plot compares just two columns. Some columns go together, some are opposites.', 'PCA puts all five columns on one map. Each direction is a mix of columns, and columns that go together pull the same way.'][s] },
    { id: 'map', title: 'Everyone’s taste on one map', steps: n + 1, body: (s) => <PlaneMap map={t} edges={s === n} groups={s && s < n ? t.groups : []} />,
      sub: (s) => (s === n ? 'These answers pull people hardest toward each side.' : s ? groupSub(t) : `${t.questions} questions in two directions. The map holds ${Math.round((t.share[0] + t.share[1]) * 100)}% of the differences, so it is a sketch.`) },
    { id: 'twins', title: 'Who is each person’s closest match?', sub: '“Close call” means someone else was nearly as close.', body: () => <Twins /> },
    { id: 'closest', title: 'Who is closest to whom?', steps: R.people.length, body: (s, go) => <Bullseye step={s} go={go} />,
      sub: (s) => { const x = t.twins[R.people[s]]; return `${name(R.people[s])}: closest to ${name(x.order[0])} (${how(x.sure)}), furthest from ${name(x.order[x.order.length - 1])}.` } },
    ...(g?.couples ? [{ id: 'couples', title: (s: number) => (s ? (g.siblings.mean < g.couples.mean ? 'Siblings are more alike than couples' : 'Couples are more alike than siblings') : 'Are couples alike?'), steps: 2,
      sub: (s: number) => (s ? `All ${t.pairs.length} possible pairs, in order of how alike their answers are. The title goes by the averages.` : and(g.couples.pairs.map((p) => `${p.who.map(name).join(' and ')} are ${nth(p.place)}`)) + ` of ${t.pairs.length} pairs.`), body: (s: number) => <Pairs step={s} /> }] : []),
    ...(R.show.parents?.length === 2 && R.show.children ? [{ id: 'parents', title: 'Which parent are the children more like?', sub: 'Based on every taste question. The middle means equally like both.', body: () => <Parents /> }] : []),
  ]
}
export type { Pair }
