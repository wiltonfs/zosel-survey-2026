import type { Slide } from './Deck'
import { question, R } from './data'
import { Chip, Strip } from './parts'
import { sectionMap } from './shared'

function ThisOrThat() {
  const a = R.answers['this-or-that'], who = (p: any, k: number) => R.people.filter((u) => a[u]?.[p.id] === p.options[k].id)
  const ps = [...question('this-or-that').prompts].sort((x: any, y: any) => Math.abs(who(y, 0).length - who(y, 1).length) - Math.abs(who(x, 0).length - who(x, 1).length))
  return <div className="that">{ps.map((p: any) => <div key={p.id}><b>{p.options[0].label}</b><span>{who(p, 0).map((u) => <Chip key={u} id={u} size={36} />)}</span><i /><span>{who(p, 1).map((u) => <Chip key={u} id={u} size={36} />)}</span><b>{p.options[1].label}</b></div>)}</div>
}
export function you(): Slide[] {
  const section = 'you', big = Object.entries(R.big5), t = (v: number) => (v - 1) / 6
  const sliders = [...question('self-a').rows.map((r: any) => ['self-a', r]), ...question('self-b').rows.map((r: any) => ['self-b', r])] as [string, any][]
  const strip = ([q, r]: [string, any]) => <Strip key={r.id} left={r.left} right={r.right} at={Object.fromEntries(R.people.filter((u) => R.answers[q][u]).map((u) => [u, R.answers[q][u][r.id] / 100]))} />
  return [
    sectionMap(section, 'You'),
    { id: 'this-or-that', section, title: 'This or that', sub: 'From most one-sided to most evenly split.', body: () => <ThisOrThat /> },
    { id: 'self-1', section, title: 'Where people put themselves', body: () => <div className="lines">{sliders.slice(0, 4).map(strip)}</div> },
    { id: 'self-2', section, title: 'And on these', body: () => <div className="lines">{sliders.slice(4).map(strip)}</div> },
    ...(big.length ? [{ id: 'personality', section, title: 'Personality, very roughly', sub: 'From ten quick questions about yourself. Gray: where about two thirds of 1,800 people landed. Dark line: their average.', body: () => (
      <div className="lines tight">{big.map(([k, b]) => <Strip key={k} side title={k} at={Object.fromEntries(Object.entries(b.people).map(([u, v]) => [u, t(v)]))} band={[Math.max(0, t(b.mean - b.sd)), Math.min(1, t(b.mean + b.sd))]} marks={[{ t: t(b.mean), label: '' }]} />)}</div>
    ) }] : []),
  ]
}
