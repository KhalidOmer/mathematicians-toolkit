import { Suspense, lazy, useState } from 'react'
import type { Course, Profile } from '../../types'
import { saveCourse, useCourses } from '../../store'
import { go } from '../../useHashRoute'
import { DAYS, courseStatus, fmtDate, progress } from '../../schedule'
import CourseWizard, { blankCourse } from './CourseWizard'
import CoursePage from './CoursePage'
import ProblemOfDay from './ProblemOfDay'
import LatexTool from './LatexTool'
import WorksheetTool from './WorksheetTool'
import PageIcon from '../PageIcon'
const GraphTool = lazy(() => import('./GraphTool')) // mathjs is large; load on demand

export const meetingSummary = (c: Course) =>
  c.meetings.length === 0
    ? 'No class times yet'
    : c.meetings.map((m) => DAYS[m.day]).join(', ') + (c.meetings[0] ? ` · ${c.meetings[0].start}` : '')

export function ProgressBar({ course }: { course: Course }) {
  const p = progress(course)
  if (p.total === 0) return null
  const label = p.diff === 0 ? 'On track' : p.diff > 0 ? `${p.diff} ahead` : `${-p.diff} behind`
  return (
    <div className="progress" title={`${p.done} of ${p.total} lessons done; ${p.expected} expected by today`}>
      <div className="progress-bar">
        <span className="progress-done" style={{ width: `${(p.done / p.total) * 100}%` }} />
        <span className="progress-mark" style={{ left: `${(p.expected / p.total) * 100}%` }} />
      </div>
      <small>
        {p.done}/{p.total} lessons · <b className={p.diff < 0 ? 'behind' : ''}>{label}</b>
      </small>
    </div>
  )
}

function CourseCard({ c }: { c: Course }) {
  const p = progress(c)
  return (
    <button className="card course-card" onClick={() => go('teaching', c.id)}>
      <div className="course-card-head">
        <h2>{c.name}</h2>
        {c.code && <span className="tag">{c.code}</span>}
      </div>
      <p>
        {c.term} · {meetingSummary(c)}
      </p>
      <ProgressBar course={c} />
      {p.next ? (
        <small className="muted">
          Next: {p.next.title}
          {p.next.date ? ` (${fmtDate(p.next.date)})` : ''}
        </small>
      ) : (
        c.lessons.length === 0 && <small className="muted">Add the syllabus to set up lessons</small>
      )}
    </button>
  )
}

export default function Teaching({ profile, courseId }: { profile: Profile; courseId: string }) {
  const courses = useCourses(profile.id)
  const [adding, setAdding] = useState(false)

  if (courseId === 'latex') return <LatexTool />
  if (courseId === 'worksheet') return <WorksheetTool profile={profile} />
  if (courseId === 'graph')
    return (
      <Suspense fallback={<p className="muted">Loading plotter…</p>}>
        <GraphTool />
      </Suspense>
    )
  if (courseId) {
    const course = courses.find((c) => c.id === courseId.split('/')[0])
    if (course) return <CoursePage course={course} profile={profile} />
  }

  if (adding)
    return (
      <CourseWizard
        title="Add a course"
        initial={blankCourse(profile.id)}
        onCancel={() => setAdding(false)}
        onSave={(c) => {
          saveCourse(c)
          setAdding(false)
          go('teaching', c.id)
        }}
      />
    )

  const groups: [string, Course[]][] = [
    ['This semester', courses.filter((c) => courseStatus(c) === 'running')],
    ['Coming up', courses.filter((c) => courseStatus(c) === 'upcoming')],
    ['Past courses', courses.filter((c) => courseStatus(c) === 'finished')],
  ]

  return (
    <section>
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon"><PageIcon page="teaching" size={20} /></span>
          <h1>My teaching</h1>
        </div>
        <button className="btn primary" onClick={() => setAdding(true)}>
          + Add course
        </button>
      </div>

      <div className="teach-top">
        <ProblemOfDay profile={profile} />
        <div className="tools">
          <h3 className="group-title">Classroom tools</h3>
          <button className="tool" onClick={() => go('teaching', 'latex')}>
            <span className="card-icon">√</span>
            <span>
              <strong>LaTeX writer</strong>
              <small>Documents, templates, compile to PDF</small>
            </span>
          </button>
          <button className="tool" onClick={() => go('teaching', 'graph')}>
            <span className="card-icon">∿</span>
            <span>
              <strong>Graph plotter</strong>
              <small>Plot functions, download for slides</small>
            </span>
          </button>
          <button className="tool" onClick={() => go('teaching', 'worksheet')}>
            <span className="card-icon">≡</span>
            <span>
              <strong>Worksheet generator</strong>
              <small>Practice sheets with answer keys</small>
            </span>
          </button>
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="empty">
          <h2>No courses yet</h2>
          <p className="muted">Add each course you teach. A short setup asks for the name, dates and class times. Then add the syllabus, and the app builds your lessons.</p>
          <button className="btn primary" onClick={() => setAdding(true)}>
            + Add your first course
          </button>
        </div>
      ) : (
        groups
          .filter(([, list]) => list.length > 0)
          .map(([label, list]) => (
            <div key={label} className="group">
              <h3 className="group-title">{label}</h3>
              <div className="grid">
                {list.map((c) => (
                  <CourseCard key={c.id} c={c} />
                ))}
              </div>
            </div>
          ))
      )}
    </section>
  )
}
