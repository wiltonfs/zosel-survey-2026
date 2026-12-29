import type { Slide } from './Deck'
import { Favorites } from './parts'
import { agreement, lone, sectionMap } from './shared'

export function places(): Slide[] {
  const section = 'places'
  return [
    sectionMap(section, 'Places & Adventures'),
    { id: 'family-trip', section, title: 'If the family had to agree', sub: 'The best average in each question, and who put it first.', body: () => <Favorites qs={['cities-a', 'countries-a', 'countries-live', 'landscapes', 'houses', 'languages', 'eras', 'sports-play']} /> },
    ...agreement(section),
    lone(section),
  ]
}
