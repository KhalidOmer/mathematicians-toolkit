import type { Profile, SectionId } from '../types'
import { SECTIONS } from '../sections'
import { useCourses } from '../store'
import { courseStatus } from '../schedule'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Home({ profile, onOpen }: { profile: Profile; onOpen: (s: SectionId) => void }) {
  const running = useCourses(profile.id).filter((c) => courseStatus(c) !== 'finished')
  return (
    <>
      <section className="hero">
        <h1>
          {greeting()}, {[profile.title, profile.name].filter(Boolean).join(' ')}
        </h1>
        <p className="muted">
          {profile.field}
          {profile.researchInterests.length > 0 && <> · {profile.researchInterests.join(', ')}</>}
        </p>
      </section>
      <div className="grid">
        {SECTIONS.map((s) => (
          <button key={s.id} className="card" onClick={() => onOpen(s.id)}>
            <div className="card-head">
              <span className="card-icon">{s.icon}</span>
              <h2>{s.label}</h2>
            </div>
            <p>{s.blurb}</p>
            {s.id === 'teaching' ? (
              <span className="soon">{running.length ? running.map((c) => c.name).join(' · ') : 'Add your first course'}</span>
            ) : (
              <span className="soon">Being built</span>
            )}
          </button>
        ))}
      </div>
    </>
  )
}
