import { useRef } from 'react'
import type { MapQ } from '../../types'
import type { QProps } from '.'
import { people } from '../../data'
import { Avatar } from '../Avatar'

export function Map2D({ q, value, onChange, shown, user }: QProps<MapQ>) {
  const v = (value ?? {}) as Record<string, number[]>
  const next = shown.find((id) => !v[id])
  const box = useRef<HTMLDivElement>(null)
  const held = useRef<string | null>(null)
  const who = (id: string) => people.find((p) => p.id === id)!
  const place = (id: string, e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    const f = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100)
    // Up is positive on the vertical axis.
    onChange({ ...v, [id]: [f((e.clientX - r.left) / r.width), 100 - f((e.clientY - r.top) / r.height)] })
  }
  return (
    <div className="map-q">
      <p className="coach" aria-live="polite">
        {next ? <><Avatar p={who(next)} size={34} /> <span>Tap where <b>{next === user ? 'you' : who(next).name}</b> {next === user ? 'go' : 'goes'}.</span></>
          : 'Everyone’s placed. Drag anyone to adjust.'}
      </p>
      <div className="map-axis top">{q.y[1]}</div>
      <div className="map-mid">
        <div className="map-axis side">{q.x[0]}</div>
        <div
          className="map"
          ref={box}
          onPointerDown={(e) => {
            const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id ?? next
            if (!id) return
            e.currentTarget.setPointerCapture(e.pointerId)
            held.current = id
            if (!v[id]) place(id, e)
          }}
          onPointerMove={(e) => held.current && e.buttons && place(held.current, e)}
          onPointerUp={() => { held.current = null }}
          onPointerCancel={() => { held.current = null }}
        >
          {shown.filter((id) => v[id]).map((id) => (
            <div key={id} data-id={id} className="pin" style={{ left: `${v[id][0]}%`, top: `${100 - v[id][1]}%` }}>
              <Avatar p={who(id)} /><small>{who(id).name}</small>
            </div>
          ))}
        </div>
        <div className="map-axis side right">{q.x[1]}</div>
      </div>
      <div className="map-axis">{q.y[0]}</div>
    </div>
  )
}
