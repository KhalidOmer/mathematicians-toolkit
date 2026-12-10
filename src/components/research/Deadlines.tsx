import { useState } from 'react'
import type { Deadline, DeadlineKind, Profile } from '../../types'
import { newId, removeItem, upsert, useList } from '../../store'
import { aiEnabled, askAI } from '../../ai'
import { daysBetween, fmtDate, today } from '../../schedule'
import { buildICS, downloadICS, googleAddLink } from '../../calendar'

export const KINDS: [DeadlineKind, string][] = [
  ['conference', 'Conference'],
  ['submission', 'Submission deadline'],
  ['grant', 'Grant'],
  ['review', 'Referee report'],
  ['other', 'Other'],
]

export const countdown = (date: string) => {
  const d = daysBetween(today(), date)
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d > 0 ? `in ${d} days` : `${-d} days ago`
}

const blank = (profileId: string): Deadline => ({
  id: newId(),
  profileId,
  title: '',
  kind: 'submission',
  date: today(),
  endDate: null,
  location: '',
  url: '',
  notes: '',
  done: false,
})

interface Suggestion {
  title: string
  date: string
  endDate: string | null
  location: string
  url: string
  deadline: string | null
}

export default function Deadlines({ profile }: { profile: Profile }) {
  const items = useList('deadlines', profile.id)
  const [draft, setDraft] = useState<Deadline | null>(null)
  const [showPast, setShowPast] = useState(false)
  const [sugs, setSugs] = useState<Suggestion[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const now = today()

  const upcoming = items.filter((d) => !d.done && (d.endDate ?? d.date) >= now).sort((a, b) => a.date.localeCompare(b.date))
  const past = items.filter((d) => d.done || (d.endDate ?? d.date) < now).sort((a, b) => b.date.localeCompare(a.date))

  const suggest = async () => {
    setBusy(true)
    setErr('')
    try {
      const raw = await askAI(
        profile.ai!,
        `List up to 8 upcoming (after ${now}) international conferences or workshops relevant to a mathematician working on: ${profile.researchInterests.join(', ') || profile.field}.
Reply with JSON only: {"items":[{"title":string,"date":"YYYY-MM-DD","endDate":"YYYY-MM-DD"|null,"location":string,"url":string,"deadline":"YYYY-MM-DD"|null}]}
Only include events you are confident exist; leave url empty if unsure.`,
      )
      const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
      setSugs((j.items ?? []).filter((s: Suggestion) => s.title && /^\d{4}-\d{2}-\d{2}$/.test(s.date)))
    } catch (e) {
      setErr((e as Error).message.startsWith('Unexpected') ? 'The AI reply could not be read. Try again.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const addSuggestion = (s: Suggestion) => {
    upsert('deadlines', { ...blank(profile.id), kind: 'conference', title: s.title, date: s.date, endDate: s.endDate, location: s.location, url: s.url, notes: 'Suggested by AI: check the dates on the website.' })
    if (s.deadline && s.deadline >= now)
      upsert('deadlines', { ...blank(profile.id), kind: 'submission', title: `${s.title}: submission deadline`, date: s.deadline, url: s.url, notes: 'Suggested by AI: check on the website.' })
    setSugs((x) => x?.filter((y) => y !== s) ?? null)
  }

  const Row = ({ d }: { d: Deadline }) => (
    <li className={'deadline' + (d.done ? ' done' : '')}>
      <div className="dl-date">
        <strong>{fmtDate(d.date, { day: 'numeric', month: 'short' })}</strong>
        <small>{fmtDate(d.date, { year: 'numeric' })}</small>
      </div>
      <div className="dl-body">
        <div>
          <span className={'tag kind-' + (d.kind === 'conference' ? 'holiday' : d.kind === 'submission' ? 'exam' : 'quiz')}>{KINDS.find((k) => k[0] === d.kind)?.[1]}</span>{' '}
          <strong>{d.title}</strong>
        </div>
        <small className="muted">
          {!d.done && d.date >= now && <b className={daysBetween(now, d.date) <= 7 ? 'behind' : ''}>{countdown(d.date)}</b>}
          {d.endDate && ` · until ${fmtDate(d.endDate, { day: 'numeric', month: 'short' })}`}
          {d.location && ` · ${d.location}`}
        </small>
        {d.notes && <small className="muted">{d.notes}</small>}
      </div>
      <div className="row-actions">
        {d.url && (
          <a className="btn ghost sm" href={d.url} target="_blank" rel="noreferrer">
            ↗
          </a>
        )}
        {d.kind !== 'conference' && (
          <button className="icon-btn" title={d.done ? 'Mark not done' : 'Mark done'} onClick={() => upsert('deadlines', { ...d, done: !d.done })}>
            ✓
          </button>
        )}
        {!d.done && d.date >= today() && (
          <a
            className="icon-btn"
            href={googleAddLink(`${KINDS.find((k) => k[0] === d.kind)?.[1] ?? ''}: ${d.title}`, d.date, d.kind === 'conference' ? d.endDate : null, [d.notes, d.url].filter(Boolean).join('\n'), d.location)}
            target="_blank"
            rel="noreferrer"
            title="Add to Google Calendar"
            aria-label="Add to Google Calendar"
          >
            📅
          </a>
        )}
        <button className="icon-btn" onClick={() => setDraft(d)} aria-label="Edit">
          ✎
        </button>
        <button className="icon-btn" onClick={() => removeItem('deadlines', d.id, profile.id)} aria-label="Delete">
          ×
        </button>
      </div>
    </li>
  )

  return (
    <div>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setDraft(blank(profile.id))}>
          + Add deadline or conference
        </button>
        {items.some((d) => !d.done) && (
          <button className="btn ghost" onClick={() => downloadICS(buildICS([], items), 'research deadlines')} title="For Google Calendar: Settings → Import">
            Export to calendar (.ics)
          </button>
        )}
        {aiEnabled(profile.ai) && (
          <button className="btn ghost" disabled={busy} onClick={suggest}>
            {busy ? 'Looking…' : 'Suggest conferences (AI)'}
          </button>
        )}
      </div>
      {err && <p className="status err">{err}</p>}

      {draft && (
        <form
          className="panel-card dl-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.title.trim()) return
            upsert('deadlines', { ...draft, title: draft.title.trim() })
            setDraft(null)
          }}
        >
          <div className="row">
            <label>
              Type
              <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as DeadlineKind })}>
                {KINDS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="grow">
              Title
              <input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Submit paper to J. Algebra" required />
            </label>
          </div>
          <div className="row">
            <label>
              {draft.kind === 'conference' ? 'From' : 'Date'}
              <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required />
            </label>
            {draft.kind === 'conference' && (
              <label>
                To
                <input type="date" value={draft.endDate ?? ''} onChange={(e) => setDraft({ ...draft, endDate: e.target.value || null })} />
              </label>
            )}
            <label className="grow">
              Place <span className="opt">(optional)</span>
              <input value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
            </label>
          </div>
          <label>
            Link <span className="opt">(optional)</span>
            <input value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://…" />
          </label>
          <label>
            Notes <span className="opt">(optional)</span>
            <input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </label>
          <div className="actions">
            <button type="button" className="btn ghost" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button className="btn primary" disabled={!draft.title.trim()}>
              Save
            </button>
          </div>
        </form>
      )}

      {sugs && (
        <div className="panel-card">
          <h3>Suggested conferences</h3>
          <p className="hint small">AI suggestions can be wrong or out of date. Check each website before relying on the dates.</p>
          {sugs.length === 0 && <p className="muted">No suggestions.</p>}
          <ul className="plain">
            {sugs.map((s, i) => (
              <li key={i} className="sug">
                <span>
                  <strong>{s.title}</strong>
                  <br />
                  <small className="muted">
                    {fmtDate(s.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                    {s.location && ` · ${s.location}`}
                    {s.deadline && ` · deadline ${fmtDate(s.deadline, { day: 'numeric', month: 'short' })}`}
                  </small>
                </span>
                <button className="btn ghost sm" onClick={() => addSuggestion(s)}>
                  Add
                </button>
              </li>
            ))}
          </ul>
          <button className="link" onClick={() => setSugs(null)}>
            Close
          </button>
        </div>
      )}

      <ul className="deadline-list">
        {upcoming.length === 0 && !draft && <li className="muted">Nothing coming up. Add submission deadlines, grant dates, referee reports and conferences.</li>}
        {upcoming.map((d) => (
          <Row key={d.id} d={d} />
        ))}
      </ul>
      {past.length > 0 && (
        <>
          <button className="link" onClick={() => setShowPast(!showPast)}>
            {showPast ? 'Hide' : 'Show'} past and done ({past.length})
          </button>
          {showPast && (
            <ul className="deadline-list past">
              {past.map((d) => (
                <Row key={d.id} d={d} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
