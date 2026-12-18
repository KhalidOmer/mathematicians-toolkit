import type { Profile } from '../../types'
import { go } from '../../useHashRoute'
import { useList } from '../../store'
import { today } from '../../schedule'
import { Feed, Saved } from './Papers'
import Ideas from './Ideas'
import Deadlines from './Deadlines'
import GraphExplorer from './GraphExplorer'
import Submissions from './Submissions'
import { Following, MyPapers } from './Scholars'
import PageIcon from '../PageIcon'

const TABS = [
  ['', 'New papers'],
  ['following', 'Following'],
  ['saved', 'Saved papers'],
  ['mine', 'My papers & citations'],
  ['submissions', 'Submissions'],
  ['ideas', 'Ideas notebook'],
  ['deadlines', 'Deadlines & conferences'],
  ['graphs', 'Graph explorer'],
] as const

export default function Research({ profile, sub }: { profile: Profile; sub: string }) {
  const tab = TABS.some(([k]) => k === sub) ? sub : ''
  const saved = useList('papers', profile.id).filter((p) => p.status !== 'read').length
  const soon = useList('deadlines', profile.id).filter((d) => !d.done && d.date >= today()).length
  const pending = useList('submissions', profile.id).filter((s) => ['submitted', 'under-review', 'revision'].includes(s.status)).length
  return (
    <section>
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon"><PageIcon page="research" size={20} /></span>
          <h1>My research</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go('research', k)}>
            {label}
            {k === 'saved' && saved > 0 && <span className="count">{saved}</span>}
            {k === 'deadlines' && soon > 0 && <span className="count">{soon}</span>}
            {k === 'submissions' && pending > 0 && <span className="count">{pending}</span>}
          </button>
        ))}
      </div>
      {tab === '' && <Feed profile={profile} />}
      {tab === 'saved' && <Saved profile={profile} />}
      {tab === 'ideas' && <Ideas profile={profile} />}
      {tab === 'deadlines' && <Deadlines profile={profile} />}
      {tab === 'following' && <Following profile={profile} />}
      {tab === 'mine' && <MyPapers profile={profile} />}
      {tab === 'submissions' && <Submissions profile={profile} />}
      {tab === 'graphs' && <GraphExplorer profile={profile} />}
    </section>
  )
}
