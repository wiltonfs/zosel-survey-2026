import type { Results } from '../results/data'
import { address, hashFor } from '../utils/address'

const SAVED = 'zosel26:key'
const recall = () => { try { return localStorage.getItem(SAVED) ?? undefined } catch { return undefined } }
const remember = (k: string) => { try { localStorage.setItem(SAVED, k) } catch { /* private window: the link still works */ } }

async function open(file: ArrayBuffer, key: string): Promise<Results> {
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: file.slice(0, 12) }, k, file.slice(12)))
  const r = JSON.parse(text) as Results
  // Each photo is on the page hundreds of times, so give it a short address of its own.
  for (const [id, url] of Object.entries(r.photos ?? {})) r.photos![id] = URL.createObjectURL(new Blob([Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }))
  return r
}

/** Opens the results with the key in the address, or the one this device used last. Gives nothing if neither fits. */
export async function unlock(): Promise<Results | undefined> {
  const { key, at } = address(), keys = [...new Set([key, recall()])].filter((k): k is string => !!k)
  if (!keys.length) return
  const res = await fetch('results.bin')
  if (!res.ok) throw new Error(`Server said ${res.status}`)
  const file = await res.arrayBuffer()
  for (const k of keys) {
    const r = await open(file, k).catch(() => undefined)
    if (!r) continue
    remember(k)
    history.replaceState(null, '', location.pathname + hashFor(at, k))
    return r
  }
}
