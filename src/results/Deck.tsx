import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sections } from '../data'
import { stop } from '../utils/audio'
import { address, hashFor } from '../utils/address'
import { R } from './data'
import { opening } from './opening'
import { snacks } from './snacks'
import { color } from './color'
import { family } from './family'
import { sound } from './sound'
import { places } from './places'
import { faces } from './faces'
import { arts } from './arts'
import { odds } from './odds'
import { you } from './you'
import { crystal } from './crystal'
import { favorites } from './favorites'

/** A slide can hold several steps: each press of the right arrow reveals the next one. */
export type Slide = {
  id: string
  section?: string
  color?: string
  steps?: number
  title: string | ((step: number) => string)
  sub?: string | ((step: number) => string)
  bare?: boolean
  body: (step: number, go: (step: number) => void) => ReactNode
}
const [W, H] = [1600, 900]
/** Backgrounds that differ from the quiz, so that each section looks different from its neighbors. */
const COLORS: Record<string, string> = { '': '#C5E574', arts: '#B08CFF' }
const PARTS = [...sections, { id: 'people', name: 'Everyone’s favorites', icon: '🎁', color: '' }]
const at = <T,>(x: T | ((s: number) => T), s: number) => (typeof x === 'function' ? (x as (s: number) => T)(s) : x)

/** On the website, `home` is the address of the page with every question. */
export function Deck({ home }: { home?: string }) {
  const slides = useMemo(() => [opening, snacks, color, family, sound, places, faces, arts, odds, you, crystal, favorites].flatMap((f) => f()).filter((s) => !R.show.hide?.includes(s.id)), [])
  const read = () => {
    const [id, step] = address().at.split('/')
    const i = Math.max(0, slides.findIndex((s) => s.id === id))
    return [i, Math.min(Number(step) || 0, (slides[i].steps ?? 1) - 1)] as const
  }
  const [[i, step], set] = useState(read)
  const [menu, setMenu] = useState(false)
  const [scale, setScale] = useState(1)
  const go = (n: number, s = 0) => { stop(); history.replaceState(null, '', hashFor(`${slides[n].id}${s ? `/${s}` : ''}`)); set([n, s]); setMenu(false) }
  const next = () => (step + 1 < (slides[i].steps ?? 1) ? go(i, step + 1) : i + 1 < slides.length && go(i + 1))
  const back = () => (step ? go(i, step - 1) : i && go(i - 1, (slides[i - 1].steps ?? 1) - 1))

  useEffect(() => {
    const fit = () => setScale(Math.min(innerWidth / W, innerHeight / H))
    const hash = () => set(read())
    fit()
    addEventListener('resize', fit); addEventListener('hashchange', hash)
    return () => { removeEventListener('resize', fit); removeEventListener('hashchange', hash) }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const act = { ArrowRight: next, PageDown: next, ' ': next, ArrowLeft: back, PageUp: back,
        ArrowDown: () => i + 1 < slides.length && go(i + 1), ArrowUp: () => i && go(i - 1), Home: () => go(0), End: () => go(slides.length - 1),
        m: () => setMenu(!menu), Escape: () => setMenu(false), f: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()) }[e.key]
      if (!act || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault(); act()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  // Swiping sideways turns the page.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null },
    onTouchEnd: (e: React.TouchEvent) => {
      const from = touch.current, to = e.changedTouches[0]
      touch.current = null
      if (!from || menu) return
      const [dx, dy] = [to.clientX - from.x, to.clientY - from.y]
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) (dx < 0 ? next : back)()
    },
  }

  const s = slides[i], sec = PARTS.find((x) => x.id === s.section), sub = at(s.sub ?? '', step)
  const names: Record<string, string> = { '': 'Opening', ...Object.fromEntries(PARTS.map((x) => [x.id, x.name])) }
  return (
    <div className={`deck ${home ? 'online' : ''}`} {...swipe} data-slides={slides.map((x) => x.id).join()} style={{ background: s.color ?? COLORS[s.section ?? ''] ?? sec?.color }}>
      <div className="stage" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }} key={s.id} data-slide={s.id}>
        {s.bare ? s.body(step, (n) => go(i, n)) : (
          <>
            <header>
              <h1>{at(s.title, step)}</h1>
              {sub && <p>{sub}</p>}
            </header>
            <main className="sheet">{s.body(step, (n) => go(i, n))}</main>
          </>
        )}
        <nav className="controls">
          {home && <a href={home + hashFor('')} aria-label="Every question" title="Every question"><svg viewBox="0 0 24 24" aria-hidden><path d="M4 11l8-7 8 7M6 10v10h12V10" /></svg></a>}
          <button aria-label="Back" onClick={back} disabled={!i && !step}>←</button>
          <button className="where" onClick={() => setMenu(true)}>{sec ? `${sec.icon} ` : ''}{i + 1} / {slides.length}</button>
          <button aria-label="Next" onClick={next} disabled={i === slides.length - 1 && step + 1 >= (s.steps ?? 1)}>→</button>
        </nav>
      </div>
      {home && <p className="turn">Turn your phone sideways for bigger slides. Swipe to move between them.</p>}
      {menu && (
        <div className="contents" onClick={() => setMenu(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <p className="keys">Arrow keys or space: next and back. Up and down: whole slides. F: full screen. M: this list.</p>
            {Object.keys(names).filter((k) => slides.some((x) => (x.section ?? '') === k)).map((k) => (
              <section key={k}>
                <h2>{names[k]}</h2>
                {slides.map((x, n) => (x.section ?? '') === k && <button key={x.id} className={n === i ? 'on' : ''} onClick={() => go(n)}><i>{n + 1}</i>{at(x.title, 0)}</button>)}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
