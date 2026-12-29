import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react'
import type { Item } from '../types'
import { PlayButton } from '../components/PlayButton'
import { byValue, fan, first, itemOf, lower, name, nth, person, photo, question, R, short, spread, type Alike, type Nums, type Pair, type Pair2 } from './data'

/** On the results page, tapping anyone follows them through every question. The slideshow leaves this empty. */
export const Follow = createContext<{ on?: string; set: (id?: string) => void } | null>(null)

/** One person: their photo in a thick ring of their color. Without a photo, a colored circle with three letters, and the name underneath if asked. */
export function Chip({ id, size = 50, label, dim, ring, style, onClick }: { id: string; size?: number; label?: boolean; dim?: boolean; ring?: string; style?: CSSProperties; onClick?: () => void }) {
  const p = person(id), pic = photo(id), follow = useContext(Follow)
  onClick ??= follow ? () => follow.set(follow.on === id ? undefined : id) : undefined
  dim ??= !!follow?.on && follow.on !== id
  const T = onClick ? 'button' : 'span'
  return (
    <T className={`who ${dim ? 'dim' : ''}`} title={p.name} style={style} onClick={onClick}>
      <span className="face" style={{ width: size, height: size, ['--s' as string]: `${size}px`, fontSize: size * 0.38, background: p.color, padding: pic && Math.max(4, size * 0.11), boxShadow: ring && `0 0 0 2px #fff, 0 0 0 7px ${ring}` }}>
        {pic ? <img src={pic} alt={p.name} /> : short(id)}
      </span>
      {label && !pic && <b>{p.name}</b>}
    </T>
  )
}
export const Name = ({ id, size = 46 }: { id: string; size?: number }) => photo(id) ? <Chip id={id} size={Math.round(size * 1.2)} /> : <span className="named"><Chip id={id} size={size} /><b>{name(id)}</b></span>

/** An answer option the way the quiz showed it: picture, color, sound, font or words. Colors never show their names. */
export function Thing({ item, size = 72 }: { item: Item; size?: number }) {
  const color = item.color || item.colors
  return (
    <span className="thing" title={color ? undefined : item.label}>
      {item.img && <img src={item.img} alt={item.label} loading="lazy" style={{ width: size, height: size }} />}
      {item.color && <i style={{ width: size, height: size, background: item.color }} />}
      {item.colors && <span className="combo" style={{ width: size * 1.5, height: size * 0.8 }}>{item.colors.map((c) => <u key={c} style={{ background: c }} />)}</span>}
      {item.audio && <PlayButton url={item.audio} name={item.label} />}
      {item.label && !color && <b style={item.font ? { fontFamily: item.font, fontSize: 32 } : undefined}>{item.label}</b>}
    </span>
  )
}

/** Three colors that stay apart for color-blind eyes too. */
const GROUPS = ['#257de0', '#f47230', '#00b894']
/** The outline around a set of points, corner by corner. */
function hull(points: Pair2[]): Pair2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (ps: Pair2[]) => ps.reduce<Pair2[]>((out, c) => {
    for (let a, b; out.length > 1 && ([a, b] = out.slice(-2)) && (b[0] - a[0]) * (c[1] - a[1]) <= (b[1] - a[1]) * (c[0] - a[0]);) out.pop()
    return [...out, c]
  }, []).slice(0, -1)
  return [...half(p), ...half(p.reverse())]
}

/** People as dots. Equal scale both ways, so distance on screen means the same in every direction. */
export function PlaneMap({ map, extra, groups = [], edges, note }: { map: Pick<Alike, 'xy' | 'leans'>; extra?: Record<string, string>; groups?: string[][]; edges?: boolean; note?: ReactNode }) {
  const [w, h, pad] = [edges ? 940 : 1472, edges ? 540 : 632, 62]
  const ids = Object.keys(map.xy), pts = ids.map((u) => map.xy[u])
  const box = [0, 1].map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))])
  const f = Math.min((w - 2 * pad) / (box[0][1] - box[0][0]), (h - 2 * pad - 36) / (box[1][1] - box[1][0]))
  const mid = box.map(([a, b]) => (a + b) / 2)
  const at = spread(pts.map(([x, y]) => [w / 2 + (x - mid[0]) * f, h / 2 - 18 - (y - mid[1]) * f] as Pair2), 110, w, h - 36, pad)
  const pos = Object.fromEntries(ids.map((u, i) => [u, at[i]]))
  const ring = (u: string) => { const g = groups.findIndex((x) => x.includes(u)); return g < 0 ? undefined : GROUPS[g] }
  const plane = (
    <div className="plane" style={{ width: w, height: h }}>
      <svg width={w} height={h}>
        {groups.map((g, i) => <path key={GROUPS[i]} className="group" style={{ fill: GROUPS[i], stroke: GROUPS[i], strokeWidth: photo(g[0]) ? 122 : 88 }} d={`M${hull(g.flatMap((u) => (photo(u) ? [[-1, 0], [1, 0], [0, 1]] : [[-16, 0], [16, 0], [-22, 40], [22, 40]]).map(([x, y]) => [pos[u][0] + x, pos[u][1] + y] as Pair2))).join('L')}Z`} />)}
      </svg>
      {ids.map((u) => extra?.[u]
        ? <span key={u} className="who study" style={{ left: pos[u][0], top: pos[u][1] }}><span className="face">★</span><b>{extra[u]}</b></span>
        : <Chip key={u} id={u} size={photo(u) ? 88 : 64} label ring={ring(u)} style={{ left: pos[u][0], top: pos[u][1] }} />)}
      {note && <p className="note corner">{note}</p>}
    </div>
  )
  if (!edges) return plane
  const End = ({ side, xs }: { side: string; xs: Pair[] }) => <div className={`edge ${side}`}><small>Ranked higher</small>{xs.map(([q, i]) => <Thing key={q} item={itemOf(q, i)} size={side === 'left' || side === 'right' ? 64 : 40} />)}</div>
  return <div className="edges"><End side="left" xs={map.leans!.x[1]} /><End side="top" xs={map.leans!.y[0]} />{plane}<End side="right" xs={map.leans!.x[0]} /><End side="bottom" xs={map.leans!.y[1]} /></div>
}

/** Who put what where: one row per item, one column per place. Point at a person to follow them. */
export function RankGrid({ q: qid }: { q: string }) {
  const [on, setOn] = useState<string>()
  const st = R.stats[qid], items = Object.keys(st.mean).sort((a, b) => st.mean[a] - st.mean[b]), n = items.length
  const ends = question(qid).ends as [string, string]
  const row = Math.min(112, 580 / n), wide = 1000 / n
  /** As large as fits when this many people share a place. */
  const fit = (c: number) => { let s = Math.min(48, row / 2 - 4); while (s > 20 && Math.ceil(c / Math.floor((wide + 4) / (s + 4))) * (s + 4) > row) s--; return s }
  return (
    <div className="ranks" style={{ gridTemplateColumns: `300px repeat(${n}, 1fr) 110px` }}>
      <span className="head">Sorted by average</span>
      {items.map((_, k) => <span className="head place" key={k}>{k + 1}{k === 0 ? ` · ${ends[0]}` : k === n - 1 ? ` · ${ends[1]}` : ''}</span>)}
      <span className="head place">Average</span>
      {items.map((it) => [
        <Thing key={it} item={itemOf(qid, it)} size={Math.min(row - 14, 84)} />,
        ...items.map((_, k) => {
          const here = R.people.filter((u) => R.answers[qid][u]?.[it] === k + 1), size = fit(here.length)
          return (
            <span className="cell" key={it + k} style={{ height: row }}>
              {here.map((u) => <span key={u} onMouseEnter={() => setOn(u)} onMouseLeave={() => setOn(undefined)}><Chip id={u} size={size} dim={!!on && on !== u} /></span>)}
            </span>
          )
        }),
        <b className="avg" key={`${it}avg`}>{st.mean[it].toFixed(1)}</b>,
      ])}
    </div>
  )
}

/** People along a line from one end to the other. Where they crowd, thin lines lead to the exact spots. */
export type Mark = { t: number; label: string }
export function Strip({ title, left, right, at, back, marks = [], band, side }: { title?: string; left?: string; right?: string; at: Nums; back?: string; marks?: Mark[]; band?: [number, number]; side?: boolean }) {
  const ids = Object.keys(at), w = side ? 1120 : 1420, size = side ? 46 : 50, up = 26
  const x = ids.map((u) => Math.max(0, Math.min(1, at[u])) * w), place = fan(x, size + 3, w), ms = [...marks].sort((a, b) => a.t - b.t)
  return (
    <div className={`line ${side ? 'side' : ''}`}>
      {title && <h3>{title}</h3>}
      <div style={{ width: w }}>
        <div className="on-line" style={{ height: size + up }}>
          <svg width={w} height={size + up}>{ids.map((u, i) => <line key={u} x1={place[i]} y1={size - 4} x2={x[i]} y2={size + up} />)}</svg>
          {ids.map((u, i) => <Chip key={u} id={u} size={size} style={{ left: place[i], top: 0 }} />)}
        </div>
        <div className="axis" style={back ? { background: back, height: 34 } : undefined}>
          {band && <em style={{ left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` }} />}
          {back && x.map((v, i) => <u key={ids[i]} style={{ left: v }} />)}
          {ms.map((m) => <i key={m.label} style={{ left: `${m.t * 100}%` }} />)}
        </div>
        {(left || ms.length > 0) && <p className="poles"><span>{left}</span>{ms.map((m, k) => <span key={m.label} className={`mark ${ms.length > 1 && !k ? 'before' : ''} ${ms.length === 1 ? 'mid' : ''}`} style={{ left: `${m.t * 100}%` }}>{m.label}</span>)}<span>{right}</span></p>}
      </div>
    </div>
  )
}

/** Two orders of the same things, joined by lines. The biggest mover is in color. */
export function Slope({ q: qid, heads }: { q: string; heads: [string, string] }) {
  const ours = R.stats[qid].mean, theirs = R.bench.ranks[qid].values
  const a = Object.keys(ours).sort((x, y) => ours[x] - ours[y]), b = Object.keys(theirs).sort((x, y) => theirs[y] - theirs[x])
  const move = Object.fromEntries(a.map((i) => [i, Math.abs(a.indexOf(i) - b.indexOf(i))])), top = Math.max(...Object.values(move))
  const row = 86, y = (k: number) => 62 + k * row + row / 2
  return (
    <div className="slope" style={{ height: 62 + a.length * row }}>
      <h3>{heads[0]}</h3><h3 className="right">{heads[1]}</h3>
      <svg width="700" height={62 + a.length * row}>
        {a.map((i) => <line key={i} x1="262" x2="438" y1={y(a.indexOf(i))} y2={y(b.indexOf(i))} className={move[i] === top && top > 1 ? 'big' : ''} />)}
      </svg>
      {a.map((i, k) => <span key={i} style={{ top: y(k) }}><Thing item={itemOf(qid, i)} size={62} /></span>)}
      {b.map((i, k) => <span key={i} className="right" style={{ top: y(k) }}><Thing item={itemOf(qid, i)} size={62} /></span>)}
    </div>
  )
}

/** Picks nobody else came close to. */
export function LoneWolves({ section, count = 6 }: { section: string; count?: number }) {
  const seen: Record<string, number> = {}, qs = new Set<string>()
  const top = R.sections[section].lone.filter((l) => {
    if (qs.has(l.q) || (seen[l.user] ?? 0) >= 2) return false
    qs.add(l.q); seen[l.user] = (seen[l.user] ?? 0) + 1
    return true
  }).slice(0, count)
  return (
    <div className="wolves">
      {top.map((l) => {
        const it = itemOf(l.q, l.item)
        return (
          <article key={l.q}>
            <p className="top"><Name id={l.user} size={56} /><b>{nth(l.rank)} of {l.of}</b></p>
            <Thing item={it} size={80} />
            <p className="track-of">
              {Array.from({ length: l.of }, (_, k) => <i key={k} />)}
              <em className={l.others > (l.of + 1) / 2 ? 'right' : ''} style={{ left: `${((l.others - 1) / (l.of - 1)) * 100}%` }}><span>everyone else {l.others.toFixed(1)}</span></em>
              <span className="mine" style={{ left: `${((l.rank - 1) / (l.of - 1)) * 100}%` }}><Chip id={l.user} size={44} /></span>
            </p>
            <small>{question(l.q).title}</small>
          </article>
        )
      })}
    </div>
  )
}

/** First picks: one row per person, one column per question. */
export function Board({ qs }: { qs: [string, string][] }) {
  return (
    <div className="board" style={{ gridTemplateColumns: `215px repeat(${qs.length}, 1fr)` }}>
      <span />{qs.map(([q, head]) => <span className="head" key={q}>{head}</span>)}
      {R.people.map((u) => [<Name key={u} id={u} size={44} />, ...qs.map(([q]) => { const i = first(q, u); return <span className="spot" key={u + q}>{i ? <Thing item={itemOf(q, i)} size={56} /> : '–'}</span> })])}
    </div>
  )
}

/** The best average in each question, and who had it first. */
export function Favorites({ qs }: { qs: string[] }) {
  return (
    <div className="favs">
      {qs.map((q) => {
        const st = R.stats[q], i = byValue(st.mean)[0]
        return (
          <article key={q}>
            <small>{question(q).title}</small>
            <Thing item={itemOf(q, i)} size={96} />
            <p>{R.people.filter((u) => first(q, u) === i).map((u) => <Chip key={u} id={u} size={42} />)}<span>average {st.mean[i].toFixed(1)}</span></p>
          </article>
        )
      })}
    </div>
  )
}

/** Who chose which option. */
export function ChoiceGrid({ rows, cols, get, head = 330 }: { rows: { id: string; node: ReactNode }[]; cols: { id: string; node: ReactNode }[]; get: (u: string, row: string) => string | undefined; head?: number }) {
  const h = 560 / rows.length
  return (
    <div className="ranks choice" style={{ gridTemplateColumns: `${head}px repeat(${cols.length}, 1fr)` }}>
      <span />{cols.map((c) => <span key={c.id} className="head place">{c.node}</span>)}
      {rows.map((r) => [<b className="lead" key={r.id}>{r.node}</b>, ...cols.map((c) => (
        <span className="cell" key={r.id + c.id} style={{ height: h }}>{R.people.filter((u) => get(u, r.id) === c.id).map((u) => <Chip key={u} id={u} size={Math.min(50, h / 2 - 4)} />)}</span>
      ))])}
    </div>
  )
}

/** Rows with a filled dot and an open ring on the same scale, joined by a line. */
export type Track = { id: string; head: ReactNode; dot: number; ring?: number; person?: string; tail?: ReactNode }
export function Tracks({ rows, max, ends, legend, open = true, tail = 0, head = 250 }: { rows: Track[]; max: number; ends: [string, string]; legend: [string, string]; open?: boolean; tail?: number; head?: number }) {
  const at = (v: number) => `${((v - 1) / (max - 1)) * 100}%`
  return (
    <div className="tracks" style={{ gridTemplateColumns: `${head}px 1fr ${tail}px`, gridAutoRows: Math.min(64, 560 / rows.length) }}>
      <span /><p className="poles"><span>1st: {lower(ends[0])}</span><span className="key"><i />{legend[0]} <i className={`ring ${open ? '' : 'off'}`} /><span className={open ? '' : 'off'}>{legend[1]}</span></span><span>{nth(max)}: {lower(ends[1])}</span></p><span />
      {rows.map((r) => {
        const c = r.person ? person(r.person).color : '#2a78d6'
        return [
          <span key={r.id}>{r.head}</span>,
          <div key={`${r.id}t`}><div>
            {r.ring != null && open && <><em style={{ left: at(Math.min(r.dot, r.ring)), width: `${(Math.abs(r.dot - r.ring) / (max - 1)) * 100}%`, background: c }} /><i className="ring" style={{ left: at(r.ring), borderColor: r.person ? c : '#eb6834' }} /></>}
            {r.person ? <Chip id={r.person} size={48} style={{ left: at(r.dot) }} /> : <i className="spot" style={{ left: at(r.dot), background: c }} />}
          </div></div>,
          <span key={`${r.id}e`}>{r.tail}</span>,
        ]
      })}
    </div>
  )
}

/** Horizontal bars, one per person. */
export function Bars({ rows, unit }: { rows: { id: string; v: number; note?: string }[]; unit: string }) {
  const top = Math.max(...rows.map((r) => r.v))
  return <div className="bars">{rows.map((r) => [<Name key={r.id} id={r.id} size={44} />, <span key={`${r.id}b`}><i style={{ width: `${(r.v / top) * 62}%` }} /><b>{Math.round(r.v)} {unit}</b>{r.note && <small>{r.note}</small>}</span>])}</div>
}

/** How much each pair has in common. The lightest box is the lowest pair on the slide, the darkest the highest. */
export function HeatMap({ score, of }: { score: (a: string, b: string) => number; of: number }) {
  const ids = R.people, all = ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => score(a, b))), [lo, hi] = [Math.min(...all), Math.max(...all)]
  return (
    <div className="heat" style={{ gridTemplateColumns: `230px repeat(${ids.length}, 1fr)` }}>
      <span />{ids.map((u) => <Chip key={u} id={u} size={46} />)}
      {ids.map((a) => [<Name key={a} id={a} size={46} />, ...ids.map((b) => {
        if (a === b) return <i key={a + b} />
        const v = score(a, b), t = (v - lo) / (hi - lo || 1)
        return <b key={a + b} title={`${name(a)} and ${name(b)}: ${v} of ${of}`} style={{ background: `color-mix(in oklab, #2370cd ${t * 100}%, #e6f1fe)`, color: t > 0.8 ? '#fff' : undefined }}>{v}</b>
      })])}
    </div>
  )
}
