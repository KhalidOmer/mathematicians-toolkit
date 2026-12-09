import { useState } from 'react'
import type { Course, CourseLevel, Meeting } from '../../types'
import { newId } from '../../store'
import { DAYS, DAYS_LONG, addDays, today } from '../../schedule'

const LEVELS: [CourseLevel, string][] = [
  ['foundation', 'Foundation / pre-university'],
  ['undergraduate', 'Undergraduate'],
  ['graduate', 'Graduate'],
]

const STEPS = ['The course', 'Dates', 'Class times'] as const

export function blankCourse(profileId: string): Course {
  const now = new Date().toISOString()
  const start = today()
  return {
    id: newId(),
    profileId,
    createdAt: now,
    updatedAt: now,
    name: '',
    code: '',
    level: 'undergraduate',
    term: '',
    startDate: start,
    endDate: addDays(start, 7 * 15),
    meetings: [],
    lessons: [],
    homework: [],
    events: [],
    materials: [],
  }
}

function guessTerm(start: string) {
  const [y, m] = start.split('-').map(Number)
  if (m >= 8 && m <= 12) return `Fall ${y}`
  if (m <= 5) return `Spring ${y}`
  return `Summer ${y}`
}

interface Props {
  initial: Course
  title: string
  onSave: (c: Course) => void
  onCancel: () => void
}

export default function CourseWizard({ initial, title, onSave, onCancel }: Props) {
  const [c, setC] = useState<Course>(initial)
  const [step, setStep] = useState(0)
  const set = <K extends keyof Course>(k: K, v: Course[K]) => setC((x) => ({ ...x, [k]: v }))

  const toggleDay = (day: number) => {
    const has = c.meetings.some((m) => m.day === day)
    const tmpl: Meeting = c.meetings[0] ?? { day, start: '09:00', end: '10:15', room: '' }
    set(
      'meetings',
      has ? c.meetings.filter((m) => m.day !== day) : [...c.meetings, { ...tmpl, day }].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7)),
    )
  }
  const setMeeting = (day: number, patch: Partial<Meeting>) => set('meetings', c.meetings.map((m) => (m.day === day ? { ...m, ...patch } : m)))
  const setAll = (patch: Partial<Meeting>) => set('meetings', c.meetings.map((m) => ({ ...m, ...patch })))
  const [perDay, setPerDay] = useState(() => new Set(initial.meetings.map((m) => `${m.start}-${m.end}-${m.room}`)).size > 1)

  const valid = [c.name.trim() !== '', !!c.startDate && !!c.endDate && c.endDate > c.startDate, true]
  const last = step === STEPS.length - 1
  const next = () => {
    if (!valid[step]) return
    if (step === 1 && !c.term.trim()) set('term', guessTerm(c.startDate))
    if (last) onSave({ ...c, name: c.name.trim(), code: c.code.trim(), term: c.term.trim() || guessTerm(c.startDate) })
    else setStep(step + 1)
  }

  return (
    <div className="wizard">
      <h1>{title}</h1>
      <ol className="steps" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'current' : i < step ? 'done' : ''}>
            <span>{i + 1}</span>
            <em>{s}</em>
          </li>
        ))}
      </ol>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        {step === 0 && (
          <fieldset>
            <legend>The course</legend>
            <label>
              Course name
              <input autoFocus value={c.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Calculus II" required />
            </label>
            <label>
              Course code <span className="opt">(optional)</span>
              <input value={c.code} onChange={(e) => set('code', e.target.value)} placeholder="e.g. MATH 102" />
            </label>
            <p className="hint">Level</p>
            <div className="choices">
              {LEVELS.map(([v, l]) => (
                <button type="button" key={v} className={'choice' + (c.level === v ? ' on' : '')} onClick={() => set('level', v)}>
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend>Dates</legend>
            <div className="row">
              <label className="grow">
                First day of classes
                <input type="date" value={c.startDate} onChange={(e) => set('startDate', e.target.value)} required />
              </label>
              <label className="grow">
                Last day of classes
                <input type="date" value={c.endDate} onChange={(e) => set('endDate', e.target.value)} required />
              </label>
            </div>
            {!valid[1] && <p className="status err">The last day must be after the first day.</p>}
            <label>
              Semester name <span className="opt">(optional)</span>
              <input value={c.term} onChange={(e) => set('term', e.target.value)} placeholder={guessTerm(c.startDate)} />
            </label>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend>Class times</legend>
            <p className="hint">Which days do you teach this course?</p>
            <div className="choices">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button
                  type="button"
                  key={d}
                  className={'choice day' + (c.meetings.some((m) => m.day === d) ? ' on' : '')}
                  onClick={() => toggleDay(d)}
                  aria-label={DAYS_LONG[d]}
                >
                  {DAYS[d]}
                </button>
              ))}
            </div>
            {c.meetings.length > 0 && !perDay && (
              <div className="row">
                <label>
                  Starts
                  <input type="time" value={c.meetings[0].start} onChange={(e) => setAll({ start: e.target.value })} />
                </label>
                <label>
                  Ends
                  <input type="time" value={c.meetings[0].end} onChange={(e) => setAll({ end: e.target.value })} />
                </label>
                <label className="grow">
                  Room <span className="opt">(optional)</span>
                  <input value={c.meetings[0].room} onChange={(e) => setAll({ room: e.target.value })} />
                </label>
              </div>
            )}
            {c.meetings.length > 0 && perDay && (
              <div className="meeting-rows">
                {c.meetings.map((m) => (
                  <div className="row meeting-row" key={m.day}>
                    <strong className="meeting-day">{DAYS_LONG[m.day]}</strong>
                    <label>
                      Starts
                      <input type="time" value={m.start} onChange={(e) => setMeeting(m.day, { start: e.target.value })} />
                    </label>
                    <label>
                      Ends
                      <input type="time" value={m.end} onChange={(e) => setMeeting(m.day, { end: e.target.value })} />
                    </label>
                    <label className="grow">
                      Room
                      <input value={m.room} onChange={(e) => setMeeting(m.day, { room: e.target.value })} />
                    </label>
                  </div>
                ))}
              </div>
            )}
            {c.meetings.length > 1 && (
              <label className="check">
                <input type="checkbox" checked={perDay} onChange={(e) => setPerDay(e.target.checked)} /> Different times on different days
              </label>
            )}
            <p className="hint small">You can skip this and add it later. You'll add the syllabus, lessons and homework on the course page.</p>
          </fieldset>
        )}

        <div className="actions">
          {step > 0 ? (
            <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn primary" disabled={!valid[step]}>
            {last ? 'Save course' : 'Next'}
          </button>
        </div>
      </form>
    </div>
  )
}
