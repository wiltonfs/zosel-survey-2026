import type { Answers } from '../types'

export type Progress = {
  answers: Answers
  index: number
  started: boolean
  submittedAt?: number
  /** Sections whose end-of-section save still has to reach the server. */
  unsent?: boolean
}
/** Raise the number to restart the quiz on every phone. Answers already in the Google Sheet stay there. */
const ROUND = 2
const key = (user: string) => `zosel26:${ROUND}:${user}`
export const fresh = (): Progress => ({ answers: {}, index: 0, started: false })

export function load(user: string): Progress {
  try {
    const s = localStorage.getItem(key(user))
    return s ? { ...fresh(), ...JSON.parse(s) } : fresh()
  } catch {
    return fresh()
  }
}
export function save(user: string, p: Progress) {
  try {
    localStorage.setItem(key(user), JSON.stringify(p))
  } catch {
    /* Private mode or full storage: the end-of-section saves still protect the answers. */
  }
}
