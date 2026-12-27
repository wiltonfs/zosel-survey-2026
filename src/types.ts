export type Person = { id: string; name: string; color: string }

export type Item = {
  id: string
  label: string
  sub?: string
  img?: string
  color?: string
  colors?: string[]
  audio?: string
  font?: string
  person?: Person
}

export type HSL = [number, number, number]
type Base = { id: string; title: string; hint?: string; about?: 'family'; section: string }

export type RankQ = Base & {
  type: 'rank'
  kind: 'text' | 'image' | 'swatch' | 'palette' | 'audio' | 'people' | 'font' | 'book'
  items: Item[]
  ends: [string, string]
  /** Hide names and call the clips "Sound A, B, C" in the order shown. */
  blind?: boolean
  shape?: 'tall' | 'wide' | 'square' | 'face' | 'round'
  /** Show the names of swatches. */
  names?: boolean
}
export type SliderQ = Base & {
  type: 'slider'
  rows: { id: string; label?: string; left: string; right: string; min: number; max: number; step: number; unit?: string }[]
}
export type GradientQ = Base & {
  type: 'gradient'
  mode: 'boundary' | 'toast' | 'banana'
  stops: HSL[]
  left: string
  right: string
}
export type WheelQ = Base & { type: 'wheel' }
export type MapQ = Base & { type: 'map'; x: [string, string]; y: [string, string] }
export type AssignQ = Base & { type: 'assign'; targets: Item[]; palette: string[]; blind?: boolean }
export type RapidQ = Base & {
  type: 'rapid'
  prompts: { id: string; label: string; audio?: string; options: Item[] }[]
}
export type RateQ = Base & { type: 'rate'; rows: Item[]; low: string; high: string }
export type ChoiceQ = Base & { type: 'choice'; options: Item[]; audio?: string; notSelf?: boolean }

export type Question = RankQ | SliderQ | GradientQ | WheelQ | MapQ | AssignQ | RapidQ | RateQ | ChoiceQ

export type Section = {
  id: string
  name: string
  icon: string
  color: string
  intro: string
  questions: Question[]
}

export type Value = string | string[] | Record<string, string | number | number[]>
export type Answer = {
  v?: Value
  skipped?: boolean
  /** Active milliseconds spent on the question, across visits. */
  ms: number
  /** When it was last changed. The server keeps the newest version of each answer. */
  at: number
  /** Item ids in the order this person saw them. */
  shown?: string[]
}
export type Answers = Record<string, Answer>
