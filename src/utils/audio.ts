import { useEffect, useSyncExternalStore } from 'react'

/** One shared player, so only one clip can ever play at a time. */
const el = new Audio()
el.preload = 'auto'
type State = { url: string | null; status: 'idle' | 'loading' | 'playing' | 'error' }
let state: State = { url: null, status: 'idle' }
const subs = new Set<() => void>()
const set = (s: State) => { state = s; subs.forEach((f) => f()) }

el.addEventListener('playing', () => set({ ...state, status: 'playing' }))
el.addEventListener('ended', () => set({ url: null, status: 'idle' }))
el.addEventListener('error', () => state.url && set({ ...state, status: 'error' }))

export function toggle(url: string) {
  if (state.url === url && state.status !== 'error') return stop()
  el.pause()
  el.src = url
  set({ url, status: 'loading' })
  el.play().catch((e) => {
    if (e?.name !== 'AbortError' && state.url === url) set({ url, status: 'error' })
  })
}
export function stop() {
  el.pause()
  set({ url: null, status: 'idle' })
}
export function useAudio() {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
}
/** Silence whatever is playing when the question goes away. */
export const useStopOnLeave = () => useEffect(() => stop, [])
