import type { Answer, Answers, Question, Value } from '../types'

/** Has every part of this question been answered? */
export function isComplete(q: Question, v: Value | undefined): boolean {
  if (v == null) return false
  const keys = typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).length : 0
  switch (q.type) {
    case 'rank': return Array.isArray(v) && v.length === q.items.length
    case 'slider': return keys === q.rows.length
    case 'gradient': return keys > 0
    case 'wheel': return keys > 0
    case 'map': return keys === 9
    case 'assign': return keys === q.targets.length
    case 'rapid': return keys === q.prompts.length
    case 'rate': return keys === q.rows.length
    case 'choice': return typeof v === 'string' && v !== ''
  }
}
export const isDone = (q: Question, a?: Answer) => !!a && !a.skipped && isComplete(q, a.v)

/** What gets sent: finished answers and explicit skips, never half-done ones. */
export function sendable(questions: Question[], answers: Answers): Answers {
  const out: Answers = {}
  for (const q of questions) {
    const a = answers[q.id]
    if (!a) continue
    if (isDone(q, a)) out[q.id] = a
    else if (a.skipped) out[q.id] = { skipped: true, ms: a.ms, at: a.at }
  }
  return out
}
