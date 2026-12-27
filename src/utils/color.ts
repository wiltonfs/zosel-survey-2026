import type { HSL } from '../types'

export function hslToRgb([h, s, l]: HSL): [number, number, number] {
  s /= 100; l /= 100
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
export const hex = (c: HSL) => '#' + hslToRgb(c).map((v) => v.toString(16).padStart(2, '0')).join('')

/** Color at t (0 to 1) along a list of evenly spaced HSL stops. */
export function along(stops: HSL[], t: number): HSL {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1)
  const i = Math.min(Math.floor(x), stops.length - 2)
  const f = x - i
  return stops[i].map((v, k) => v + (stops[i + 1][k] - v) * f) as HSL
}
export const css = (c: HSL) => `hsl(${c[0]} ${c[1]}% ${c[2]}%)`
export const ink = (hexColor: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hexColor.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#1B1B2F' : '#fff'
}
