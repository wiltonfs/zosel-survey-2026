import type { Answers } from '../types'

/** The only file that knows where answers go: the Google Sheet on GitHub Pages (set by deploy.yml), else server.mjs. */
const ENDPOINT = import.meta.env.VITE_ANSWERS_URL || 'api/submit'

export async function submit(user: string, answers: Answers, status: 'partial' | 'complete') {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ user, status, answers, device: navigator.userAgent, sentAt: Date.now() }),
    signal: AbortSignal.timeout(20000),
  })
  const out = await res.json()
  if (!res.ok || !out.ok) throw new Error(out.error ?? `Server said ${res.status}`)
}

export function download(user: string, answers: Answers) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ user, answers }, null, 1)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `zosel-survey-${user}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
