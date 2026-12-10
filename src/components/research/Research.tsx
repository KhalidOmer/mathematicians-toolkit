import type { Profile } from '../../types'
import { go } from '../../useHashRoute'
import { useList } from '../../store'
import { today } from '../../schedule'
import { Feed, Saved } from './Papers'
import Ideas from './Ideas'
import Deadlines from './Deadlines'

const TABS = [
  ['', 'New papers'],
  ['saved', 'Saved papers'],
  ['ideas', 'Ideas notebook'],
  ['deadlines', 'Deadlines & conferences'],
] as const

export default function Research({ profile, sub }: { profile: Profile; sub: string }) {
  const tab = TABS.some(([k]) => k === sub) ? sub : ''
  const saved = useList('papers', profile.id).filter((p) => p.status !== 'read').length
  const soon = useList('deadlines', profile.id).filter((d) => !d.done && d.date >= today()).length
  return (
    <section>
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon">◇</span>
          <h1>My research</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go('research', k)}>
            {label}
            {k === 'saved' && saved > 0 && <span className="count">{saved}</span>}
            {k === 'deadlines' && soon > 0 && <span className="count">{soon}</span>}
          </button>
        ))}
      </div>
      {tab === '' && <Feed profile={profile} />}
      {tab === 'saved' && <Saved profile={profile} />}
      {tab === 'ideas' && <Ideas profile={profile} />}
      {tab === 'deadlines' && <Deadlines profile={profile} />}
    </section>
  )
}
