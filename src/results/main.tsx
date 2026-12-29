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
import './results.css'
import { setResults } from './data'
import { Deck } from './Deck'

const root = createRoot(document.getElementById('root')!)
fetch('results.json').then((r) => { if (!r.ok) throw new Error(); return r.json() })
  .then((r) => { setResults(r); root.render(<Deck />) })
  .catch(() => root.render(<p style={{ padding: 40 }}>No results yet. Run “npm run show”.</p>))
