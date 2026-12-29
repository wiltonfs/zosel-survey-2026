import type { Slide } from './Deck'
import { avg, byValue, itemOf, name, question, R, type Nums } from './data'
import { PlaneMap, Slope, Strip, Thing, Tracks } from './parts'
import { agreement, lone, ranking, sectionMap } from './shared'

function Impressions() {
  return <div className="orders">{['trust', 'charge', 'roadtrip'].map((q) => <section key={q}><h3>{question(q).title}</h3><div>{byValue(R.stats[q].mean).map((i) => <figure key={i}><Thing item={itemOf(q, i)} size={142} /><figcaption>{R.stats[q].mean[i].toFixed(1)}</figcaption></figure>)}</div></section>)}</div>
}
export function faces(): Slide[] {
  const section = 'faces', F = R.faces
  if (!F.xy) return [sectionMap(section, 'Faces')]
  const agree: Nums = Object.fromEntries(Object.entries(F.agree).map(([u, a]) => [u, a.everyone])), order = byValue(agree, -1)
  const score = Object.values(F.score), mean = Object.fromEntries(R.people.map((u) => [u, avg(score.map((s) => s.people[u]).filter((x) => x != null))])), study = avg(score.map((s) => s.study.everyone)), by = byValue(mean, -1)
  const [m, w, e] = ['men', 'women', 'everyone'].map((k) => F.xy![`study-${k}`]), xy = Object.fromEntries(Object.entries(F.xy).filter(([k]) => !k.startsWith('study-') || k === 'study-everyone'))
  const apart = Math.max(Math.hypot(m[0] - e[0], m[1] - e[1]), Math.hypot(w[0] - e[0], w[1] - e[1])), [near, far] = [F.sets[0], F.sets[F.sets.length - 1]], g = F.gender
  return [
    sectionMap(section, 'Faces'),
    { id: 'faces-average', section, title: 'Where is the average person?', body: () => <PlaneMap map={{ xy }} extra={{ 'study-everyone': 'Average rater' }} />,
      sub: `The attractiveness questions only, with the ${(2513).toLocaleString('en-US')} people of the original study as one dot.${apart < 0.2 ? ' The study’s average man and average woman land on almost the same spot.' : ''}` },
    { id: 'faces-agree-study', section, title: 'Who agrees with the average rater?', sub: `Closest: ${name(order[0])} and ${name(order[1])}. Furthest: ${name(order[order.length - 1])}.`, body: () => (
      <div className="lines wide"><Strip at={agree} left="Nothing in common" right="Exactly the same order" /></div>
    ) },
    ...(g ? [{ id: 'men-women', section, title: 'Where our men and women disagree most', sub: g.chance > 0.05 ? `Average place. Could be luck: splitting the family at random gives differences this big ${Math.round(g.chance * 100)}% of the time.` : 'Average place. Random splits of the family almost never differ this much.', body: () => (
      <Tracks max={Math.max(...g.rows.map((r) => r.of))} ends={['Ranked first', 'Ranked last']} legend={['Men', 'Women']} head={360} tail={420}
        rows={g.rows.slice(0, 8).map((r) => ({ id: r.q + r.item, head: <Thing item={itemOf(r.q, r.item)} size={60} />, dot: r.men, ring: r.women, tail: <small>{question(r.q).title}</small> }))} />
    ) } as Slide] : []),
    { id: 'face-scores', section, title: 'Generous and strict scores', sub: `Average score out of 7. Highest: ${name(by[0])}, ${mean[by[0]].toFixed(1)}. Lowest: ${name(by[by.length - 1])}, ${mean[by[by.length - 1]].toFixed(1)}. The original raters: ${study.toFixed(1)}.`, body: () => (
      <div className="lines">{Object.entries(F.score).map(([q, s]) => <Strip key={q} title={q === 'rate-f' ? 'Women’s faces' : 'Men’s faces'} left="1" right="7" at={Object.fromEntries(Object.entries(s.people).map(([u, v]) => [u, (v - 1) / 6]))} marks={[{ t: (s.study.everyone - 1) / 6, label: `Original raters ${s.study.everyone.toFixed(1)}` }]} />)}</div>
    ) },
    ...agreement(section),
    { id: 'faces-study', section, title: 'Our order vs. the study’s', sub: 'Left: the set where the family and the study agree most. Right: the set where they agree least.', body: () => <div className="two">{[near, far].map(([q]) => <Slope key={q} q={q} heads={['Family', 'Study']} />)}</div> },
    ranking(section, 'celeb-men'), ranking(section, 'celeb-women'),
    { id: 'impressions', section, title: 'First impressions', sub: 'From first to last, by the family’s average.', body: () => <Impressions /> },
    lone(section),
  ]
}
