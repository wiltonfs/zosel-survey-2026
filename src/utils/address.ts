/** The part of the address after "#" holds the site's key and the place on the page: "#k=KEY&at=map/1". Browsers never send it to a server.
 *  The slideshow on this computer has no key and uses plain "#map/1". */
export function address() {
  const h = location.hash.slice(1)
  if (!h.startsWith('k=')) return { key: undefined, at: h }
  const p = new URLSearchParams(h)
  return { key: p.get('k') || undefined, at: p.get('at') ?? '' }
}
/** Every link keeps the key, so any copied address opens the results. */
export const hashFor = (at: string, key = address().key) => (key ? `#k=${key}${at ? `&at=${at}` : ''}` : `#${at}`)
