import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import '@fontsource/lobster/latin.css'
import '@fontsource/comic-neue/latin-700.css'
import '@fontsource/bebas-neue/latin.css'
import '@fontsource/space-mono/latin.css'
import '@fontsource/playfair-display/latin-700.css'
import '@fontsource/caveat/latin-700.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
