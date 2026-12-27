import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { imagesOf, people, questions, sectionOf, sections, welcome } from './data'
import { load, save, type Progress } from './utils/storage'
import { isDone, sendable } from './utils/complete'
import { download, submit } from './utils/submit'
import { stop } from './utils/audio'
import { QuestionView, shownOrder } from './components/questions'
import { Avatar } from './components/Avatar'
import type { Value } from './types'

const LAST = questions.length - 1

export function App() {
  const id = new URLSearchParams(location.search).get('user')?.toLowerCase()
  const person = people.find((p) => p.id === id)
  return person ? <Quiz user={person.id} key={person.id} /> : <WhoAreYou />
}

function WhoAreYou() {
  return (
    <main className="screen hello" style={{ background: sections[0].color }}>
      <h1>Who’s this?</h1>
      <div className="panel">
        <div className="grid options-people">
          {people.map((p) => <a className="option person" key={p.id} href={`?user=${p.id}`}><Avatar p={p} /><span><b>{p.name}</b></span></a>)}
        </div>
      </div>
    </main>
  )
}

type View = 'welcome' | 'question' | 'break' | 'review' | 'done'

function Quiz({ user }: { user: string }) {
  const me = people.find((p) => p.id === user)!
  const [p, setP] = useState<Progress>(() => load(user))
  const [view, setView] = useState<View>('welcome')
  const [menu, setMenu] = useState(false)
  const latest = useRef(p)
  latest.current = p
  useEffect(() => save(user, p), [user, p])

  const index = Math.min(p.index, LAST)
  const q = questions[index]
  const section = sectionOf(q)
  const inSection = section.questions.indexOf(q)
  const answer = p.answers[q.id]
  const shown = useMemo(() => shownOrder(q, user), [q, user])

  const patch = useCallback((qid: string, f: (a: Progress['answers'][string]) => Progress['answers'][string]) => {
    setP((s) => ({ ...s, answers: { ...s.answers, [qid]: f(s.answers[qid] ?? { ms: 0, at: 0 }) } }))
  }, [])

  // Time spent with this question actually on screen.
  useEffect(() => {
    if (view !== 'question' || menu) return
    let t0 = performance.now()
    const bank = () => {
      const d = Math.min(performance.now() - t0, 300000)
      t0 = performance.now()
      if (d >= 1) patch(q.id, (a) => ({ ...a, ms: Math.round(a.ms + d) }))
    }
    const vis = () => { if (document.hidden) bank(); else t0 = performance.now() }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); if (!document.hidden) bank() }
  }, [q, view, menu, patch])

  // Fetch the next few questions' pictures ahead of time.
  useEffect(() => {
    for (const n of questions.slice(index, index + 4)) for (const src of imagesOf(n)) new Image().src = src
  }, [index])

  const checkpoint = useCallback(() => {
    submit(user, sendable(questions, latest.current.answers), 'partial')
      .then(() => setP((s) => ({ ...s, unsent: false })))
      .catch(() => setP((s) => ({ ...s, unsent: true })))
  }, [user])
  useEffect(() => {
    if (view === 'break' || view === 'review') checkpoint()
  }, [view, checkpoint])

  const go = (i: number) => {
    stop()
    setMenu(false)
    setP((s) => ({ ...s, index: i, started: true }))
    setView('question')
  }
  const change = (v: Value) => patch(q.id, (a) => ({ ...a, v, at: Date.now(), skipped: false, shown }))
  const forward = () => {
    stop()
    if (inSection === section.questions.length - 1) setView('break')
    else go(index + 1)
  }
  const done = isDone(q, answer)
  const skip = () => {
    if (!done) patch(q.id, (a) => ({ ...a, skipped: true, at: Date.now() }))
    forward()
  }
  const answered = questions.filter((x) => isDone(x, p.answers[x.id])).length

  const start = <button className="primary" onClick={() => go(index)}>{p.started ? 'Carry on' : 'Let’s go'}</button>

  if (view === 'welcome') return (
    <main className="screen hello" style={{ background: sections[0].color }}>
      <h1>{p.started ? `Welcome back, ${me.name}!` : `Hi ${me.name}!`}</h1>
      <div className="panel">
        {p.started
          ? <p className="lead">You’ve answered {answered} of {questions.length}. You’re up to {section.name}.</p>
          : welcome.intro.map((t) => <p className="lead" key={t}>{t}</p>)}
        {!p.started && <p className="signoff">{welcome.signoff}</p>}
        {p.started && start}
        <h2>Before you start</h2>
        <ul>{welcome.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        <h2>Where your answers go</h2>
        <p>{welcome.data}</p>
        {!p.started && start}
        <p className="fine"><a href="?">Not {me.name}?</a></p>
      </div>
    </main>
  )

  if (view === 'break') {
    const n = sections.indexOf(section)
    const next = sections[n + 1]
    return (
      <main className="screen break" style={{ background: next?.color ?? section.color }}>
        <Confetti />
        <h1>{section.name}: done</h1>
        <div className="panel">
          {next ? (
            <>
              <p className="next-up">Next up</p>
              <h2 className="next-name"><span aria-hidden>{next.icon}</span> {next.name}</h2>
              <p className="lead">{next.intro}</p>
              <button className="primary" onClick={() => go(index + 1)}>Keep going</button>
              <p className="fine">{answered} of {questions.length} answered. This is a good place for a break; your progress is saved.</p>
            </>
          ) : <button className="primary" onClick={() => setView('review')}>Finish up</button>}
        </div>
      </main>
    )
  }

  if (view === 'review' || view === 'done') return (
    <Finish
      user={user} name={me.name} p={p} done={view === 'done'}
      go={go} onSent={() => { setP((s) => ({ ...s, submittedAt: Date.now() })); setView('done') }}
    />
  )

  return (
    <main className="screen quiz" style={{ background: section.color }}>
      <header>
        <div className="bar">
          <button className="menu-btn" onClick={() => setMenu(true)} aria-label="Jump to a question">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M4 7h16M4 12h16M4 17h10" /></svg>
          </button>
          <span className="where">{section.name}</span>
          <span className="count">{inSection + 1}/{section.questions.length}</span>
        </div>
        <div className="progress" aria-hidden><i style={{ width: `${((inSection + (done ? 1 : 0)) / section.questions.length) * 100}%` }} /></div>
      </header>
      <div className="body" key={q.id}>
        <div className="ask">
          <h1>{q.title}</h1>
          {q.hint && <p className="hint">{q.hint}</p>}
          {q.about === 'family' && <details className="about"><summary>shared as averages</summary>{welcome.badge}</details>}
        </div>
        <div className="panel">
          <QuestionView q={q} user={user} value={answer?.v} onChange={change} shown={shown} />
        </div>
      </div>
      <footer>
        <button className="ghost" disabled={index === 0} onClick={() => go(index - 1)}>Back</button>
        {done
          ? <button className="primary" onClick={forward}>Next</button>
          : <button className="ghost skip" onClick={skip}>Skip</button>}
      </footer>
      {menu && <Menu p={p} index={index} go={go} close={() => setMenu(false)} finish={() => { setMenu(false); setView('review') }} />}
    </main>
  )
}

function Menu({ p, index, go, close, finish }: { p: Progress; index: number; go: (i: number) => void; close: () => void; finish: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    document.querySelector('.menu .cur')?.scrollIntoView({ block: 'center' })
    return () => removeEventListener('keydown', k)
  }, [])
  return (
    <div className="menu" role="dialog" aria-modal="true" aria-label="Jump to a question">
      <div className="menu-head"><h2>Jump to a question</h2><button className="ghost" onClick={close}>Close</button></div>
      <p className="hint">Questions you haven’t opened yet are marked with a question mark.</p>
      {sections.map((s) => (
        <section key={s.id}>
          <h3><i style={{ background: s.color }} aria-hidden>{s.icon}</i>{s.name}</h3>
          <div className="dots">
            {s.questions.map((x) => {
              const i = questions.indexOf(x)
              const a = p.answers[x.id]
              const st = isDone(x, a) ? 'done' : a?.skipped ? 'skipped' : ''
              return (
                <button key={x.id} className={`${st} ${i === index ? 'cur' : ''}`} style={st === 'done' ? { background: s.color } : undefined}
                  title={st ? x.title : undefined} aria-label={st ? `${x.title} (${st})` : `Unopened question ${i + 1}`} onClick={() => go(i)}>
                  {st === 'done' ? '✓' : st === 'skipped' ? '–' : '?'}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <button className="primary" onClick={finish}>Finish and submit</button>
    </div>
  )
}

function Finish({ user, name, p, done, go, onSent }: { user: string; name: string; p: Progress; done: boolean; go: (i: number) => void; onSent: () => void }) {
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')
  const left = questions.filter((q) => !isDone(q, p.answers[q.id]))
  const send = () => {
    setState('sending')
    submit(user, sendable(questions, p.answers), 'complete').then(() => { setState('idle'); onSent() }, () => setState('failed'))
  }
  if (done) return (
    <main className="screen break" style={{ background: sections[0].color }}>
      <Confetti />
      <h1>That’s everything. Thank you, {name}!</h1>
      <div className="panel">
        <p className="lead">Your answers are in. We’ll share the charts once everyone has finished.</p>
        <p className="signoff">{welcome.signoff}</p>
        <button className="ghost" onClick={() => go(0)}>Look back or change something</button>
      </div>
    </main>
  )
  return (
    <main className="screen" style={{ background: sections[0].color }}>
      <h1>{left.length ? 'Nearly there' : 'You answered every single one'}</h1>
      <div className="panel">
        {left.length > 0 && (
          <>
            <p className="lead">{left.length} {left.length === 1 ? 'question is' : 'questions are'} still open. Fill them in, or send it as it is.</p>
            <div className="left-list">
              {left.map((q) => (
                <button key={q.id} onClick={() => go(questions.indexOf(q))}>
                  <span>{p.answers[q.id]?.skipped ? q.title : 'Unopened question'}</span><small>{sectionOf(q).name}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {state === 'failed' && <p className="error" role="alert">That didn’t send. Your answers are still saved on this phone. Check your connection and try again, or download them and send us the file.</p>}
        <button className="primary" disabled={state === 'sending'} onClick={send}>{state === 'sending' ? 'Sending…' : state === 'failed' ? 'Try again' : p.submittedAt ? 'Send the update' : 'Submit my answers'}</button>
        {state === 'failed' && <button className="ghost" onClick={() => download(user, sendable(questions, p.answers))}>Download my answers</button>}
        <button className="ghost" onClick={() => go(LAST)}>Back to the questions</button>
      </div>
    </main>
  )
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 44 }, (_, i) => ({
    left: `${Math.random() * 100}%`, background: sections[i % sections.length].color,
    animationDelay: `${Math.random() * 0.5}s`, animationDuration: `${1.8 + Math.random() * 1.6}s`,
    rotate: `${Math.random() * 360}deg`,
  })), [])
  return <div className="confetti" aria-hidden>{bits.map((s, i) => <i key={i} style={s} />)}</div>
}
