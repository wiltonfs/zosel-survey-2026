import { useEffect, useMemo, useState } from 'react'
import { questions, sections } from '../data'
import { address, hashFor } from '../utils/address'
import { stop } from '../utils/audio'
import { name, person, R } from '../results/data'
import { Follow } from '../results/parts'
import { Face } from './Face'
import { People } from './People'
import { QuestionCard } from './QuestionCard'

export const goTo = (at: string) => { location.hash = hashFor(at) }

export function Site() {
  const [at, setAt] = useState(() => address().at)
  const [on, set] = useState<string>()
  const follow = useMemo(() => ({ on, set }), [on])
  useEffect(() => {
    const hash = () => setAt(address().at)
    addEventListener('hashchange', hash)
    return () => removeEventListener('hashchange', hash)
  }, [])
  const people = at.split('/')[0] === 'people'
  useEffect(() => {
    stop()
    const el = !people && at ? document.getElementById(at) : null
    if (el) el.scrollIntoView(); else scrollTo(0, 0)
  }, [at, people])
  return (
    <div className="site">
      <header className="s-top">
        <h1>The Great Zosel Survey</h1>
        <nav className="s-tabs">
          <a className={people ? '' : 'on'} href={hashFor('')}>Questions</a>
          <a className={people ? 'on' : ''} href={hashFor('people')}>People</a>
          <a href={`slideshow.html${hashFor('')}`}>Slideshow</a>
        </nav>
      </header>
      {people ? <People who={at.split('/')[1]} /> : <Follow.Provider value={follow}><Questions on={on} set={set} /></Follow.Provider>}
      <footer className="s-foot">
        <p>Strangers’ faces: Face Research Lab London Set, DeBruine &amp; Jones (2017), <a href="https://doi.org/10.6084/m9.figshare.5047666">CC BY 4.0</a>, cropped and resized. <a href="media/credits.json">Credits for the other pictures</a>. Song previews stream from Apple.</p>
      </footer>
    </div>
  )
}

function Questions({ on, set }: { on?: string; set: (id?: string) => void }) {
  return (
    <>
      <section className="s-intro">
        <p>Every question from the survey, with everyone’s answers. Tap a person to follow them down the page.</p>
        <div className="s-everyone">{R.people.map((u) => <Face key={u} id={u} />)}</div>
        <p>Questions about family members only show averages and votes, plus where people put themselves.</p>
        <p className="s-explain">On rankings, <Meter value={0.5} /> shows how much people agreed. The line marks what random answers would give.</p>
      </section>
      <nav className="s-sections" aria-label="Sections">{sections.map((s) => <a key={s.id} href={hashFor(s.id)}><span aria-hidden>{s.icon}</span> {s.name}</a>)}</nav>
      {sections.map((s) => (
        <section key={s.id} className="s-section" id={s.id} style={{ background: s.color }}>
          <header>
            <h2><span aria-hidden>{s.icon}</span> {s.name}</h2>
            {R.sections[s.id] && <a href={`slideshow.html${hashFor(`${s.id}-map`)}`}>See this section’s map</a>}
          </header>
          {s.questions.map((q) => <QuestionCard key={q.id} q={q} n={questions.indexOf(q) + 1} />)}
        </section>
      ))}
      {on && <button className="s-following" onClick={() => set(undefined)} style={{ background: person(on).color }}>Following {name(on)} <span aria-hidden>✕</span><span className="sr">Stop following</span></button>}
    </>
  )
}

export function Meter({ value }: { value: number }) {
  return <span className="s-meter" aria-hidden><i style={{ width: `${value * 100}%` }} /><u style={{ left: `${100 / R.people.length}%` }} /></span>
}
