import type { ReactNode } from 'react'
import type { Slide } from './Deck'
import { age } from './age'
import { and, avg, best, byValue, first, itemOf, lower, name, nth, question, R, type Nums } from './data'
import { Bars, Chip, HeatMap, Name, Thing } from './parts'

const count = (f: (u: string) => number): Nums => Object.fromEntries(R.people.map((u) => [u, f(u)]))
/** Rank correlation, ties sharing their average place. */
function rho(a: number[], b: number[]) {
  const rank = (v: number[]) => v.map((x) => v.filter((o) => o < x).length + (v.filter((o) => o === x).length + 1) / 2)
  const [x, y] = [rank(a), rank(b)], [mx, my] = [avg(x), avg(y)], sum = (f: (i: number) => number) => x.reduce((s, _, i) => s + f(i), 0)
  return sum((i) => (x[i] - mx) * (y[i] - my)) / Math.sqrt(sum((i) => (x[i] - mx) ** 2) * sum((i) => (y[i] - my) ** 2)) || 0
}

/** Everyone but one person put the same thing first, or last. */
export function holdouts(ranked: string[]) {
  return ranked.flatMap((q) => Object.keys(R.stats[q].mean).flatMap((item) => {
    const us = R.people.filter((u) => R.answers[q][u]?.[item]), end = Object.keys(R.stats[q].mean).length
    return [1, end].flatMap((place) => { const not = us.filter((u) => R.answers[q][u][item] !== place); return us.length > 5 && not.length === 1 ? [{ q, item, place, who: not[0], theirs: R.answers[q][not[0]][item] as number, n: us.length - 1 }] : [] })
  })).sort((a, b) => Math.abs(b.theirs - b.place) - Math.abs(a.theirs - a.place))
}
/** A heat map of how often each pair gave the same answer. */
function same(id: string, title: string, what: string, of: number, score: (a: string, b: string) => number): Slide {
  const all: Nums = Object.fromEntries(R.people.flatMap((a, i) => R.people.slice(i + 1).map((b) => [`${name(a)} and ${name(b)}`, score(a, b)])))
  const say = (sign: number) => { const k = best(all, sign); return `${k.length > 2 ? `${k.length} pairs` : k.join(', ')} (${all[k[0]]})` }
  return { id, section: 'crystal', title, sub: `Out of ${of} ${what}. Darker means more in common. Most: ${say(-1)}. Fewest: ${say(1)}.`, body: () => <HeatMap score={score} of={of} /> }
}

export function wrap(): Slide[] {
  const section = 'crystal', { answers: A, stats: S, people } = R, T = R.family.traits, traits = Object.keys(T)
  const ranked = Object.keys(S).filter((q) => S[q].agree != null && A[q])
  const top = Object.fromEntries(ranked.map((q) => [q, best(S[q].mean)]))
  const fans = (q: string, i: string) => people.filter((u) => first(q, u) === i)
  const shared = count((u) => ranked.filter((q) => top[q].includes(first(q, u)!)).length), alone = count((u) => ranked.filter((q) => first(q, u) && fans(q, first(q, u)!).length === 1).length)
  const bars = (o: Nums) => <Bars unit="" rows={byValue(o, -1).map((u) => ({ id: u, v: o[u] }))} />
  const held = holdouts(ranked).slice(0, 9), tt = A['this-or-that'] ?? {}, prompts = question('this-or-that').prompts as { id: string }[]
  const both = traits.flatMap((a, i) => traits.slice(i + 1).map((b) => ({ a, b, r: rho(people.map((p) => T[a].family[p]), people.map((p) => T[b].family[p])) }))).sort((x, y) => Math.abs(y.r) - Math.abs(x.r))

  const cards: { head: string; pic: ReactNode; text: string }[] = []
  const time = T.organized ? rho(people.map((u) => R.minutes[u]), people.map((u) => -T.organized.family[u])) : 0
  if (time > 0.5) cards.push({ head: 'Time and organization', pic: byValue(R.minutes, -1).slice(0, 3).map((u) => <Chip key={u} id={u} size={72} />), text: `The longer people took on the quiz, the more organized the family ranked them. The match is ${time.toFixed(2)}, where 1 is perfect. Longest: ${and(byValue(R.minutes, -1).slice(0, 3).map(name))}.` })
  const q = [...ranked].filter((x) => fans(x, top[x][0]).length).sort((x, y) => fans(x, top[x][0]).length - fans(y, top[y][0]).length)[0]
  if (q && itemOf(q, top[q][0]).label) cards.push({ head: 'Best average, fewest first places', pic: <Thing item={itemOf(q, top[q][0])} size={92} />, text: `“${question(q).title}” Only ${and(fans(q, top[q][0]).map(name))} put it first, and it still has the best average: ${S[q].mean[top[q][0]].toFixed(1)}.` })
  const slid = ['self-a', 'self-b', 'sandwich'], bold = count((u) => { const v = slid.flatMap((x) => Object.values(A[x]?.[u] ?? {})) as number[]; return v.length ? avg(v.map((x) => Math.abs(x - 50))) : 0 }), order = byValue(bold, -1)
  cards.push({ head: 'All the way or in the middle', pic: [order[0], order[order.length - 1]].map((u) => <Name key={u} id={u} size={72} />), text: `On the sliders about yourself and about sandwiches, ${name(order[0])} went closest to the ends and ${name(order[order.length - 1])} stayed closest to the middle.` })
  const colors = R.family.colors, only = people.filter((u) => colors[u]?.own && colors[u].votes[colors[u].own!] === 1)
  if (only.length && only.length < 4) cards.push({ head: 'Own color', pic: only.map((u) => <span className="own" key={u}><Name id={u} size={72} /><i style={{ background: colors[u].own! }} /></span>), text: `Nobody else gave ${and(only.map(name)).replace(' and ', ' or ')} the color they gave themselves.` })

  return [
    ...(held.length ? [{ id: 'wrap-holdouts', section, title: 'Everyone but one', sub: 'Everybody else put the same thing first or last.', body: () => (
      <div className="holdouts">{held.map((h) => [
        <Thing key={h.q + h.item} item={itemOf(h.q, h.item)} size={54} />, <small key={`${h.q}q${h.item}`}>{question(h.q).title}</small>, <span key={`${h.q}p${h.item}`}>{h.place === 1 ? 'First' : 'Last'} for {h.n}</span>, <Name key={`${h.q}n${h.item}`} id={h.who} size={48} />, <b key={`${h.q}t${h.item}`}>put it {nth(h.theirs)}</b>,
      ])}</div>
    ) }] : []),
    { id: 'wrap-firsts', section, title: 'First picks, all added up', sub: `Across all ${ranked.length} rankings.`, body: () => <div className="halves"><section><h3>Picked the family’s favorite</h3>{bars(shared)}</section><section><h3>Picked something nobody else did</h3>{bars(alone)}</section></div> },
    same('wrap-same-first', 'Who picked the same first choice?', 'rankings', ranked.length, (a, b) => ranked.filter((x) => first(x, a) && first(x, a) === first(x, b)).length),
    same('wrap-same-either', 'Who chose the same in This or that?', 'choices', prompts.length, (a, b) => prompts.filter((p) => tt[a]?.[p.id] != null && tt[a][p.id] === tt[b]?.[p.id]).length),
    ...age(),
    ...(both.length > 5 ? [{ id: 'wrap-traits', section, title: 'Traits that go together', sub: `How the family’s averages line up. With ${both.length} pairs of traits and ${people.length} people, some of this is luck.`, body: () => (
      <div className="together"><span className="head">The ones ranked…</span><span className="head">were also ranked…</span><span className="head">Match, where 1 is perfect</span>
        {both.slice(0, 7).map(({ a, b, r }) => [<b key={a + b}>{lower(question(a).ends[0])}</b>, <b key={`${a}2${b}`}>{lower(question(b).ends[r > 0 ? 0 : 1])}</b>, <div key={`${a}r${b}`}><u style={{ width: `${Math.abs(r) * 85}%` }} /><b>{Math.abs(r).toFixed(2)}</b></div>])}</div>
    ) }] : []),
    { id: 'wrap-facts', section, title: 'And a few more', body: () => <div className="facts">{cards.map((c) => <article key={c.head}><h3>{c.head}</h3><div>{c.pic}</div><p>{c.text}</p></article>)}</div> },
  ]
}
