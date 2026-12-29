import type { Slide } from './Deck'
import { question, R } from './data'
import { Chip, Favorites, PlaneMap } from './parts'
import { agreement, lone, ranking, sectionMap } from './shared'

const Karaoke = () => (
  <div className="predict karaoke">{question('karaoke').options.map((o: any) => <div key={o.id}><b>{o.label}</b><div className="guesses">{R.people.filter((u) => R.answers.karaoke[u]?.choice === o.id).map((u) => <Chip key={u} id={u} size={74} label />)}</div></div>)}</div>
)
export function arts(): Slide[] {
  const section = 'arts', used = [R.sections.arts.agreement[0][0], R.sections.arts.agreement[R.sections.arts.agreement.length - 1][0]]
  const hated = Object.keys(R.stats.genres.last!).find((i) => R.stats.genres.last![i] === R.people.length)
  return [
    sectionMap(section, 'Arts & Entertainment'),
    { id: 'arts-why', section, title: 'What pulls us apart', sub: 'The same map, with the answers that pull people hardest toward each side.', body: () => <PlaneMap map={R.sections.arts} edges /> },
    { id: 'arts-picks', section, title: 'The family’s picks', sub: 'The best average in each question, and who put it first.', body: () => <Favorites qs={['movies-a', 'movies-b', 'paintings-a', 'paintings-b', 'bands-a', 'artists-b', 'books-a', 'books-b']} /> },
    ...agreement(section),
    ...['songs-a', 'songs-b', 'songs-c'].filter((q) => !used.includes(q)).map((q) => ranking(section, q, undefined, 'Press play to hear a clip.')),
    ...(used.includes('genres') ? [] : [ranking(section, 'genres', undefined, hated && `Everyone put ${hated} last.`)]),
    { id: 'karaoke', section, title: question('karaoke').title, body: () => <Karaoke /> },
    lone(section),
  ]
}
