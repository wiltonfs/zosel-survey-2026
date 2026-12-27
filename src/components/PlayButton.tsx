import { toggle, useAudio } from '../utils/audio'

export function PlayButton({ url, name, big }: { url?: string; name: string; big?: boolean }) {
  const a = useAudio()
  const mine = !!url && a.url === url
  const status = mine ? a.status : 'idle'
  return (
    <button
      type="button"
      className={`play ${big ? 'play-big' : ''} is-${status}`}
      aria-label={`${status === 'playing' ? 'Stop' : 'Play'} ${name}`}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); url && toggle(url) }}
    >
      {status === 'error' ? <span className="play-err">!</span>
        : status === 'playing' || status === 'loading'
          ? <svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
          : <svg viewBox="0 0 24 24"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z" /></svg>}
    </button>
  )
}
