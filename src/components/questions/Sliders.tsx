import { useMemo } from 'react'
import type { GradientQ, SliderQ } from '../../types'
import type { QProps } from '.'
import { Track } from '../Track'
import { along, css, hex } from '../../utils/color'
import { rng } from '../../utils/shuffle'

export function SpectrumSlider({ q, value, onChange }: QProps<SliderQ>) {
  const v = (value ?? {}) as Record<string, number>
  return (
    <div className="sliders">
      {q.rows.map((r) => {
        const x = v[r.id]
        const span = r.max - r.min
        return (
          <div className="slider-row" key={r.id}>
            {r.label && <p className="slider-label">{r.label}</p>}
            {r.unit != null && <output className="slider-value">{x == null ? '?' : `${x}${x === r.max ? '+' : ''}`}<small> {r.unit}</small></output>}
            <Track
              label={r.label ?? `${r.left} to ${r.right}`}
              t={x == null ? undefined : (x - r.min) / span}
              step={Math.max(r.step / span, 0.02)}
              text={x == null ? undefined : `${x} ${r.unit ?? ''}`}
              onChange={(t) => onChange({ ...v, [r.id]: Number((r.min + Math.round((t * span) / r.step) * r.step).toFixed(2)) })}
            />
            <div className="poles"><span>{r.left}</span><span>{r.right}</span></div>
          </div>
        )
      })}
    </div>
  )
}

export function GradientSlider({ q, value, onChange, user }: QProps<GradientQ>) {
  // Half the time the strip runs the other way, so a lean towards one side can't pass as an opinion.
  const flip = useMemo(() => q.mode === 'boundary' && rng(`${user}:${q.id}:flip`)() < 0.5, [q, user])
  const v = value as { t: number; hex: string; hue: number } | undefined
  const strip = useMemo(() => {
    const n = 48
    const at = (i: number) => css(along(q.stops, flip ? 1 - i / n : i / n))
    return `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => at(i)).join(',')})`
  }, [q, flip])
  const pick = (s: number) => {
    const t = Number((flip ? 1 - s : s).toFixed(4))
    const c = along(q.stops, t)
    onChange({ t, hex: hex(c), hue: Number((((c[0] % 360) + 360) % 360).toFixed(1)), flipped: flip ? 1 : 0 })
  }
  const [left, right] = flip ? [q.right, q.left] : [q.left, q.right]
  return (
    <div className={`gradient mode-${q.mode}`}>
      {q.mode === 'boundary'
        ? <div className="chip" style={{ background: v?.hex ?? 'transparent' }}>{!v && 'Tap the strip'}</div>
        : <Food mode={q.mode} color={v?.hex} />}
      <Track
        className="strip"
        label={q.title}
        t={v && (flip ? 1 - v.t : v.t)}
        step={0.01}
        text={v?.hex}
        style={{ background: strip }}
        onChange={pick}
      />
      <div className="poles strong"><span>← {left}</span><span>{right} →</span></div>
    </div>
  )
}

export function Food({ mode, color }: { mode: 'toast' | 'banana'; color?: string }) {
  const c = color ?? '#fff'
  const line = { stroke: '#1B1B2F', strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  return (
    <svg className="food" viewBox="0 0 220 180" aria-hidden>
      {mode === 'toast' ? (
        <>
          <path d="M42 60c-14-22 4-44 34-44h68c30 0 48 22 34 44-3 5-6 8-6 14v74c0 9-6 15-15 15H63c-9 0-15-6-15-15V74c0-6-3-9-6-14z" fill="#A9692F" {...line} />
          <path d="M57 58c-9-15 3-28 24-28h58c21 0 33 13 24 28-3 5-5 8-5 14v66c0 6-4 10-10 10H72c-6 0-10-4-10-10V72c0-6-2-9-5-14z" fill={c} />
        </>
      ) : (
        <path d="M44 34c6 62 52 104 128 100 10-1 14 6 12 13-3 9-14 14-30 15C80 168 22 116 26 40c0-7 4-13 9-14 5 0 8 3 9 8z" fill={c} {...line} />
      )}
      {!color && <text x={mode === 'toast' ? 110 : 128} y={mode === 'toast' ? 100 : 80} textAnchor="middle" fontSize="17" fontWeight="600" fill="#1B1B2F">Tap the strip</text>}
    </svg>
  )
}
