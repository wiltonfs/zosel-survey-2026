import { sections } from '../data'
import { hashFor } from '../utils/address'
import { first, how, itemOf, name, person, question, R } from '../results/data'
import { isColor, liked } from '../results/favorites'
import { Thing } from '../results/parts'
import { Face } from './Face'
import { goTo } from './Site'

/** What someone put last. Someone who left things out has no last place. */
const last = (q: string, u: string) => { const a = R.answers[q]?.[u] ?? {}, n = Object.keys(R.stats[q].mean).length; return Object.keys(a).find((i) => a[i] === n) }

export function People({ who }: { who?: string }) {
  const u = who && R.people.includes(who) ? who : undefined
  return (
    <>
      <section className="s-intro">
        <p>{u ? 'First and last picks from every ranking of favorites.' : 'Pick someone to see their first and last picks.'}</p>
        <div className="s-everyone">{R.people.map((p) => <Face key={p} id={p} dim={!!u && p !== u} onClick={() => goTo(`people/${p}`)} />)}</div>
      </section>
      {u && <Person u={u} />}
    </>
  )
}
function Person({ u }: { u: string }) {
  const t = R.taste.twins[u], sig = R.answers.signature?.[u]?.value as string | undefined, qs = liked(), colors = qs.filter((q) => isColor(q) && first(q, u))
  return (
    <article className="s-person" style={{ background: `color-mix(in oklab, ${person(u).color} 38%, white)` }}>
      <h2>{name(u)}</h2>
      <div className="s-card">
        <h3>Closest matches</h3>
        <p className="s-matches">{t.order.slice(0, 3).map((p) => <Face key={p} id={p} size={52} onClick={() => goTo(`people/${p}`)} />)}</p>
        <p className="s-note">From closest to third closest, based on every taste question. The first one is {{ clear: 'a clear match', likely: 'a likely match', 'close call': 'a close call' }[how(t.sure)]}.</p>
      </div>
      <div className="s-card">
        <h3>Colors</h3>
        <div className="s-swatches">
          {sig && <figure><Thing item={{ id: 'signature', label: '', color: sig }} size={52} /><figcaption>Signature color</figcaption></figure>}
          {colors.map((q) => <figure key={q}><Thing item={itemOf(q, first(q, u)!)} size={question(q).palettes ? 44 : 52} /><figcaption>{SHORT[q] ?? question(q).title}</figcaption></figure>)}
        </div>
      </div>
      {sections.map((s) => {
        const mine = qs.filter((q) => question(q).section === s.id && !isColor(q) && first(q, u))
        return mine.length > 0 && (
          <div className="s-card" key={s.id}>
            <h3><span aria-hidden>{s.icon}</span> {s.name}</h3>
            <div className="s-picks">
              {mine.map((q) => {
                const l = last(q, u)
                return <div key={q}><a href={hashFor(q)}>{question(q).title}</a><Thing item={itemOf(q, first(q, u)!)} size={52} />{l && <small>Last: {itemOf(q, l).color ? <Thing item={itemOf(q, l)} size={18} /> : q === 'fonts' ? <Thing item={itemOf(q, l)} /> : itemOf(q, l).label}</small>}</div>
              })}
            </div>
          </div>
        )
      })}
    </article>
  )
}
const SHORT: Record<string, string> = { pastels: 'Pastel', neons: 'Bright', earth: 'Earth tone', bedroom: 'Bedroom', darks: 'Dark', 'car-color': 'Car', combos: 'Combo', calm: 'Calmest' }
