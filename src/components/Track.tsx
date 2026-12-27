import { useRef, type CSSProperties, type ReactNode } from 'react'

/**
 * Horizontal slider with no starting value: nothing shows until it's touched.
 * Vertical swipes still scroll the page; only a tap or sideways drag sets a value.
 */
export function Track({ t, onChange, label, step = 0.01, className = '', style, children, text }: {
  t: number | undefined
  onChange: (t: number) => void
  label: string
  step?: number
  className?: string
  style?: CSSProperties
  children?: ReactNode
  text?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; live: boolean } | null>(null)
  const at = (x: number) => {
    const r = ref.current!.getBoundingClientRect()
    onChange(Math.max(0, Math.min(1, (x - r.left) / r.width)))
  }
  return (
    <div
      ref={ref}
      className={`track ${className} ${t == null ? 'untouched' : ''}`}
      style={style}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={t == null ? undefined : Math.round(t * 100)}
      aria-valuetext={t == null ? 'Not set' : text}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, live: e.pointerType === 'mouse' }
        if (drag.current.live) at(e.clientX)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        if (!d.live && Math.abs(e.clientX - d.x) > 4) d.live = true
        if (d.live) at(e.clientX)
      }}
      onPointerUp={(e) => { if (drag.current) at(e.clientX); drag.current = null }}
      onPointerCancel={() => { drag.current = null }}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key]
        if (!d) return
        e.preventDefault()
        onChange(Math.max(0, Math.min(1, (t ?? 0.5) + d)))
      }}
    >
      {children}
      {t != null && <span className="thumb" style={{ left: `${t * 100}%` }} />}
    </div>
  )
}
