import { useState } from 'react'
import type { Profile, Submission, SubmissionStatus } from '../../types'
import { newId, removeItem, upsert, useList } from '../../store'
import { daysBetween, fmtDate, today } from '../../schedule'

export const SUB_STATUS: [SubmissionStatus, string][] = [
  ['drafting', 'Drafting'],
  ['submitted', 'Submitted'],
  ['under-review', 'Under review'],
  ['revision', 'Revision requested'],
  ['accepted', 'Accepted'],
  ['published', 'Published'],
  ['rejected', 'Rejected'],
]
const label = (s: SubmissionStatus) => SUB_STATUS.find((x) => x[0] === s)![1]
const ACTIVE: SubmissionStatus[] = ['drafting', 'submitted', 'under-review', 'revision', 'accepted']
const TAG: Record<SubmissionStatus, string> = {
  drafting: '',
  submitted: 'kind-quiz',
  'under-review': 'kind-quiz',
  revision: 'kind-exam',
  accepted: 'kind-holiday',
  published: 'kind-holiday',
  rejected: '',
}

const blank = (profileId: string): Submission => ({
  id: newId(),
  profileId,
  title: '',
  journal: '',
  coauthors: '',
  status: 'drafting',
  submittedOn: null,
  url: '',
  notes: '',
  history: [],
})

function Form({ s, onDone }: { s: Submission; onDone: () => void }) {
  const [d, setD] = useState(s)
  const save = () => {
    let x = d
    const prev = s.history.at(-1)?.status
    if (prev !== d.status) x = { ...x, history: [...d.history, { status: d.status, date: today() }] }
    if (!x.submittedOn && d.status !== 'drafting') x = { ...x, submittedOn: today() }
    upsert('submissions', x)
    onDone()
  }
  return (
    <form
      className="panel-card dl-form"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <label>
        Paper title
        <input autoFocus value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="e.g. On the unit graph of Gaussian integers" required />
      </label>
      <div className="row">
        <label>
          Journal
          <input value={d.journal} onChange={(e) => setD({ ...d, journal: e.target.value })} placeholder="e.g. Journal of Algebra" />
        </label>
        <label>
          Status
          <select value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as SubmissionStatus })}>
            {SUB_STATUS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Submitted on
          <input type="date" value={d.submittedOn ?? ''} onChange={(e) => setD({ ...d, submittedOn: e.target.value || null })} />
        </label>
      </div>
      <div className="row">
        <label>
          Co-authors
          <input value={d.coauthors} onChange={(e) => setD({ ...d, coauthors: e.target.value })} placeholder="Names" />
        </label>
        <label>
          Link (journal system, arXiv)
          <input value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} placeholder="https://…" />
        </label>
      </div>
      <label>
        Notes
        <textarea rows={3} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="Manuscript number, editor, referee comments…" />
      </label>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn primary" disabled={!d.title.trim()}>
          Save
        </button>
      </div>
    </form>
  )
}

function waiting(s: Submission): string {
  const days = (from: string | null | undefined) => (from ? daysBetween(from, today()) : null)
  const n = (d: number) => (d < 1 ? 'today' : `${d} day${d === 1 ? '' : 's'} ago`)
  if (s.status === 'submitted' || s.status === 'under-review') {
    const d = days(s.submittedOn)
    return d === null ? '' : `Submitted ${n(d)}${d >= 1 ? ` (${Math.round(d / 7)} weeks with the journal)` : ''}`
  }
  if (s.status === 'revision') {
    const d = days(s.history.at(-1)?.date)
    return d === null ? '' : `Revision requested ${n(d)}`
  }
  return ''
}

export default function Submissions({ profile }: { profile: Profile }) {
  const all = useList('submissions', profile.id)
  const [edit, setEdit] = useState<Submission | null>(null)
  const [showDone, setShowDone] = useState(false)
  const order = (s: Submission) => ACTIVE.indexOf(s.status)
  const active = all.filter((s) => ACTIVE.includes(s.status)).sort((a, b) => order(b) - order(a) || (a.submittedOn ?? '').localeCompare(b.submittedOn ?? ''))
  const done = all.filter((s) => !ACTIVE.includes(s.status))

  const move = (s: Submission, status: SubmissionStatus) =>
    upsert('submissions', { ...s, status, submittedOn: s.submittedOn ?? (status !== 'drafting' ? today() : null), history: [...s.history, { status, date: today() }] })

  const card = (s: Submission) => (
    <li key={s.id} className="deadline sub">
      <div className="dl-body">
        <div className="paper-meta">
          <span className={'tag ' + TAG[s.status]}>{label(s.status)}</span>
          {s.journal && <span className="muted small">{s.journal}</span>}
        </div>
        <strong>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}</strong>
        {s.coauthors && <span className="muted small">with {s.coauthors}</span>}
        {waiting(s) && <span className="small">{waiting(s)}</span>}
        {s.notes && <span className="muted small">{s.notes}</span>}
        {s.history.length > 1 && (
          <details className="small">
            <summary>History</summary>
            <ul className="plain-list">
              {s.history.map((h, i) => (
                <li key={i}>
                  {fmtDate(h.date, { day: 'numeric', month: 'short', year: 'numeric' })}: {label(h.status)}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="row-actions sub-actions">
        <select value={s.status} onChange={(e) => move(s, e.target.value as SubmissionStatus)} aria-label="Change status">
          {SUB_STATUS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <button className="icon-btn" onClick={() => setEdit(s)} aria-label="Edit">
          ✎
        </button>
        <button className="icon-btn" onClick={() => removeItem('submissions', s.id, profile.id)} aria-label="Delete">
          ×
        </button>
      </div>
    </li>
  )

  return (
    <div>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setEdit(blank(profile.id))}>
          + Add paper
        </button>
      </div>
      {edit && <Form key={edit.id} s={edit} onDone={() => setEdit(null)} />}
      {all.length === 0 && !edit && <p className="muted">Track each paper from draft to publication: journal, status, and how long it has been with the referees.</p>}
      <ul className="deadline-list">{active.map(card)}</ul>
      {done.length > 0 && (
        <>
          <button className="link" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Hide' : 'Show'} published and rejected ({done.length})
          </button>
          {showDone && <ul className="deadline-list past">{done.map(card)}</ul>}
        </>
      )}
    </div>
  )
}
