import { useState } from 'react'
import type { Profile, ReadingItem, ReadingKind, ReadingNote } from '../../types'
import { removeItem, upsert, useList } from '../../store'
import { go } from '../../useHashRoute'
import { aiEnabled } from '../../ai'
import { fmtDate } from '../../schedule'
import { downloadTex, openInOverleaf } from '../../latexDocs'
import { MathText } from '../Math'
import { KINDS, blankItem, kindIcon, kindLabel, readToday, streak, weekDays, weekSummaryAI } from '../../reading'

// ---------- Reading list ----------

function AddForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [d, setD] = useState<ReadingItem>(() => blankItem(profile.id))
  return (
    <form
      className="panel-card dl-form"
      onSubmit={(e) => {
        e.preventDefault()
        upsert('readingItems', { ...d, title: d.title.trim(), url: d.url.trim() })
        onDone()
      }}
    >
      <label>
        Title
        <input autoFocus value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="e.g. Godsil & Royle, Algebraic Graph Theory, Ch. 3" required />
      </label>
      <div className="row">
        <label>
          Type
          <select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as ReadingKind })}>
            {KINDS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          By
          <input value={d.by} onChange={(e) => setD({ ...d, by: e.target.value })} placeholder="Author, book or channel" />
        </label>
        <label>
          Length (min)
          <input type="number" min={1} value={d.minutes ?? ''} onChange={(e) => setD({ ...d, minutes: e.target.value ? Number(e.target.value) : null })} placeholder="optional" />
        </label>
      </div>
      <label>
        Link (optional)
        <input value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} placeholder="https://…" />
      </label>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn primary" disabled={!d.title.trim()}>
          Add to list
        </button>
      </div>
    </form>
  )
}

function Row({ profile, item }: { profile: Profile; item: ReadingItem }) {
  return (
    <li className="deadline">
      <div className="dl-date rl-icon" aria-hidden>
        {kindIcon(item.kind)}
      </div>
      <div className="dl-body">
        <strong>
          {item.url ? (
            <a href={item.url} target="_blank" rel="noreferrer">
              <MathText text={item.title} />
            </a>
          ) : (
            <MathText text={item.title} />
          )}
        </strong>
        <span className="muted small">{[kindLabel(item.kind), item.by, item.minutes && `~${item.minutes} min`].filter(Boolean).join(' · ')}</span>
        {item.status === 'reading' && item.bookmark && (
          <span className="small">
            🔖 {item.bookmark}
            {item.progress ? ` · ${item.progress}%` : ''}
          </span>
        )}
        {item.status === 'done' && item.finishedAt && <span className="muted small">Finished {fmtDate(item.finishedAt.slice(0, 10), { day: 'numeric', month: 'short' })}</span>}
      </div>
      <div className="row-actions sub-actions">
        {item.status !== 'done' && (
          <button className="btn ghost sm" onClick={() => (readToday(profile, item), go('reading'))}>
            Read today
          </button>
        )}
        <button className="icon-btn" onClick={() => removeItem('readingItems', item.id, profile.id)} aria-label="Remove">
          ×
        </button>
      </div>
    </li>
  )
}

export function ReadingList({ profile }: { profile: Profile }) {
  const items = useList('readingItems', profile.id)
  const papers = useList('papers', profile.id)
  const [adding, setAdding] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const reading = items.filter((i) => i.status === 'reading')
  const queued = items.filter((i) => i.status === 'queued').sort((a, b) => a.addedAt.localeCompare(b.addedAt))
  const done = items.filter((i) => i.status === 'done').sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))
  const toRead = papers.filter((p) => p.status === 'to-read' && !items.some((i) => i.paperId === p.id))

  return (
    <div>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setAdding(true)}>
          + Add something to read
        </button>
      </div>
      {adding && <AddForm profile={profile} onDone={() => setAdding(false)} />}
      {items.length === 0 && toRead.length === 0 && !adding && <p className="muted">Add papers, book chapters, blog posts or videos you want to get to. They show up in your daily suggestions.</p>}
      {reading.length > 0 && (
        <>
          <h3 className="group-title">In progress</h3>
          <ul className="deadline-list">{reading.map((i) => <Row key={i.id} profile={profile} item={i} />)}</ul>
        </>
      )}
      {queued.length > 0 && (
        <>
          <h3 className="group-title">Up next</h3>
          <ul className="deadline-list">{queued.map((i) => <Row key={i.id} profile={profile} item={i} />)}</ul>
        </>
      )}
      {toRead.length > 0 && (
        <>
          <h3 className="group-title">From My research: "to read" papers</h3>
          <ul className="deadline-list">
            {toRead.map((p) => (
              <li key={p.id} className="deadline">
                <div className="dl-date rl-icon" aria-hidden>
                  📄
                </div>
                <div className="dl-body">
                  <strong>
                    <a href={p.url} target="_blank" rel="noreferrer">
                      <MathText text={p.title} />
                    </a>
                  </strong>
                  <span className="muted small">{p.authors.slice(0, 4).join(', ')}</span>
                </div>
                <div className="row-actions sub-actions">
                  <button
                    className="btn ghost sm"
                    onClick={() => upsert('readingItems', blankItem(profile.id, { title: p.title, url: p.url, kind: 'paper', by: p.authors.slice(0, 4).join(', '), paperId: p.id }))}
                  >
                    + Add to list
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {done.length > 0 && (
        <>
          <button className="link" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Hide' : 'Show'} finished ({done.length})
          </button>
          {showDone && <ul className="deadline-list past">{done.map((i) => <Row key={i.id} profile={profile} item={i} />)}</ul>}
        </>
      )}
    </div>
  )
}

// ---------- Notes ----------

const texBody = (s: string) => s.replace(/\$\$([\s\S]*?)\$\$/g, '\\[$1\\]')
const texEsc = (t: string) => t.replace(/([&%#_])/g, '\\$1')

function notesTex(title: string, notes: ReadingNote[], items: ReadingItem[]) {
  const byItem = new Map<string, ReadingNote[]>()
  for (const n of notes) byItem.set(n.itemId, [...(byItem.get(n.itemId) ?? []), n])
  const parts = [...byItem].map(([id, ns]) => {
    const it = items.find((i) => i.id === id)
    const head = `\\section*{${texEsc(it?.title ?? 'Reading')}}${it?.by ? `\n\\noindent\\textit{${texEsc(it.by)}}\\par` : ''}`
    return head + '\n' + ns.sort((a, b) => a.date.localeCompare(b.date)).map((n) => `\\subsection*{${fmtDate(n.date, { day: 'numeric', month: 'long', year: 'numeric' })}}\n${texBody(n.body)}`).join('\n\n')
  })
  return `\\documentclass[11pt]{article}
\\usepackage{amsmath,amssymb,amsthm}
\\usepackage[margin=2.5cm]{geometry}
\\title{${texEsc(title)}}
\\date{}
\\begin{document}
\\maketitle
${parts.join('\n\n')}
\\end{document}
`
}

function NoteCards({ notes, items }: { notes: ReadingNote[]; items: ReadingItem[] }) {
  return (
    <div className="note-list">
      {notes.map((n) => {
        const it = items.find((i) => i.id === n.itemId)
        return (
          <article key={n.id} className="note-card">
            <div className="paper-meta">
              <span className="muted small">{fmtDate(n.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
              {it && <span className="tag">{kindLabel(it.kind)}</span>}
            </div>
            <h4>
              <MathText text={it?.title ?? 'Reading'} />
            </h4>
            {n.body.split(/\n{2,}/).map((p, i) => (
              <p key={i}>
                <MathText text={p} />
              </p>
            ))}
          </article>
        )
      })}
    </div>
  )
}

export function Notes({ profile }: { profile: Profile }) {
  const notes = useList('readingNotes', profile.id).filter((n) => n.body.trim())
  const items = useList('readingItems', profile.id)
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const shown = notes
    .filter((n) => !needle || n.body.toLowerCase().includes(needle) || (items.find((i) => i.id === n.itemId)?.title ?? '').toLowerCase().includes(needle))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
  const title = needle ? `Reading notes: ${q.trim()}` : 'Reading notes'

  return (
    <div>
      <div className="toolbar no-print">
        <input className="grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes and titles" aria-label="Search notes" />
        {shown.length > 0 && (
          <>
            <button className="btn ghost sm" onClick={() => window.print()}>
              PDF / Print
            </button>
            <button className="btn ghost sm" onClick={() => downloadTex(notesTex(title, shown, items), title)}>
              .tex
            </button>
            <button className="btn ghost sm" onClick={() => openInOverleaf(notesTex(title, shown, items), title)}>
              Overleaf ↗
            </button>
          </>
        )}
      </div>
      <h2 className="print-only">{title}</h2>
      {notes.length === 0 && <p className="muted">Your reading notes will collect here, searchable and ready to export.</p>}
      {notes.length > 0 && shown.length === 0 && <p className="muted">No notes match "{q}".</p>}
      <NoteCards notes={shown} items={items} />
      <p className="hint small">"PDF / Print" opens the print dialog. Choose "Save as PDF" there. The export includes only the notes shown (use search to narrow).</p>
    </div>
  )
}

// ---------- This week ----------

export function Week({ profile }: { profile: Profile }) {
  const days = weekDays(profile)
  const logs = useList('readingLog', profile.id)
  const items = useList('readingItems', profile.id)
  const notes = useList('readingNotes', profile.id).filter((n) => days.includes(n.date) && n.body.trim())
  const [summary, setSummary] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const per = days.map((d) => logs.find((l) => l.date === d)?.minutes ?? 0)
  const total = Math.round(per.reduce((a, b) => a + b, 0))
  const daysRead = per.filter((m) => m >= 1).length
  const target = profile.readingMinutes
  const max = Math.max(target * 1.25, ...per)
  const finished = items.filter((i) => i.finishedAt && days.includes(i.finishedAt.slice(0, 10)))
  const touched = items.filter((i) => logs.some((l) => days.includes(l.date) && l.itemIds.includes(i.id)) || notes.some((n) => n.itemId === i.id))

  const summarize = async () => {
    setBusy(true)
    setErr('')
    try {
      const text = touched
        .map((i) => `## ${i.title} (${kindLabel(i.kind)}${i.by ? `, ${i.by}` : ''})\n${notes.filter((n) => n.itemId === i.id).map((n) => n.body).join('\n\n') || '(no notes)'}`)
        .join('\n\n')
      setSummary(await weekSummaryAI(profile, text || '(nothing read this week)'))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h2 className="print-only">Reading week: {fmtDate(days[0], { day: 'numeric', month: 'short' })} to {fmtDate(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}</h2>
      <div className="stats">
        <div>
          <b>{total}</b>
          <span>minutes read</span>
        </div>
        <div>
          <b>
            {daysRead}/7
          </b>
          <span>days</span>
        </div>
        <div>
          <b>{streak(profile, logs)}</b>
          <span>day streak</span>
        </div>
        <div>
          <b>{finished.length}</b>
          <span>finished</span>
        </div>
      </div>

      <div className="panel-card week-chart">
        <div className="bars" role="img" aria-label={`Minutes read per day, target ${target}`}>
          {days.map((d, i) => (
            <div key={d} className="bar-col">
              <span className="bar-val">{per[i] ? Math.round(per[i]) : ''}</span>
              <div className="bar-track">
                <div className={'bar-fill' + (per[i] >= target ? ' met' : '')} style={{ height: `${(per[i] / max) * 100}%` }} />
                <div className="bar-target" style={{ bottom: `${(target / max) * 100}%` }} />
              </div>
              <span className="bar-label">{fmtDate(d, { weekday: 'short' })}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Dashed line: your daily target of {target} min.</p>
      </div>

      <div className="toolbar no-print">
        {aiEnabled(profile.ai) && touched.length > 0 && (
          <button className="btn ghost sm" disabled={busy} onClick={summarize}>
            {busy ? 'Summarizing…' : summary ? 'Summarize again (AI)' : 'Summarize my week (AI)'}
          </button>
        )}
        <span className="spacer" />
        <button className="btn ghost sm" onClick={() => window.print()}>
          PDF / Print
        </button>
      </div>
      {err && <p className="status err">{err}</p>}
      {summary && (
        <div className="panel-card paper-summary">
          <h3>This week in your reading</h3>
          {summary.split(/\n{2,}/).map((p, i) => (
            <p key={i}>
              <MathText text={p} />
            </p>
          ))}
        </div>
      )}

      <h3 className="group-title">What you read</h3>
      {touched.length === 0 ? (
        <p className="muted">Nothing yet this week. Start with today's pick.</p>
      ) : (
        <ul className="plain-list week-items">
          {touched.map((i) => (
            <li key={i.id}>
              {kindIcon(i.kind)} <MathText text={i.title} />
              <span className="muted small">
                {i.status === 'done' ? ' · finished' : i.bookmark ? ` · stopped at ${i.bookmark}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      {notes.length > 0 && (
        <>
          <h3 className="group-title">Notes this week</h3>
          <NoteCards notes={[...notes].sort((a, b) => a.date.localeCompare(b.date))} items={items} />
        </>
      )}
    </div>
  )
}
