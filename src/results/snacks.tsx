import type { Slide } from './Deck'
import { and, best, itemOf, name, question, R } from './data'
import { Chip, RankGrid, Slope, Strip } from './parts'
import { agreement, lone, sectionMap } from './shared'
import { Food } from '../components/questions/Sliders'
import { along, hex } from '../utils/color'

function Predictions({ step }: { step: number }) {
  const st = R.stats.skittles, items = question('skittles').items as { id: string }[], win = best(st.mean), firsts = best(st.first!, -1)
  return (
    <div className="predict">
      {items.map(({ id }) => (
        <div key={id} className={step && win.includes(id) ? 'win' : ''}>
          <i style={{ background: itemOf('skittles', id).color }} />
          <div className="guesses">{R.people.filter((u) => R.answers['family-skittle'][u]?.choice === id).map((u) => <Chip key={u} id={u} size={66} label />)}</div>
          <dl className={step ? '' : 'off'}><dt>Average place</dt><dd>{win.includes(id) ? <mark>{st.mean[id].toFixed(1)}</mark> : st.mean[id].toFixed(1)}</dd><dt>First places</dt><dd>{firsts.includes(id) ? <mark>{st.first![id]}</mark> : st.first![id]}</dd></dl>
        </div>
      ))}
    </div>
  )
}

function Foods({ q: qid, title }: { q: 'toast' | 'banana'; title: string }) {
  const q = question(qid), order = R.people.filter((u) => R.answers[qid][u]).sort((a, b) => R.answers[qid][a].value - R.answers[qid][b].value)
  return <div className="foods"><h3>{title}</h3>{order.map((u) => <figure key={u}><Food mode={qid} color={hex(along(q.stops, R.answers[qid][u].value))} /><figcaption><Chip id={u} size={64} label /></figcaption></figure>)}</div>
}

export function snacks(): Slide[] {
  const st = R.stats.skittles, [win] = best(st.mean)
  const called = R.people.filter((u) => R.answers['family-skittle'][u]?.choice === win)
  return [
    sectionMap('snacks', 'Snack Bar'),
    { id: 'skittle-guess', section: 'snacks', steps: 2, title: (s) => (s ? 'The family’s favorite Skittle' : 'Which Skittle will be the family favorite?'),
      sub: (s) => (s ? (called.length ? `Guessed right: ${and(called.map(name))}.` : 'Nobody guessed it.') : 'Everyone’s prediction.'), body: (s) => <Predictions step={s} /> },
    { id: 'skittles', section: 'snacks', title: 'How everyone ranked the Skittles', sub: 'Point at a person to see only their ranking.', body: () => <RankGrid q="skittles" /> },
    ...agreement('snacks'),
    { id: 'candy', section: 'snacks', title: 'Our candy vs. the internet’s', sub: 'The family average next to a FiveThirtyEight poll. The biggest difference is in orange.',
      body: () => <div className="two">{['chocolate', 'fruity'].map((q) => <Slope key={q} q={q} heads={['Family', 'Poll']} />)}</div> },
    { id: 'toast', section: 'snacks', title: 'Our toast and our bananas', sub: 'In the exact colors everyone picked.', body: () => <><Foods q="toast" title="Lightest to darkest" /><Foods q="banana" title="Greenest to brownest" /></> },
    { id: 'spice', section: 'snacks', title: question('spice').title, body: () => (
      <div className="lines">{question('spice').rows.map((r: any) => <Strip key={r.id} title={r.label} left={r.left} right={r.right} at={Object.fromEntries(R.people.filter((u) => R.answers.spice[u]).map((u) => [u, R.answers.spice[u][r.id] / 100]))} />)}</div>
    ) },
    lone('snacks'),
  ]
}
