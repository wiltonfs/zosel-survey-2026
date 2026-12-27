import type { Person } from '../types'

/** Colored initial, or a photo from public/media/people if people.json names one. */
export function Avatar({ p, size, plain }: { p: Person & { photo?: string }; size?: number; plain?: boolean }) {
  const style = { background: plain ? '#55556a' : p.color, width: size, height: size, fontSize: size && size * 0.46 }
  return p.photo
    ? <img className="avatar" style={style} src={`${import.meta.env.BASE_URL}media/people/${p.photo}`} alt="" draggable={false} />
    : <span className="avatar" style={style} aria-hidden>{p.name[0]}</span>
}
