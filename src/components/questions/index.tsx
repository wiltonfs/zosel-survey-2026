import type { ComponentType } from 'react'
import type { Question, Value } from '../../types'
import { people } from '../../data'
import { shuffle } from '../../utils/shuffle'
import { Rank } from './Rank'
import { GradientSlider, SpectrumSlider } from './Sliders'
import { ColorWheel } from './ColorWheel'
import { Map2D } from './Map2D'
import { AssignColor, Choice, RapidFire, RateGrid } from './Taps'

export type QProps<Q> = { q: Q; user: string; value: Value | undefined; onChange: (v: Value) => void; shown: string[] }

const VIEWS: Record<Question['type'], ComponentType<QProps<any>>> = {
  rank: Rank, slider: SpectrumSlider, gradient: GradientSlider, wheel: ColorWheel, map: Map2D,
  assign: AssignColor, rapid: RapidFire, rate: RateGrid, choice: Choice,
}

/** The order this person sees things in. Statements keep their published order. */
export function shownOrder(q: Question, user: string): string[] {
  const ids =
    q.type === 'rank' ? q.items.map((i) => i.id)
      : q.type === 'assign' ? q.targets.map((i) => i.id)
        : q.type === 'map' ? people.map((p) => p.id)
          : q.type === 'rate' ? q.rows.map((i) => i.id)
            : []
  return q.type === 'rate' && !q.rows[0].img ? ids : shuffle(ids, `${user}:${q.id}`)
}

export function QuestionView(props: QProps<Question>) {
  const V = VIEWS[props.q.type]
  return <V {...props} />
}
