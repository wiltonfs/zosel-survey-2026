import { questions } from '../data'
import type { Slide } from './Deck'
import { first, itemOf, name, person, R } from './data'
import { Thing } from './parts'

const BIG = [['chocolate', 'Chocolate'], ['fruity', 'Candy'], ['movie-snacks', 'Movie snack'], ['books-a', 'Book'], ['paintings-b', 'Painting'], ['artists-b', 'Concert'], ['skills', 'Free lessons'], ['cars-dream', 'Dream car']]
/** Rankings where first place means "I like this". Leaves out strangers' faces, unnamed sounds and "most annoying". */
const LIKED = ['Favorite', 'Best', 'First pick', 'Most likely', 'Calmest']
export const liked = () => questions.filter((q: any) => q.type === 'rank' && q.about !== 'family' && !q.faces && !q.sounds && LIKED.includes(q.ends[0])).map((q) => q.id)
export const isColor = (q: string) => questions.some((x: any) => x.id === q && (x.swatches || x.palettes) && x.section === 'color')

/** Colors speak for themselves: chips only, never a name. */
function Colors({ u, qs, size }: { u: string; qs: string[]; size: number }) {
  const sig = R.answers.signature?.[u]?.value as string | undefined
  return (
    <div className="chips">
      <b>Colors</b>
      {qs.map((q) => { const i = first(q, u); return i && <Thing key={q} item={itemOf(q, i)} size={size} /> })}
      {sig && <Thing item={{ id: 'signature', label: '', color: sig }} size={size} />}
    </div>
  )
}
function Favorite({ u, all }: { u: string; all: boolean }) {
  const picks = (qs: string[]) => qs.flatMap((q) => { const i = first(q, u); return i ? [{ q, item: { ...itemOf(q, i), audio: undefined } }] : [] })
  if (all) return (
    <div className="everything">
      <div>{picks(liked().filter((q) => !isColor(q))).map(({ q, item }) => <Thing key={q} item={item} size={58} />)}</div>
      <Colors u={u} qs={liked().filter(isColor)} size={54} />
    </div>
  )
  const heads = Object.fromEntries(BIG)
  return (
    <div className="likes">
      <div>{picks(BIG.map(([q]) => q)).map(({ q, item }) => <article key={q}><small>{heads[q]}</small><Thing item={item} size={136} /></article>)}</div>
      <Colors u={u} qs={['pastels', 'neons', 'earth', 'darks', 'combos']} size={82} />
    </div>
  )
}

/** One slide per person: a few gift ideas, then nearly everything they put first. */
export const favorites = (): Slide[] => R.people.map((u) => ({
  id: `likes-${u}`, section: 'people', color: `color-mix(in oklab, ${person(u).color} 38%, white)`, steps: 2,
  title: (s) => (s ? `More of ${name(u)}’s first picks` : `${name(u)}’s favorite things`),
  sub: (s) => (s ? 'From nearly every ranking of favorites, in the order of the sections.' : 'First picks from across the survey.'), body: (s) => <Favorite u={u} all={s > 0} />,
}))
