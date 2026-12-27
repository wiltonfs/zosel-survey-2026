import { useLayoutEffect, useRef, useState } from 'react'
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Item, RankQ } from '../../types'
import type { QProps } from '.'
import { Avatar } from '../Avatar'
import { PlayButton } from '../PlayButton'
import { toggle, useAudio } from '../../utils/audio'

const GRID = ['image', 'swatch', 'people']

/**
 * Tap favorites in order (cards stay put, so fast tapping never misses).
 * Once everything has a number, the cards glide into order and can be dragged.
 */
export function Rank({ q, value, onChange, shown }: QProps<RankQ>) {
  const v = Array.isArray(value) ? (value as string[]) : []
  const items = Object.fromEntries(q.items.map((i) => [i.id, i]))
  const start = q.ends[0] === 'Favorite' ? 'your favorite' : `“${q.ends[0]}”`
  const settled = v.length === q.items.length
  const order = settled ? v : shown
  const [heard, setHeard] = useState<Set<string>>(() => new Set(v))
  const audio = useAudio()
  const playing = q.items.find((i) => i.audio && i.audio === audio.url)?.id
  if (playing && !heard.has(playing)) setHeard(new Set(heard).add(playing))

  const box = useRef<HTMLDivElement>(null)
  const pos = useRef<Record<string, [number, number]>>({})
  const dragged = useRef(false)
  const key = order.join()
  const lastKey = useRef(key)
  useLayoutEffect(() => {
    const now: typeof pos.current = {}
    box.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
      const id = el.dataset.id!
      now[id] = [el.offsetLeft, el.offsetTop]
      const was = pos.current[id]
      if (was && key !== lastKey.current && !dragged.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const [dx, dy] = [was[0] - now[id][0], was[1] - now[id][1]]
        if (dx || dy) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' })
      }
    })
    pos.current = now
    if (key !== lastKey.current) dragged.current = false
    lastKey.current = key
  })

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const tap = (id: string) => {
    if (settled) return
    if (q.blind && !heard.has(id)) return toggle(items[id].audio!)
    if (v.includes(id)) return onChange(v.filter((x) => x !== id))
    const next = [...v, id]
    // The last one places itself, unless it's a sound they haven't played yet.
    const last = next.length === q.items.length - 1 && shown.find((x) => !next.includes(x))
    if (last && (!q.blind || heard.has(last))) next.push(last)
    onChange(next)
  }
  const end = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    dragged.current = true
    onChange(arrayMove(v, v.indexOf(active.id as string), v.indexOf(over.id as string)))
  }

  const grid = GRID.includes(q.kind)
  return (
    <div className="rank">
      <p className="coach" aria-live="polite">
        <span>{settled ? 'Hold and drag to adjust.'
          : v.length ? `Now tap number ${v.length + 1}.`
            : q.blind ? `Play them all, then tap them in order. Start with ${start}.`
              : `Tap them in order. Start with ${start}.`}</span>
        {v.length > 0 && <button type="button" className="link" onClick={() => onChange([])}>Start over</button>}
      </p>
      {settled && <p className="end">1 = {q.ends[0]}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
        <SortableContext items={order} strategy={rectSortingStrategy} disabled={!settled}>
          <div ref={box} className={`${grid ? 'grid' : 'list'} kind-${q.kind} shape-${q.shape ?? 'square'} n${q.items.length} ${settled ? 'settled' : ''}`}>
            {order.map((id) => (
              <Card
                key={id}
                item={q.blind ? { ...items[id], label: `Sound ${'ABCDEFGHI'[shown.indexOf(id)]}`, sub: undefined } : items[id]}
                kind={q.kind}
                names={!!q.names}
                rank={v.indexOf(id) + 1}
                settled={settled}
                unheard={!!q.blind && !heard.has(id)}
                onTap={() => tap(id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {settled && <p className="end end-last">{q.items.length} = {q.ends[1]}</p>}
    </div>
  )
}

function Card({ item, kind, names, rank, settled, unheard, onTap }: {
  item: Item; kind: RankQ['kind']; names: boolean; rank: number; settled: boolean; unheard: boolean; onTap: () => void
}) {
  const s = useSortable({ id: item.id })
  const badge = <span className={`badge ${rank ? 'on' : ''}`} aria-hidden>{rank || ''}</span>
  return (
    <div
      ref={s.setNodeRef}
      data-id={item.id}
      className={`card ${rank ? 'ranked' : ''} ${s.isDragging ? 'dragging' : ''} ${unheard ? 'unheard' : ''}`}
      style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}
      {...(settled ? { ...s.attributes, ...s.listeners } : { role: 'button', tabIndex: 0, 'aria-pressed': rank > 0 })}
      aria-label={`${item.label}${rank ? `, number ${rank}` : ''}`}
      onClick={onTap}
      onKeyDown={(e) => {
        if (settled) return s.listeners?.onKeyDown?.(e)
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() }
      }}
    >
      {kind === 'swatch' && <span className="swatch" style={{ background: item.color }} />}
      {(kind === 'image' || kind === 'book') && <img src={item.img} alt="" draggable={false} />}
      {kind === 'people' && <Avatar p={item.person!} />}
      {kind === 'audio' && <PlayButton url={item.audio} name={item.label} />}
      {kind === 'palette' && <span className="palette">{item.colors!.map((c) => <i key={c} style={{ background: c }} />)}</span>}
      {(kind !== 'swatch' || names) && kind !== 'palette' && (item.label || item.sub) && (
        <span className="label" style={item.font ? { fontFamily: item.font } : undefined}>
          <b>{item.label}</b>{item.sub && <small>{item.sub}</small>}
        </span>
      )}
      {badge}
    </div>
  )
}
