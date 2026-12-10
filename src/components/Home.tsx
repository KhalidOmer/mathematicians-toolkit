import type { Profile, SectionId } from '../types'
import { SECTIONS } from '../sections'
import { useCourses, useList } from '../store'
import { courseStatus, daysBetween, today } from '../schedule'
import { readingDay, useDay } from '../reading'
import { cachedNews, useReadIds } from '../news'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Home({ profile, onOpen }: { profile: Profile; onOpen: (s: SectionId) => void }) {
  const running = useCourses(profile.id).filter((c) => courseStatus(c) !== 'finished')
  const nextDeadline = useList('deadlines', profile.id)
    .filter((d) => !d.done && d.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const day = useDay(profile)
  const items = useList('readingItems', profile.id)
  const pickedItem = day?.picked ? items.find((i) => i.id === day.picked) : undefined
  const readToday = useList('readingLog', profile.id).find((l) => l.id === readingDay(profile))?.minutes ?? 0
  const readIds = useReadIds(profile.id)
  const newsLeft = cachedNews(profile.id).filter((n) => !readIds.includes(n.id)).length
  const status = (id: string) => {
    if (id === 'news') return newsLeft ? `${newsLeft} new stories today` : 'Quanta, Hacker News, on this day'
    if (id === 'teaching') return running.length ? running.map((c) => c.name).join(' · ') : 'Add your first course'
    if (id === 'research') {
      if (!nextDeadline) return 'Papers, ideas, deadlines'
      const n = daysBetween(today(), nextDeadline.date)
      return `Next: ${nextDeadline.title} (${n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`})`
    }
    if (id === 'reading') {
      if (!pickedItem) return 'Pick today\'s reading'
      return `${pickedItem.status === 'done' ? '✓ ' : ''}${pickedItem.title}${readToday >= 1 ? ` · ${Math.round(readToday)} min today` : ''}`
    }
    return 'Being built'
  }
  return (
    <>
      <section className="hero">
        <p className="eyebrow">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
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
            <span className="soon">{status(s.id)}</span>
          </button>
        ))}
      </div>
    </>
  )
}
