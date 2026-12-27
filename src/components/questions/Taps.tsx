import { useEffect, useState } from 'react'
import type { AssignQ, ChoiceQ, Item, RapidQ, RateQ } from '../../types'
import type { QProps } from '.'
import { Avatar } from '../Avatar'
import { PlayButton } from '../PlayButton'
import { toggle, useAudio } from '../../utils/audio'

type Map = Record<string, string>

/** Every clip played while this question has been open. */
function useHeard() {
  const { url } = useAudio()
  const [heard, setHeard] = useState(new Set<string>())
  if (url && !heard.has(url)) setHeard(new Set(heard).add(url))
  return heard
}

/** Give each person or sound a color, one after another. */
export function AssignColor({ q, value, onChange, shown, user }: QProps<AssignQ>) {
  const v = (value ?? {}) as Map
  const [picked, setPicked] = useState<string | null>(null)
  const cur = picked ?? shown.find((id) => !v[id]) ?? null
  const t = (id: string) => q.targets.find((x) => x.id === id)!
  const name = (id: string) => (id === user ? 'you' : q.blind ? `sound ${shown.indexOf(id) + 1}` : t(id).label)
  // A sound has to be played before it can get a color.
  const heard = useHeard()
  const waiting = !!cur && !!t(cur).audio && !v[cur] && !heard.has(t(cur).audio!)
  return (
    <div className="assign">
      <p className="coach" aria-live="polite">{cur ? <span>{waiting ? 'Play' : 'Pick a color for'} <b>{name(cur)}</b>{waiting && ', then pick its color'}.</span> : 'All done. Tap one to change its color.'}</p>
      <div className="targets">
        {shown.map((id) => (
          <button key={id} type="button" className={`target ${v[id] ? "has" : ""} ${id === cur ? 'cur' : ''}`} style={{ borderColor: v[id] ?? undefined, background: v[id] ?? undefined }}
            aria-label={`${name(id)}${v[id] ? `, ${v[id]}` : ''}`}
            onClick={() => { setPicked(id); if (t(id).audio) toggle(t(id).audio!) }}>
            {t(id).person ? <Avatar p={t(id).person!} size={40} plain /> : <span className="target-n">♪{shown.indexOf(id) + 1}</span>}
            {t(id).person && <small>{t(id).label}</small>}
          </button>
        ))}
      </div>
      {cur && t(cur).audio && <div className="center"><PlayButton big url={t(cur).audio} name={name(cur)} /></div>}
      <div className="swatches">
        {q.palette.map((c) => (
          <button key={c} type="button" disabled={!cur || waiting} style={{ background: c }} aria-label={c} className={cur && v[cur] === c ? 'on' : ''}
            onClick={() => { onChange({ ...v, [cur!]: c }); setPicked(null) }} />
        ))}
      </div>
    </div>
  )
}

function Option({ o, on, onClick, disabled }: { o: Item; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={`option ${on ? 'on' : ''} ${o.person ? 'person' : ''} ${o.img ? 'pic' : ''}`} aria-pressed={on} disabled={disabled} onClick={onClick}>
      {o.person && <Avatar p={o.person} />}{o.img ? <img src={o.img} alt={o.id} draggable={false} /> : <span><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</span>}
    </button>
  )
}

const Picked = ({ o }: { o?: Item }) => (o?.img ? <img src={o.img} alt={o.id} width={30} height={30} /> : <b>{o?.label}</b>)

/** One quick prompt at a time; tapping moves straight on. */
export function RapidFire({ q, value, onChange }: QProps<RapidQ>) {
  const v = (value ?? {}) as Map
  const first = q.prompts.findIndex((p) => !v[p.id])
  const [i, setI] = useState(first)
  const [flash, setFlash] = useState<string | null>(null)
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => { setFlash(null); setI(q.prompts.findIndex((p) => !v[p.id])) }, 220)
    return () => clearTimeout(t)
  }, [flash])
  const heard = useHeard()
  const p = q.prompts[i]
  if (!p) return (
    <div className="recap">
      <p className="coach">Done. Tap any line to change it.</p>
      {q.prompts.map((x, k) => (
        <button type="button" key={x.id} onClick={() => setI(k)}>
          <span>{x.label || x.options.map((o) => o.label).join(' or ')}</span><Picked o={x.options.find((o) => o.id === v[x.id])} />
        </button>
      ))}
    </div>
  )
  const isPeople = !!p.options[0].person
  return (
    <div className="rapid" key={p.id}>
      <p className="rapid-n">{i + 1} of {q.prompts.length}</p>
      {p.audio ? <div className="center"><PlayButton big url={p.audio} name={`sound ${i + 1}`} /></div>
        : p.label && <p className="rapid-prompt">{p.label}</p>}
      <div className={isPeople ? 'grid options-people' : `options pair n${p.options.length}`}>
        {p.options.map((o) => (
          <Option key={o.id} o={o} on={v[p.id] === o.id} disabled={!!p.audio && !v[p.id] && !heard.has(p.audio)} onClick={() => { onChange({ ...v, [p.id]: o.id }); setFlash(p.id) }} />
        ))}
      </div>
    </div>
  )
}

export function Choice({ q, value, onChange, user }: QProps<ChoiceQ>) {
  return (
    <div>
      {q.audio && <div className="center"><PlayButton big url={q.audio} name="test sound" /></div>}
      <div className={q.options[0].person ? 'grid options-people' : 'options'}>
        {q.options.filter((o) => !q.notSelf || o.id !== user).map((o) => <Option key={o.id} o={o} on={value === o.id} onClick={() => onChange(o.id)} />)}
      </div>
    </div>
  )
}

/** Rate each row from 1 to 7. */
export function RateGrid({ q, value, onChange, shown }: QProps<RateQ>) {
  const v = (value ?? {}) as Record<string, number>
  return (
    <div className="rate">
      <div className="rate-key poles strong"><span>1 = {q.low}</span><span>7 = {q.high}</span></div>
      {shown.map((id) => q.rows.find((r) => r.id === id)!).map((r) => (
        <div className={`rate-row ${r.img ? 'with-img' : ''}`} key={r.id}>
          {r.img ? <img src={r.img} alt="" draggable={false} /> : <p>{r.label}</p>}
          <div className="rate-buttons" role="radiogroup" aria-label={r.img ? 'Face' : r.label}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={v[r.id] === n} className={v[r.id] === n ? 'on' : ''} onClick={() => onChange({ ...v, [r.id]: n })}>{n}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
