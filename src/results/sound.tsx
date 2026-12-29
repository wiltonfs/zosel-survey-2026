import type { Slide } from './Deck'
import { and, itemOf, name, question, R } from './data'
import { ChoiceGrid, Chip, Name, Slope, Thing } from './parts'
import { agreement, lone, sectionMap } from './shared'

const heard = (u: string, id: string) => R.answers['highest-pitch'][u]?.[id] === 'i-hear-it'
const KHZ = [8, 10, 12, 13, 14, 15, 16, 17, 18]
const top = (u: string) => Math.max(0, ...KHZ.filter((k) => heard(u, `k${k}`)))
function Pitch() {
  const ids = R.people.filter((u) => R.answers['highest-pitch'][u]).sort((a, b) => top(b) - top(a))
  const gear = (u: string) => question('gear').options.find((o: any) => o.id === R.answers.gear[u]?.choice)?.label ?? ''
  return (
    <div className="pitch">
      <span />{KHZ.map((k) => <span className="head" key={k}>{k}</span>)}<span className="head">Silent</span><span className="head left">Listening on</span>
      {ids.map((u) => [<Name key={u} id={u} size={46} />, ...KHZ.map((k) => <i key={u + k} className={heard(u, `k${k}`) ? 'yes' : ''} />), <i key={`${u}s`} className={heard(u, 'silent') ? 'trick' : ''} />, <small key={`${u}g`}>{gear(u)}</small>])}
    </div>
  )
}
function SoundColors() {
  return (
    <div className="soundcolors" style={{ gridTemplateColumns: `330px repeat(${R.people.length}, 1fr)` }}>
      <span />{R.people.map((u) => <Chip key={u} id={u} size={52} />)}
      {question('sound-color').targets.map((t: any) => [<Thing key={t.id} item={itemOf('sound-color', t.id)} />, ...R.people.map((u) => <i key={t.id + u} style={{ background: R.answers['sound-color'][u]?.[t.id] }} />)])}
    </div>
  )
}
export function sound(): Slide[] {
  const section = 'sound', fooled = R.people.filter((u) => heard(u, 'silent')), best = Math.max(...R.people.map(top)), q = question('up-down')
  return [
    sectionMap(section, 'Sound Check'),
    ...agreement(section),
    { id: 'chord-study', section, title: 'Our ears vs. the researchers’', sub: 'The nicest sounds first: the family’s average next to a 2018 listening study. The biggest difference is in orange.', body: () => <div className="two">{['chords', 'intervals'].map((c) => <Slope key={c} q={c} heads={['Family', 'Study']} />)}</div> },
    { id: 'up-down', section, title: 'Two notes: going up or down?', sub: 'Everyone heard the same pairs. The notes are built so that both answers are right.', body: () => (
      <ChoiceGrid rows={q.prompts.map((p: any) => ({ id: p.id, node: <Thing item={{ ...p }} /> }))} cols={[{ id: 'up', node: 'Up' }, { id: 'down', node: 'Down' }]} get={(u, r) => R.answers['up-down'][u]?.[r]} />
    ) },
    { id: 'sound-colors', section, title: 'What color is this sound?', sub: 'One column per person.', body: () => <SoundColors /> },
    { id: 'pitch', section, title: 'How high can you hear?', body: () => <Pitch />,
      sub: `In kilohertz. Highest: ${and(R.people.filter((u) => top(u) === best).map(name))}. ${fooled.length ? `${and(fooled.map(name))} heard the silent tone.` : 'Nobody heard the silent tone.'} Speakers and headphones cut off high notes differently.` },
    lone(section),
  ]
}
