import type { Slide } from './Deck'
import { byValue, lower, name, question, R, type Nums } from './data'
import { wrap } from './wrap'
import { Bars, Chip, Strip } from './parts'

function Votes({ votes, open, children }: { votes: Nums; open: boolean; children: React.ReactNode }) {
  return <div className="votes"><div>{byValue(votes, -1).map((u) => <span key={u}><Chip id={u} size={84} label /><b>{votes[u]} {votes[u] === 1 ? 'vote' : 'votes'}</b></span>)}</div><div className={open ? '' : 'off'}>{children}</div></div>
}
export function crystal(): Slide[] {
  const section = 'crystal', v = R.family.votes, odd = R.taste.odd.order, mins = byValue(R.minutes, -1)
  const ds = odd.map((x) => x[1]), [hi, lo] = [Math.max(...ds), Math.min(...ds)]
  const got = (votes: Nums, u: string) => (votes[u] ? `${votes[u]} of ${Object.values(votes).reduce((a, b) => a + b, 0)} votes ${votes[u] === 1 ? 'was' : 'were'} right.` : 'Nobody guessed it.')
  return [
    ...(v.oddball ? [{ id: 'oddball', section, steps: 2, title: (k: number) => (k ? `${name(odd[0][0])} has the most unique taste` : 'Whose taste is the most unique?'), sub: (k: number) => (k ? got(v.oddball.choice, odd[0][0]) + (R.taste.odd.chance < 0.05 ? ' Not luck: random answers almost never make one person stand out this much.' : '') : 'The family’s votes.'),
      body: (k: number) => <Votes votes={v.oddball.choice} open={k > 0}><h3>How far each person’s answers are from everyone else’s</h3><Strip at={Object.fromEntries(odd.map(([u, d]) => [u, (d - lo) / (hi - lo)]))} left="Most typical" right="Most unique" /></Votes> }] : []),
    ...(v.slowest ? [{ id: 'slowest', section, steps: 2, title: (k: number) => (k ? `${name(mins[0])} took the longest` : 'Who took the longest?'), sub: (k: number) => (k ? `${got(v.slowest.choice, mins[0])} Fastest: ${name(mins[mins.length - 1])}, ${Math.round(R.minutes[mins[mins.length - 1]])} minutes.` : 'The family’s votes.'),
      body: (k: number) => (k ? <Bars unit="min" rows={mins.map((u) => ({ id: u, v: R.minutes[u], note: `longest on: ${lower(question(R.longest[u].q).title.replace(/[?…]$/, ''))}` }))} /> : <Votes votes={v.slowest.choice} open={false}>{null}</Votes>) }] : []),
    ...wrap(),
  ]
}
