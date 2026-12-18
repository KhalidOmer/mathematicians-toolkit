import type { Course, Profile, SectionId } from '../types'
import { useCourses, useList } from '../store'
import { courseStatus, daysBetween, fmtWhen, nextClass, progress, today } from '../schedule'
import { readingDay, useDay } from '../reading'
import { cachedNews, useReadIds } from '../news'
import { go } from '../useHashRoute'
import ProblemOfDay from './teaching/ProblemOfDay'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)
const shortDate = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/**
 * A course's lessons drawn as a path graph: one vertex per lesson.
 * Filled = taught, blue = the next lesson, ring = where the calendar says you should be.
 */
function LessonPath({ course }: { course: Course }) {
  const p = progress(course)
  const n = p.total
  if (n === 0) return null
  const gap = 22
  const w = (n - 1) * gap + 16
  const x = (i: number) => 8 + i * gap
  const nextIdx = course.lessons.findIndex((l) => !l.done)
  return (
    <svg className="lesson-path" viewBox={`0 0 ${w} 20`} preserveAspectRatio="xMinYMid meet" role="img"
      aria-label={`${p.done} of ${n} lessons taught`}>
      {course.lessons.slice(1).map((l, i) => (
        <line key={l.id} x1={x(i)} x2={x(i + 1)} y1={10} y2={10} className={course.lessons[i].done && l.done ? 'on' : ''} />
      ))}
      {p.expected > 0 && <circle cx={x(p.expected - 1)} cy={10} r={8.5} className="pace" />}
      {course.lessons.map((l, i) => (
        <circle key={l.id} cx={x(i)} cy={10} r={i === nextIdx ? 5.5 : 4.5} className={l.done ? 'done' : i === nextIdx ? 'next' : ''}>
          <title>{`${i + 1}. ${l.title}${l.done ? ' (taught)' : ''}`}</title>
        </circle>
      ))}
    </svg>
  )
}

function pace(diff: number) {
  if (diff === 0) return 'On schedule'
  return diff > 0 ? `${diff} ahead` : `${-diff} behind`
}

export default function Home({ profile, onOpen }: { profile: Profile; onOpen: (s: SectionId) => void }) {
  const courses = useCourses(profile.id)
  const running = courses.filter((c) => courseStatus(c) !== 'finished')
  const next = nextClass(running)
  const deadlines = useList('deadlines', profile.id)
    .filter((d) => !d.done && d.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))
  const ideas = useList('ideas', profile.id)
  const lastIdea = [...ideas].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  const day = useDay(profile)
  const items = useList('readingItems', profile.id)
  const picked = day?.picked ? items.find((i) => i.id === day.picked) : undefined
  const minutes = Math.round(useList('readingLog', profile.id).find((l) => l.id === readingDay(profile))?.minutes ?? 0)
  const goal = profile.readingMinutes || 25
  const readIds = useReadIds(profile.id)
  const newsLeft = cachedNews(profile.id).filter((n) => !readIds.includes(n.id)).length

  // One plain sentence about the day, built from what is actually coming up.
  const summary: string[] = []
  if (next) {
    const w = fmtWhen(next.when)
    const when = w.startsWith('Now') ? 'on now' : w.startsWith('Today') || w.startsWith('Tomorrow') ? w.replace(' ', ' at ').toLowerCase() : next.when.toLocaleDateString('en-GB', { weekday: 'long' }) + ' at ' + w.split(' ')[1]
    summary.push(`Your next class is ${next.course.name}, ${when}.`)
  }
  if (deadlines[0]) summary.push(`${deadlines[0].title} is ${inDays(daysBetween(today(), deadlines[0].date))}.`)
  if (!summary.length) summary.push(profile.field ? `${profile.field}${profile.researchInterests.length ? ', ' + profile.researchInterests.join(', ') : ''}.` : '')

  return (
    <div className="desk">
      <header className="desk-head">
        <h1>
          {greeting()}, {[profile.title, profile.name.split(' ')[0]].filter(Boolean).join(' ')}
        </h1>
        <p>{summary.join(' ')}</p>
      </header>

      <div className="desk-grid">
        <div className="desk-col">
          <section className="sheet sheet-teaching" aria-labelledby="h-teach">
            <div className="sheet-head">
              <h2 id="h-teach">Where your courses are</h2>
              <button className="sheet-link" onClick={() => onOpen('teaching')}>All teaching</button>
            </div>
            {running.length === 0 ? (
              <div className="sheet-empty">
                <p>Add a course to see each class, its lessons and how far along you are.</p>
                <button className="btn primary" onClick={() => onOpen('teaching')}>Add a course</button>
              </div>
            ) : (
              <ul className="course-rows">
                {running.map((c) => {
                  const p = progress(c)
                  const upcoming = courseStatus(c) === 'upcoming'
                  return (
                    <li key={c.id}>
                      <button className="course-row" onClick={() => go('teaching', c.id)}>
                        <span className="course-name">
                          <b>{c.name}</b>
                          {c.code && <span className="muted">{c.code}</span>}
                        </span>
                        <LessonPath course={c} />
                        <span className="course-meta">
                          {p.total === 0
                            ? 'No lessons yet. Add the syllabus to fill them in.'
                            : p.next
                              ? `Lesson ${p.done + 1} of ${p.total}: ${p.next.title}`
                              : `All ${p.total} lessons taught`}
                          {p.total > 0 && !upcoming && <span className={'pace-tag' + (p.diff < 0 ? ' behind' : '')}>{pace(p.diff)}</span>}
                          {upcoming && <span className="pace-tag">Starts {shortDate(c.startDate)}</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {running.some((c) => c.lessons.length > 0) && <p className="path-key" aria-hidden="true">
              <span className="k done" /> taught <span className="k next" /> next <span className="k pace" /> where the calendar says you should be
            </p>}
          </section>

          <section className="sheet" aria-labelledby="h-res">
            <div className="sheet-head">
              <h2 id="h-res">Research</h2>
              <button className="sheet-link" onClick={() => onOpen('research')}>Open research</button>
            </div>
            <ul className="plain-list">
              {deadlines.slice(0, 2).map((d) => (
                <li key={d.id}>
                  <button className="row-btn" onClick={() => go('research', 'deadlines')}>
                    <span className="row-title">{d.title}</span>
                    <span className="muted">{shortDate(d.date)}, {inDays(daysBetween(today(), d.date))}</span>
                  </button>
                </li>
              ))}
              {lastIdea && (
                <li>
                  <button className="row-btn" onClick={() => go('research', 'ideas')}>
                    <span className="row-title">{lastIdea.title}</span>
                    <span className="muted">Latest idea in your notebook</span>
                  </button>
                </li>
              )}
              {!deadlines.length && !lastIdea && (
                <li className="muted">New papers in your field are waiting. Add deadlines and ideas as they come.</li>
              )}
            </ul>
          </section>
        </div>

        <div className="desk-col">
          <ProblemOfDay profile={profile} compact />

          <section className="sheet" aria-labelledby="h-read">
            <div className="sheet-head">
              <h2 id="h-read">Today's reading</h2>
              <button className="sheet-link" onClick={() => onOpen('reading')}>Open reading</button>
            </div>
            {picked ? (
              <button className="row-btn" onClick={() => onOpen('reading')}>
                <span className="row-title">{picked.title}</span>
                {picked.by && <span className="muted">{picked.by}</span>}
                {picked.bookmark && <span className="bookmark">You stopped at {picked.bookmark}</span>}
              </button>
            ) : (
              <div className="sheet-empty">
                <p>Three suggestions are waiting. Pick one for today.</p>
                <button className="btn primary" onClick={() => onOpen('reading')}>Pick today's reading</button>
              </div>
            )}
            <div className="minutes" aria-label={`${minutes} of ${goal} minutes read today`}>
              <span className="minutes-bar"><span style={{ width: `${Math.min(100, (minutes / goal) * 100)}%` }} /></span>
              <span className="muted">{minutes} of {goal} min today</span>
            </div>
          </section>

          <section className="sheet" aria-labelledby="h-news">
            <div className="sheet-head">
              <h2 id="h-news">Math news</h2>
              <button className="sheet-link" onClick={() => onOpen('news')}>Open news</button>
            </div>
            <button className="row-btn" onClick={() => onOpen('news')}>
              <span className="row-title">{newsLeft ? `${newsLeft} stories you haven't read` : "Today's stories and what happened on this day"}</span>
              <span className="muted">From Quanta, Hacker News and Wikipedia</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
