import type { Slide } from './Deck'
import { avg, name, question, R, type Nums, type Pair2 } from './data'
import { Board, Name, Strip } from './parts'
import { agreement, lone, sectionMap } from './shared'
import { along, css, ink } from '../utils/color'

const line = (q: string): Nums => Object.fromEntries(R.people.filter((u) => R.answers[q][u]).map((u) => [u, R.answers[q][u].value]))
const paint = (stops: any) => `linear-gradient(90deg, ${Array.from({ length: 41 }, (_, i) => css(along(stops, i / 40))).join(',')})`

function Borders({ qs }: { qs: string[] }) {
  return <div className="lines">{qs.map((q) => { const o = question(q), at = line(q); return <Strip key={q} at={at} back={paint(o.stops)} left={o.left} right={o.right} marks={[{ t: avg(Object.values(at)), label: 'Family average' }, { t: R.bounds[q], label: 'Color survey' }]} /> })}</div>
}

/** Yellow to blue in one bar, with the part each person calls green left bright. */
const [YG, GB] = ['yellow-green', 'green-blue']
const hue = (q: string, t: number) => { const [a, b] = question(q).stops; return a[0] + (b[0] - a[0]) * t }
function greens() {
  const yg = line(YG), gb = line(GB)
  return R.people.filter((u) => u in yg && u in gb).map((u) => ({ u, from: hue(YG, yg[u]), to: hue(GB, gb[u]) })).sort((a, b) => b.to - b.from - (a.to - a.from))
}
function GreenZone() {
  const [y0, y1] = question(YG).stops, [g0, g1] = question(GB).stops, x = (h: number) => ((h - y0[0]) / (g1[0] - y0[0])) * 100
  const bg = `linear-gradient(90deg, ${[...Array.from({ length: 21 }, (_, i) => along([y0, y1], i / 20)), ...Array.from({ length: 21 }, (_, i) => along([g0, g1], i / 20))].map((c) => `${css(c)} ${x(c[0])}%`).join(',')})`
  const rows = [...greens(), { u: '', from: hue(YG, R.bounds[YG]), to: hue(GB, R.bounds[GB]) }]
  return (
    <div className="greens">{rows.map((r) => [
      r.u ? <Name key={r.u} id={r.u} size={44} /> : <b key="s">Color survey</b>,
      <div key={`${r.u}b`} style={{ background: bg }}><i style={{ left: 0, width: `${x(r.from)}%` }} /><i style={{ left: `${x(r.to)}%`, right: 0 }} /><u style={{ left: `${x(r.from)}%`, width: `${x(r.to) - x(r.from)}%` }} /></div>,
    ])}</div>
  )
}

const votesFor = (p: string) => Object.entries(R.family.colors[p].votes).sort((a, b) => b[1] - a[1])
const signature = (p: string) => R.answers.signature[p]?.value as string | undefined
function Bubbles({ p, open }: { p: string; open: boolean }) {
  const [w, h] = [900, 632], vs = votesFor(p), r = vs.map(([, n]) => 62 * Math.sqrt(n))
  // Pack the circles: pull everything to the middle, push overlaps apart.
  let at: Pair2[] = r.map((_, i) => [w / 2 + Math.cos(i * 2.4) * 60 * i, h / 2 + Math.sin(i * 2.4) * 50 * i])
  for (let n = 0; n < 400; n++) {
    at = at.map(([x, y]) => [x + (w / 2 - x) * 0.03, y + (h / 2 - y) * 0.05])
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
      const [dx, dy] = [at[i][0] - at[j][0] || 0.1, at[i][1] - at[j][1]], d = Math.hypot(dx, dy), k = r[i] + r[j] + 10 - d
      if (k > 0) { const s = (k / d) * (r[j] / (r[i] + r[j])), t = (k / d) * (r[i] / (r[i] + r[j])); at[i] = [at[i][0] + dx * s, at[i][1] + dy * s]; at[j] = [at[j][0] - dx * t, at[j][1] - dy * t] }
    }
  }
  const own = R.family.colors[p].own, sig = signature(p)
  return (
    <div className="bubbles">
      <div className="plane" style={{ width: w, height: h }}>{vs.map(([c, n], i) => <span key={c} style={{ left: at[i][0], top: at[i][1], width: 2 * r[i], height: 2 * r[i], background: c, color: ink(c) }}>{n}</span>)}</div>
      <div className={open ? '' : 'off'}>
        <figure><i style={{ background: own ?? '#fff' }} /><figcaption>{own ? `${name(p)}’s own pick` : 'No own pick'}</figcaption></figure>
        <figure><i style={{ background: sig ?? '#fff' }} /><figcaption>Signature color, picked from the full wheel</figcaption></figure>
      </div>
    </div>
  )
}
function AllColors() {
  return (
    <div className="allcolors">
      <span /><span className="head">What the family said, most votes first</span><span className="head">Own pick</span><span className="head">Signature</span>
      {Object.keys(R.family.colors).map((p) => [
        <Name key={p} id={p} size={46} />,
        <div key={`${p}v`}>{votesFor(p).map(([c, n]) => <i key={c} style={{ background: c, flexGrow: n, color: ink(c) }}>{n}</i>)}</div>,
        <i key={`${p}o`} className="sw" style={{ background: R.family.colors[p].own ?? '#fff' }} />, <i key={`${p}s`} className="sw" style={{ background: signature(p) }} />,
      ])}
    </div>
  )
}

export function color(): Slide[] {
  const g = greens(), s = { from: hue(YG, R.bounds[YG]), to: hue(GB, R.bounds[GB]) }, ps = Object.keys(R.family.colors)
  const sure = ps.map((p) => ({ p, n: votesFor(p)[0][1], kinds: votesFor(p).length })), top = Math.max(...sure.map((x) => x.n)), most = Math.max(...sure.map((x) => x.kinds))
  const say = (xs: typeof sure) => xs.map((x) => name(x.p)).join(' and ')
  const note = 'The survey line comes from millions of answers to an online color survey.'
  return [
    sectionMap('color', 'Color Lab'),
    { id: 'borders-1', section: 'color', title: 'Where one color becomes another', sub: `Each person’s line, from their dot down into the color. ${note}`, body: () => <Borders qs={['green-blue', 'yellow-green', 'red-orange']} /> },
    { id: 'borders-2', section: 'color', title: 'More borders', sub: note, body: () => <Borders qs={['pink-purple', 'blue-purple', 'green-blue-dark']} /> },
    { id: 'green', section: 'color', title: 'How much of this is green?', body: () => <GreenZone />,
      sub: `Widest to narrowest. ${g.filter((x) => x.from < s.from).length} of ${g.length} start green earlier than the color survey, and ${g.filter((x) => x.to > s.to).length} of ${g.length} end it later.` },
    { id: 'palettes', section: 'color', title: 'Everyone’s favorite colors', sub: 'The color each person ranked first in each question.',
      body: () => <Board qs={[['pastels', 'Pastel'], ['neons', 'Bright'], ['earth', 'Earth tone'], ['darks', 'Dark'], ['bedroom', 'Bedroom'], ['car-color', 'Car'], ['calm', 'Calmest'], ['combos', 'Combo']]} /> },
    ...agreement('color'),
    ...(ps.length ? [{ id: 'people-colors', section: 'color', steps: ps.length * 2, title: (k: number) => `What color is ${name(ps[k >> 1])}?`, body: (k: number) => <Bubbles p={ps[k >> 1]} open={k % 2 === 1} />,
      sub: (k: number) => { const v = votesFor(ps[k >> 1]); return `${v.length} different colors from the family. Bigger means more votes.` } },
    { id: 'all-colors', section: 'color', title: 'Everyone’s colors', sub: `Most agreement: ${say(sure.filter((x) => x.n === top))}, with ${top} votes for one color. Least: ${say(sure.filter((x) => x.kinds === most))}, with ${most} different colors.`, body: () => <AllColors /> }] : []),
    lone('color'),
  ]
}
