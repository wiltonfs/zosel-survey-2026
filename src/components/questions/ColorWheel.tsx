import { useEffect, useRef, useState } from 'react'
import type { WheelQ } from '../../types'
import type { QProps } from '.'
import { css, hex, hslToRgb } from '../../utils/color'
import { Track } from '../Track'

const N = 300

export function ColorWheel({ q, value, onChange }: QProps<WheelQ>) {
  const v = value as { hex: string; h: number; s: number; l: number } | undefined
  const [l, setL] = useState(v?.l ?? 55)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    const img = ctx.createImageData(N, N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [dx, dy] = [x - N / 2, y - N / 2]
      const r = Math.hypot(dx, dy) / (N / 2)
      if (r > 1) continue
      const [R, G, B] = hslToRgb([((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, r * 100, l])
      img.data.set([R, G, B, Math.min(255, (1 - r) * N * 128)], (y * N + x) * 4)
    }
    ctx.putImageData(img, 0, 0)
  }, [l])

  const put = (h: number, s: number, light: number) => {
    const [H, S, L] = [h, s, light].map(Math.round)
    onChange({ hex: hex([H, S, L]), h: H, s: S, l: L })
  }
  const pick = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    const [dx, dy] = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]
    put(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, Math.min(1, Math.hypot(dx, dy) / (r.width / 2)) * 100, l)
  }
  const a = v ? (v.h * Math.PI) / 180 : 0
  return (
    <div className="wheel-q">
      <div
        className="wheel"
        role="img"
        aria-label={q.title}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e) }}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        <canvas ref={canvas} width={N} height={N} />
        {v && <i style={{ left: `${50 + (Math.cos(a) * v.s) / 2}%`, top: `${50 + (Math.sin(a) * v.s) / 2}%`, background: v.hex }} />}
      </div>
      <div className="wheel-side">
        <Track
          className="strip"
          label="Lightness"
          t={(l - 12) / 80}
          style={{ background: `linear-gradient(90deg, ${[12, 32, 52, 72, 92].map((x) => css([v?.h ?? 0, v?.s ?? 0, x])).join(',')})` }}
          onChange={(t) => { const n = Math.round(12 + t * 80); setL(n); v && put(v.h, v.s, n) }}
        />
        <div className="poles"><span>Darker</span><span>Lighter</span></div>
        <div className="chip small" style={{ background: v?.hex ?? 'transparent' }}>{!v && 'Tap the wheel'}</div>
      </div>
    </div>
  )
}
