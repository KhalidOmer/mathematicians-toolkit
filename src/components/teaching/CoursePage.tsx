import { useState } from 'react'
import type { Course, CourseEvent, EventKind, Homework, HomeworkStatus, Lesson, MaterialKind, Profile } from '../../types'
import { deleteCourse, fileInUse, newId, saveCourse } from '../../store'
import { go } from '../../useHashRoute'
import { DAYS_LONG, addDays, autoDateLessons, classDates, daysBetween, fmtDate, fmtWhen, nextClass, progress, today } from '../../schedule'
import { deleteFile, formatSize, openFile, putFile } from '../../files'
import CourseWizard from './CourseWizard'
import SyllabusImport from './SyllabusImport'
import { ProgressBar, meetingSummary } from './Teaching'
import { crcLink, crcTemplate, downloadCourseFile, isDesktopLink } from '../../crc'
import { buildICS, downloadICS } from '../../calendar'

const TABS = ['Overview', 'Lessons', 'Schedule', 'Homework', 'Materials'] as const
type Tab = (typeof TABS)[number]

interface Props {
  course: Course
  profile: Profile
}

export default function CoursePage({ course, profile }: Props) {
  const [tab, setTab] = useState<Tab>('Overview')
  const [importing, setImporting] = useState(false)
  const [editing, setEditing] = useState<null | 'edit' | 'copy'>(null)
  const [crcNote, setCrcNote] = useState(false)
  const crcTpl = crcTemplate(profile.links?.crcUrl)
  const update = (patch: Partial<Course>) => saveCourse({ ...course, ...patch })

  if (editing) {
    const copy: Course =
      editing === 'copy'
        ? {
            ...course,
            id: newId(),
            createdAt: new Date().toISOString(),
            term: '',
            startDate: addDays(course.endDate, 30),
            endDate: addDays(course.endDate, 30 + daysBetween(course.startDate, course.endDate)),
            lessons: course.lessons.map((l) => ({ ...l, id: newId(), date: null, done: false })),
            homework: course.homework.map((h) => ({ ...h, id: newId(), due: null, status: 'planned' })),
            events: [],
          }
        : course
    return (
      <CourseWizard
        title={editing === 'copy' ? `Copy ${course.name} to a new semester` : `Edit ${course.name}`}
        initial={copy}
        onCancel={() => setEditing(null)}
        onSave={(c) => {
          const saved = editing === 'copy' ? autoDateLessons(c) : c
          saveCourse(saved)
          setEditing(null)
          if (editing === 'copy') go('teaching', saved.id)
        }}
      />
    )
  }

  const remove = async () => {
    if (!window.confirm(`Delete ${course.name} (${course.term}) and everything in it?`)) return
    deleteCourse(course.id)
    for (const m of course.materials) if (m.fileId && !fileInUse(m.fileId)) await deleteFile(m.fileId).catch(() => {})
    go('teaching')
  }

  return (
    <section className="course-page">
      <button className="back" onClick={() => go('teaching')}>
        ← All courses
      </button>
      <div className="page-head">
        <div>
          <h1>
            {course.name} {course.code && <span className="tag big">{course.code}</span>}
          </h1>
          <p className="muted">
            {course.term} · {fmtDate(course.startDate, { day: 'numeric', month: 'short' })} – {fmtDate(course.endDate, { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
            {meetingSummary(course)}
          </p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setImporting(true)}>
            Add syllabus
          </button>
          {isDesktopLink(crcTpl) ? (
            <>
              <a className="btn ghost" href={crcLink(crcTpl, course, 'build')} title="Opens your Course File app on Build Course File">
                Course file
              </a>
              <a className="btn ghost" href={crcLink(crcTpl, course, 'prepare')} title="Opens your Course File app on Prepare CRC">
                Prepare CRC
              </a>
              <button className="btn ghost" onClick={() => setCrcNote(!crcNote)} aria-label="How the course file buttons work" title="Nothing happens?">
                ?
              </button>
            </>
          ) : (
            <a className="btn ghost" href={crcLink(crcTpl, course)} target="_blank" rel="noreferrer">
              Course file ↗
            </a>
          )}
          <button className="btn ghost" onClick={() => downloadCourseFile(course)} title="Course data as JSON for the CRC app">
            Export course data
          </button>
          <button className="btn ghost" onClick={() => downloadICS(buildICS([course], [], course.name), `${course.code || course.name} calendar`)} title="Classes, exams and due dates for Google Calendar">
            Add to calendar (.ics)
          </button>
        </div>
      </div>
      {crcNote && (
        <div className="note">
          <strong>Course file</strong> and <strong>Prepare CRC</strong> open your Course File app on this computer, with {course.code || course.name} filled in. If nothing
          happens, open the Course File app once the normal way (version 1.1 or newer): it then registers itself, and the buttons work from then on. The browser may ask
          whether to open Course File; tick <em>Always allow</em>. On a phone these buttons do nothing. To use a different app or website, set its address in{' '}
          <button className="link" onClick={() => go('settings')}>
            Settings
          </button>
          .
        </div>
      )}

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'Homework' && course.homework.filter((h) => h.status !== 'graded').length > 0 && (
              <span className="count">{course.homework.filter((h) => h.status !== 'graded').length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'Overview' && <Overview course={course} update={update} onImport={() => setImporting(true)} onTab={setTab} />}
      {tab === 'Lessons' && <Lessons course={course} update={update} onImport={() => setImporting(true)} />}
      {tab === 'Schedule' && <Schedule course={course} update={update} onEdit={() => setEditing('edit')} />}
      {tab === 'Homework' && <HomeworkTab course={course} update={update} />}
      {tab === 'Materials' && <Materials course={course} update={update} />}

      <div className="danger-zone">
        <button className="btn ghost" onClick={() => setEditing('edit')}>
          Edit course details
        </button>
        <button className="btn ghost" onClick={() => setEditing('copy')}>
          Copy to next semester
        </button>
        <button className="btn ghost danger" onClick={remove}>
          Delete course
        </button>
      </div>

      {importing && (
        <SyllabusImport
          course={course}
          profile={profile}
          onClose={() => setImporting(false)}
          onApply={(c) => {
            saveCourse(c)
            setImporting(false)
            setTab('Lessons')
          }}
        />
      )}
    </section>
  )
}

type Upd = (patch: Partial<Course>) => void

function Overview({ course, update, onImport, onTab }: { course: Course; update: Upd; onImport: () => void; onTab: (t: Tab) => void }) {
  const p = progress(course)
  const nc = nextClass([course])
  const now = today()
  const dueSoon = course.homework.filter((h) => h.due && h.status !== 'graded' && h.due >= now && h.due <= addDays(now, 14)).sort((a, b) => a.due!.localeCompare(b.due!))
  const upcoming = course.events.filter((e) => e.date >= now && e.kind !== 'holiday').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  const markDone = (l: Lesson) => update({ lessons: course.lessons.map((x) => (x.id === l.id ? { ...x, done: true } : x)) })

  return (
    <div className="overview">
      <div className="panel-card wide">
        <h3>Where am I?</h3>
        {p.total === 0 ? (
          <>
            <p className="muted">No lessons yet. Add the syllabus and the app lists your lessons week by week.</p>
            <button className="btn primary" onClick={onImport}>
              Add syllabus
            </button>
          </>
        ) : (
          <>
            <ProgressBar course={course} />
            {p.next ? (
              <div className="next-lesson">
                <div>
                  <small className="muted">Next lesson{p.next.date ? ` · ${fmtDate(p.next.date)}` : ''}</small>
                  <strong>{p.next.title}</strong>
                </div>
                <button className="btn ghost" onClick={() => markDone(p.next!)}>
                  ✓ Mark as taught
                </button>
              </div>
            ) : (
              <p>All lessons taught. 🎉</p>
            )}
          </>
        )}
      </div>
      <div className="panel-card">
        <h3>Next class</h3>
        {nc ? (
          <p>
            <strong>{fmtWhen(nc.when)}</strong>
            <br />
            <span className="muted">{nc.label}</span>
          </p>
        ) : (
          <p className="muted">{course.meetings.length ? 'No more classes this term.' : 'Add class times in Schedule.'}</p>
        )}
      </div>
      <div className="panel-card">
        <h3>Homework due soon</h3>
        {dueSoon.length === 0 ? (
          <p className="muted">Nothing due in the next 2 weeks.</p>
        ) : (
          <ul className="plain">
            {dueSoon.map((h) => (
              <li key={h.id}>
                {h.title} <span className="tag">{fmtDate(h.due)}</span>
              </li>
            ))}
          </ul>
        )}
        <button className="link" onClick={() => onTab('Homework')}>
          All homework →
        </button>
      </div>
      <div className="panel-card">
        <h3>Coming up</h3>
        {upcoming.length === 0 ? (
          <p className="muted">No exams or quizzes added.</p>
        ) : (
          <ul className="plain">
            {upcoming.map((e) => (
              <li key={e.id}>
                {e.title} <span className="tag">{fmtDate(e.date)}</span>
              </li>
            ))}
          </ul>
        )}
        <button className="link" onClick={() => onTab('Schedule')}>
          Schedule →
        </button>
      </div>
    </div>
  )
}

function Lessons({ course, update, onImport }: { course: Course; update: Upd; onImport: () => void }) {
  const [title, setTitle] = useState('')
  const set = (id: string, patch: Partial<Lesson>) => update({ lessons: course.lessons.map((l) => (l.id === id ? { ...l, ...patch } : l)) })
  const move = (i: number, d: number) => {
    const ls = [...course.lessons]
    const j = i + d
    if (j < 0 || j >= ls.length) return
    ;[ls[i], ls[j]] = [ls[j], ls[i]]
    update({ lessons: ls })
  }
  const add = () => {
    if (!title.trim()) return
    update({ lessons: [...course.lessons, { id: newId(), week: null, date: null, title: title.trim(), notes: '', done: false }] })
    setTitle('')
  }
  const now = today()
  return (
    <div>
      <div className="toolbar">
        <button className="btn ghost" onClick={onImport}>
          Add syllabus
        </button>
        {course.lessons.length > 0 && (
          <button
            className="btn ghost"
            onClick={() => update(autoDateLessons({ ...course, lessons: course.lessons.map((l) => ({ ...l, date: null })) }))}
            title="Spread the lessons over your class days"
          >
            Re-date lessons from class times
          </button>
        )}
      </div>
      {course.lessons.length === 0 && <p className="muted">No lessons yet. Add the syllabus, or type lessons below.</p>}
      <ol className="lesson-list">
        {course.lessons.map((l, i) => (
          <li key={l.id} className={(l.done ? 'done ' : '') + (!l.done && l.date && l.date < now ? 'late' : '')}>
            <input type="checkbox" checked={l.done} onChange={(e) => set(l.id, { done: e.target.checked })} aria-label="Taught" />
            <input type="date" className="lesson-date" value={l.date ?? ''} onChange={(e) => set(l.id, { date: e.target.value || null })} />
            <input className="lesson-title" value={l.title} onChange={(e) => set(l.id, { title: e.target.value })} />
            <span className="row-actions">
              <button className="icon-btn" onClick={() => move(i, -1)} aria-label="Move up">
                ↑
              </button>
              <button className="icon-btn" onClick={() => move(i, 1)} aria-label="Move down">
                ↓
              </button>
              <button className="icon-btn" onClick={() => update({ lessons: course.lessons.filter((x) => x.id !== l.id) })} aria-label="Delete">
                ×
              </button>
            </span>
          </li>
        ))}
      </ol>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a lesson, e.g. 7.2 Trigonometric integrals" />
        <button className="btn primary" disabled={!title.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}

const KINDS: [EventKind, string][] = [
  ['exam', 'Exam'],
  ['quiz', 'Quiz'],
  ['holiday', 'No class / holiday'],
  ['other', 'Other'],
]

function Schedule({ course, update, onEdit }: { course: Course; update: Upd; onEdit: () => void }) {
  const [ev, setEv] = useState<Omit<CourseEvent, 'id'>>({ date: today(), title: '', kind: 'exam' })
  const dates = classDates(course)
  const now = today()
  const events = [...course.events].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div className="schedule">
      <div className="panel-card">
        <h3>Weekly classes</h3>
        {course.meetings.length === 0 ? (
          <p className="muted">No class times yet.</p>
        ) : (
          <ul className="plain">
            {course.meetings.map((m) => (
              <li key={m.day}>
                <strong>{DAYS_LONG[m.day]}</strong> {m.start}–{m.end}
                {m.room && <span className="muted"> · {m.room}</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">
          {dates.length} classes this term, {dates.filter((d) => d < now).length} done.
        </p>
        <button className="btn ghost" onClick={onEdit}>
          Edit class times
        </button>
      </div>
      <div className="panel-card">
        <h3>Exams, quizzes and days off</h3>
        {events.length === 0 && <p className="muted">Nothing added yet.</p>}
        <ul className="plain events">
          {events.map((e) => (
            <li key={e.id} className={e.date < now ? 'past' : ''}>
              <span className={'tag kind-' + e.kind}>{KINDS.find((k) => k[0] === e.kind)?.[1]}</span> {e.title} <span className="muted">· {fmtDate(e.date)}</span>
              <button className="icon-btn" onClick={() => update({ events: course.events.filter((x) => x.id !== e.id) })} aria-label="Delete">
                ×
              </button>
            </li>
          ))}
        </ul>
        <form
          className="add-row wrap"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ev.title.trim()) return
            update({ events: [...course.events, { ...ev, title: ev.title.trim(), id: newId() }] })
            setEv({ ...ev, title: '' })
          }}
        >
          <select value={ev.kind} onChange={(e) => setEv({ ...ev, kind: e.target.value as EventKind })}>
            {KINDS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <input type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} />
          <input value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} placeholder="e.g. Midterm 1" />
          <button className="btn primary" disabled={!ev.title.trim()}>
            Add
          </button>
        </form>
      </div>
    </div>
  )
}

const STATUS: [HomeworkStatus, string][] = [
  ['planned', 'Planned'],
  ['assigned', 'Assigned'],
  ['graded', 'Graded'],
]

function HomeworkTab({ course, update }: { course: Course; update: Upd }) {
  const [hw, setHw] = useState<{ title: string; due: string }>({ title: '', due: '' })
  const set = (id: string, patch: Partial<Homework>) => update({ homework: course.homework.map((h) => (h.id === id ? { ...h, ...patch } : h)) })
  const list = [...course.homework].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))
  const now = today()
  return (
    <div>
      {list.length === 0 && <p className="muted">No homework yet.</p>}
      <ul className="hw-list">
        {list.map((h) => (
          <li key={h.id} className={h.status === 'graded' ? 'done' : h.due && h.due < now ? 'late' : ''}>
            <input className="lesson-title" value={h.title} onChange={(e) => set(h.id, { title: e.target.value })} />
            <input type="date" value={h.due ?? ''} onChange={(e) => set(h.id, { due: e.target.value || null })} aria-label="Due date" />
            <select value={h.status} onChange={(e) => set(h.id, { status: e.target.value as HomeworkStatus })}>
              {STATUS.map(([s, l]) => (
                <option key={s} value={s}>
                  {l}
                </option>
              ))}
            </select>
            <button className="icon-btn" onClick={() => update({ homework: course.homework.filter((x) => x.id !== h.id) })} aria-label="Delete">
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="add-row wrap"
        onSubmit={(e) => {
          e.preventDefault()
          if (!hw.title.trim()) return
          update({ homework: [...course.homework, { id: newId(), title: hw.title.trim(), due: hw.due || null, notes: '', status: 'planned' }] })
          setHw({ title: '', due: '' })
        }}
      >
        <input value={hw.title} onChange={(e) => setHw({ ...hw, title: e.target.value })} placeholder="e.g. HW 3: Section 7.2 #1–15 odd" />
        <input type="date" value={hw.due} onChange={(e) => setHw({ ...hw, due: e.target.value })} aria-label="Due date" />
        <button className="btn primary" disabled={!hw.title.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}

const MKINDS: [MaterialKind, string][] = [
  ['syllabus', 'Syllabus'],
  ['textbook', 'Textbook'],
  ['other', 'Other'],
]

function Materials({ course, update }: { course: Course; update: Upd }) {
  const [kind, setKind] = useState<MaterialKind>('textbook')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')

  const addFile = async (file: File) => {
    setErr('')
    try {
      const fileId = newId()
      await putFile(fileId, file)
      update({ materials: [...course.materials, { id: newId(), kind, title: title.trim() || file.name.replace(/\.[^.]+$/, ''), url: '', fileId, fileName: file.name, size: file.size }] })
      setTitle('')
    } catch (e) {
      setErr('Could not save the file on this device: ' + (e as Error).message)
    }
  }
  const remove = async (id: string) => {
    const m = course.materials.find((x) => x.id === id)
    update({ materials: course.materials.filter((x) => x.id !== id) })
    if (m?.fileId) setTimeout(() => !fileInUse(m.fileId!) && deleteFile(m.fileId!).catch(() => {}), 0)
  }

  return (
    <div>
      {MKINDS.map(([k, label]) => {
        const items = course.materials.filter((m) => m.kind === k)
        if (items.length === 0) return null
        return (
          <div key={k} className="group">
            <h3 className="group-title">{label}</h3>
            <ul className="materials">
              {items.map((m) => (
                <li key={m.id}>
                  <span className="mat-icon">{m.fileId ? '▤' : m.url ? '↗' : '✎'}</span>
                  <span className="mat-title">
                    {m.title}
                    {m.fileId && <small className="muted"> · {m.fileName} · {formatSize(m.size)}</small>}
                  </span>
                  {m.fileId && (
                    <button className="btn ghost sm" onClick={() => openFile(m.fileId!, m.fileName).catch((e) => setErr(e.message))}>
                      Open
                    </button>
                  )}
                  {m.url && (
                    <a className="btn ghost sm" href={m.url} target="_blank" rel="noreferrer">
                      Open
                    </a>
                  )}
                  <button className="icon-btn" onClick={() => remove(m.id)} aria-label="Delete">
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      {course.materials.length === 0 && <p className="muted">No materials yet. Add the syllabus, the textbook (file or link), slides, and so on.</p>}

      <div className="panel-card add-material">
        <h3>Add material</h3>
        <div className="row">
          <label>
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value as MaterialKind)}>
              {MKINDS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="grow">
            Title <span className="opt">(optional for files)</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Stewart, Calculus, 9th ed." />
          </label>
        </div>
        <div className="row">
          <label className="drop grow">
            <input type="file" onChange={(e) => e.target.files?.[0] && addFile(e.target.files[0])} />
            <span>Upload a file</span>
          </label>
        </div>
        <form
          className="add-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (!url.trim()) return
            const u = /^https?:\/\//.test(url.trim()) ? url.trim() : 'https://' + url.trim()
            update({ materials: [...course.materials, { id: newId(), kind, title: title.trim() || u, url: u, fileId: null, fileName: '', size: 0 }] })
            setUrl('')
            setTitle('')
          }}
        >
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="…or paste a link" />
          <button className="btn primary" disabled={!url.trim()}>
            Add link
          </button>
        </form>
        <p className="hint small">Files are kept on this device. For large textbooks, a link works best for now.</p>
        {err && <p className="status err">{err}</p>}
      </div>
    </div>
  )
}
