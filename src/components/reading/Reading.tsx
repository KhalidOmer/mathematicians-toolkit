import { useEffect, useState } from 'react'
import type { Profile, ReadingItem, ReadingNote } from '../../types'
import { getList, newId, upsert, useList } from '../../store'
import { go } from '../../useHashRoute'
import { fmtDate } from '../../schedule'
import { MathText } from '../Math'
import { kindIcon, kindLabel, pick, readingDay, refreshDay, startTimer, stopTimer, unpick, useDay, useTimer, type Candidate, type Source } from '../../reading'
import { ReadingList, Notes, Week } from './ReadingExtras'
import PageIcon from '../PageIcon'

const TABS = [
  ['', 'Today'],
  ['list', 'Reading list'],
  ['notes', 'Notes'],
  ['week', 'This week'],
] as const

const SOURCE: Record<Source, string> = {
  continue: 'Continue',
  list: 'From your list',
  'to-read': 'Your "to read"',
  paper: 'New for you',
  ai: 'AI suggestion',
  browse: 'Browse',
}

export default function Reading({ profile, sub }: { profile: Profile; sub: string }) {
  const tab = TABS.some(([k]) => k === sub) ? sub : ''
  return (
    <section>
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon"><PageIcon page="reading" size={20} /></span>
          <h1>Today's reading</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go('reading', k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === '' && <Today profile={profile} />}
      {tab === 'list' && <ReadingList profile={profile} />}
      {tab === 'notes' && <Notes profile={profile} />}
      {tab === 'week' && <Week profile={profile} />}
    </section>
  )
}

// ---------- Today ----------

function Today({ profile }: { profile: Profile }) {
  const day = useDay(profile)
  const items = useList('readingItems', profile.id)
  const [busy, setBusy] = useState(false)
  const picked = day?.picked ? items.find((i) => i.id === day.picked) : undefined

  const refresh = async (keepPick = true) => {
    setBusy(true)
    try {
      await refreshDay(profile, keepPick)
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!day) refresh()
  }, [day === null, profile.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (picked) return <ReadingView profile={profile} item={picked} />

  if (!day || busy)
    return (
      <div className="reading">
        <span className="spinner" />
        <p>Finding today's reading…</p>
      </div>
    )

  return (
    <div>
      <p className="muted">
        Three suggestions for your {profile.readingMinutes} minutes today. Pick one.
      </p>
      <div className="pick-grid">
        {day.candidates.map((c) => (
          <SuggestionCard key={c.key} c={c} onPick={() => pick(profile, c)} />
        ))}
      </div>
      <div className="toolbar" style={{ marginTop: 14 }}>
        <button className="btn ghost sm" onClick={() => refresh(false)}>
          Other suggestions
        </button>
        <button className="btn ghost sm" onClick={() => go('reading', 'list')}>
          Choose from my reading list
        </button>
      </div>
      <p className="hint small">
        Suggestions mix what you were reading, your reading list and "to read" papers, a well-cited open-access paper in your interests, and (with AI on) a chapter, article or
        lecture. New suggestions arrive each day at {profile.digestTime || '07:00'}.
      </p>
    </div>
  )
}

function SuggestionCard({ c, onPick }: { c: Candidate; onPick: () => void }) {
  return (
    <article className="panel-card sugg">
      <div className="paper-meta">
        <span className={'tag' + (c.source === 'continue' ? ' kind-exam' : c.source === 'ai' ? ' kind-quiz' : '')}>{SOURCE[c.source]}</span>
        <span className="muted small">
          {kindIcon(c.kind)} {kindLabel(c.kind)}
          {c.minutes ? ` · ~${c.minutes} min` : ''}
        </span>
      </div>
      <h3>
        <MathText text={c.title} />
      </h3>
      {c.by && <p className="muted small">{c.by}</p>}
      {c.why && <p className="small">{c.why}</p>}
      {c.source === 'ai' && <p className="muted small">AI suggestion: check the link before reading.</p>}
      <div className="paper-actions" style={{ marginTop: 'auto' }}>
        {c.url && (
          <a className="btn ghost sm" href={c.url} target="_blank" rel="noreferrer">
            Open ↗
          </a>
        )}
        <span className="spacer" />
        <button className="btn primary sm" onClick={onPick}>
          {c.source === 'continue' ? 'Continue' : 'Read this'}
        </button>
      </div>
    </article>
  )
}

// ---------- reading view ----------

function useNow(on: boolean) {
  const [, set] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => set((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [on])
  return Date.now()
}

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function NoteEditor({ note, onChange, placeholder }: { note: string; onChange: (s: string) => void; placeholder?: string }) {
  const [preview, setPreview] = useState(false)
  return (
    <div className="note-editor">
      <div className="seg">
        <button className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>
          Write
        </button>
        <button className={preview ? 'on' : ''} onClick={() => setPreview(true)}>
          Preview
        </button>
      </div>
      {preview ? (
        <div className="preview note-preview">
          {note.trim() ? note.split(/\n{2,}/).map((p, i) => <p key={i}><MathText text={p} /></p>) : <p className="muted">Nothing written yet.</p>}
        </div>
      ) : (
        <textarea
          className="code note-body"
          value={note}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? 'What did you understand? Use $…$ for math, $$…$$ for displayed math.'}
          spellCheck={false}
        />
      )}
    </div>
  )
}

function ReadingView({ profile, item }: { profile: Profile; item: ReadingItem }) {
  const date = readingDay(profile)
  const timer = useTimer(profile.id)
  const running = timer?.itemId === item.id
  const now = useNow(running)
  const log = useList('readingLog', profile.id).find((l) => l.id === date)
  const notes = useList('readingNotes', profile.id).filter((n) => n.itemId === item.id)
  const todayNote = notes.find((n) => n.date === date)
  const older = notes.filter((n) => n.date !== date).sort((a, b) => b.date.localeCompare(a.date))
  const [bookmark, setBookmark] = useState(item.bookmark)
  const [progress, setProgress] = useState(item.progress)
  const [savedMsg, setSavedMsg] = useState(false)

  const minutes = (log?.minutes ?? 0) + (running ? (now - timer!.start) / 60000 : 0)
  const pct = Math.min(100, (minutes / profile.readingMinutes) * 100)

  const writeNote = (body: string) => {
    const n: ReadingNote = todayNote
      ? { ...todayNote, body, updatedAt: new Date().toISOString() }
      : { id: newId(), profileId: profile.id, itemId: item.id, date, body, updatedAt: new Date().toISOString() }
    upsert('readingNotes', n)
  }
  const saveBookmark = () => {
    upsert('readingItems', { ...item, bookmark: bookmark.trim(), progress, bookmarkAt: new Date().toISOString() })
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 1800)
  }
  const finish = () => {
    if (running) stopTimer(profile)
    upsert('readingItems', { ...item, bookmark: bookmark.trim(), progress: 100, status: 'done', finishedAt: new Date().toISOString(), bookmarkAt: new Date().toISOString() })
    if (item.paperId) {
      const p = getList('papers', profile.id).find((x) => x.id === item.paperId)
      if (p) upsert('papers', { ...p, status: 'read' })
    }
  }

  return (
    <div className="rv">
      <div className="panel-card rv-head">
        <div className="paper-meta">
          <span className="tag">{kindLabel(item.kind)}</span>
          {item.status === 'done' && <span className="tag kind-holiday">Finished ✓</span>}
          {item.minutes ? <span className="muted small">~{item.minutes} min</span> : null}
        </div>
        <h2>
          <MathText text={item.title} />
        </h2>
        {item.by && <p className="muted">{item.by}</p>}
        {item.bookmark && item.bookmarkAt && (
          <p className="rv-resume">
            🔖 You stopped at <strong>{item.bookmark}</strong> ({fmtDate(item.bookmarkAt.slice(0, 10), { day: 'numeric', month: 'short' })}
            {item.progress ? `, ${item.progress}% through` : ''})
          </p>
        )}
        <div className="paper-actions">
          {item.url && (
            <a className="btn primary sm" href={item.url} target="_blank" rel="noreferrer">
              Open ↗
            </a>
          )}
          <span className="spacer" />
          <button className="btn ghost sm" onClick={() => (running && stopTimer(profile), unpick(profile))}>
            Change today's pick
          </button>
        </div>
      </div>

      <div className="rv-grid">
        <div className="panel-card">
          <h3>Time today</h3>
          <div className="rv-time">
            <b>{running ? mmss(minutes * 60000) : `${Math.round(minutes)} min`}</b>
            <span className="muted small">of {profile.readingMinutes} min</span>
          </div>
          <div className="bar">
            <span style={{ width: `${pct}%` }} />
          </div>
          {item.status !== 'done' &&
            (running ? (
              <button className="btn ghost" onClick={() => stopTimer(profile)}>
                ⏸ Pause
              </button>
            ) : (
              <button className="btn primary" onClick={() => startTimer(profile, item.id)}>
                ▶ Start reading
              </button>
            ))}
          {pct >= 100 && <p className="small">Today's goal reached. 🎉</p>}
        </div>

        <div className="panel-card">
          <h3>I stopped here</h3>
          <input value={bookmark} onChange={(e) => setBookmark(e.target.value)} placeholder="e.g. p. 7, proof of Lemma 2.3 · or 14:32 in the video" aria-label="Bookmark" />
          <label className="small">
            How far through: <strong>{progress}%</strong>
            <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} />
          </label>
          <button className="btn ghost" onClick={saveBookmark}>
            {savedMsg ? 'Saved ✓' : '🔖 Save bookmark'}
          </button>
        </div>
      </div>

      <div className="panel-card">
        <h3>Notes for today</h3>
        <NoteEditor note={todayNote?.body ?? ''} onChange={writeNote} />
        {older.length > 0 && (
          <details className="older-notes">
            <summary>Earlier notes on this ({older.length})</summary>
            {older.map((n) => (
              <div key={n.id} className="note-old">
                <span className="muted small">{fmtDate(n.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                {n.body.split(/\n{2,}/).map((p, i) => (
                  <p key={i}>
                    <MathText text={p} />
                  </p>
                ))}
              </div>
            ))}
          </details>
        )}
      </div>

      <div className="toolbar">
        {item.status !== 'done' ? (
          <>
            <button className="btn primary" onClick={finish}>
              ✓ I finished it
            </button>
            <span className="muted small rv-tip">Not finished? Save a bookmark. It will be suggested again tomorrow.</span>
          </>
        ) : (
          <button className="btn ghost" onClick={() => unpick(profile)}>
            Pick something else to read
          </button>
        )}
      </div>
    </div>
  )
}
