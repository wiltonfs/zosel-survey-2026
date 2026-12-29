import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import '@fontsource/lobster/latin.css'
import '@fontsource/comic-neue/latin-700.css'
import '@fontsource/bebas-neue/latin.css'
import '@fontsource/space-mono/latin.css'
import '@fontsource/playfair-display/latin-700.css'
import '@fontsource/caveat/latin-700.css'
import '../styles.css'
import '../results/results.css'
import './site.css'
import { sections } from '../data'
import { setResults } from '../results/data'
import { unlock } from './unlock'

const Message = ({ title, text }: { title: string; text: string }) => (
  <main className="screen hello" style={{ background: sections[0].color }}><h1>{title}</h1><div className="panel"><p className="lead">{text}</p></div></main>
)
/** Both pages start by unlocking the results. */
export async function start(page: () => ReactNode) {
  const root = createRoot(document.getElementById('root')!)
  // Pasting the full link into a tab that shows the closed message only changes the part after "#".
  const again = () => location.reload()
  try {
    const r = await unlock()
    if (r) { setResults(r); root.render(page()) } else { root.render(<Message title="The survey is closed" text="To see the results, open the link from the family chat." />); addEventListener('hashchange', again) }
  } catch { root.render(<Message title="The results didn’t load" text="Check your connection and reload the page." />) }
}
