import { useEffect, useState } from 'react'
import type { Paper, PaperStatus, Profile, SavedPaper } from '../../types'
import { removeItem, upsert, useList } from '../../store'
import { aiEnabled } from '../../ai'
import { bibFile, bibtex, download, friendly, interestFeed, searchPapers, summarize } from '../../research'
import { fmtDate } from '../../schedule'
import { MathText } from '../Math'

const STATUS: [PaperStatus, string][] = [
  ['saved', 'Saved'],
  ['to-read', 'To read'],
  ['read', 'Read'],
]

export function PaperCard({ p, profile, saved }: { p: Paper; profile: Profile; saved?: SavedPaper }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [summary, setSummary] = useState(saved?.summary ?? '')
  const [copied, setCopied] = useState(false)
  const copyBib = async () => {
    await navigator.clipboard.writeText(bibtex(p))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const hasAI = aiEnabled(profile.ai)

  const save = (status: PaperStatus) => upsert('papers', { ...p, profileId: profile.id, status, savedAt: new Date().toISOString(), note: '', summary })

  const doSummary = async () => {
    setBusy(true)
    setErr('')
    try {
      const s = await summarize(profile.ai!, p, profile)
      setSummary(s)
      if (saved) upsert('papers', { ...saved, summary: s })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="paper">
      <div className="paper-meta">
        <span className={'tag' + (p.venue === 'arXiv' ? ' kind-quiz' : '')}>{p.venue || 'Article'}</span>
        {p.openAccess && <span className="tag kind-holiday">Open access</span>}
        <span className="muted small">{fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        {!!p.citedBy && <span className="muted small">· cited {p.citedBy}×</span>}
      </div>
      <a className="paper-title" href={p.url} target="_blank" rel="noreferrer">
        <MathText text={p.title} />
      </a>
      <p className="paper-authors">{p.authors.join(', ') || 'Unknown authors'}</p>
      {summary && (
        <p className="paper-summary">
          <strong>AI summary:</strong> <MathText text={summary} />
        </p>
      )}
      {open && p.abstract && (
        <p className="paper-abstract">
          <MathText text={p.abstract} />
        </p>
      )}
      <div className="paper-actions">
        {p.abstract && (
          <button className="btn ghost sm" onClick={() => setOpen(!open)}>
            {open ? 'Hide abstract' : 'Abstract'}
          </button>
        )}
        {hasAI && !summary && (
          <button className="btn ghost sm" disabled={busy} onClick={doSummary}>
            {busy ? 'Summarizing…' : 'AI summary'}
          </button>
        )}
        <a className="btn ghost sm" href={p.url} target="_blank" rel="noreferrer">
          {p.openAccess ? 'Read ↗' : 'Open ↗'}
        </a>
        <button className="btn ghost sm" onClick={copyBib} title="Copy a BibTeX entry">
          {copied ? 'Copied ✓' : 'BibTeX'}
        </button>
        <span className="spacer" />
        {saved ? (
          <>
            <select value={saved.status} onChange={(e) => upsert('papers', { ...saved, status: e.target.value as PaperStatus })} aria-label="Status">
              {STATUS.map(([s, l]) => (
                <option key={s} value={s}>
                  {l}
                </option>
              ))}
            </select>
            <button className="icon-btn" onClick={() => removeItem('papers', saved.id, profile.id)} aria-label="Remove from saved">
              ×
            </button>
          </>
        ) : (
          <>
            <button className="btn ghost sm" onClick={() => save('to-read')}>
              + To read
            </button>
            <button className="btn primary sm" onClick={() => save('saved')}>
              Save
            </button>
          </>
        )}
      </div>
      {err && <p className="status err">{err}</p>}
    </article>
  )
}

export function Feed({ profile }: { profile: Profile }) {
  const saved = useList('papers', profile.id)
  const [groups, setGroups] = useState<{ topic: string; papers: Paper[] }[] | null>(null)
  const [err, setErr] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Paper[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [onlyArxiv, setOnlyArxiv] = useState(false)

  const load = (force = false) => {
    setErr('')
    setGroups(null)
    interestFeed(profile, force)
      .then(setGroups)
      .catch((e) => setErr(friendly(e)))
  }
  useEffect(() => load(), [profile.id, profile.researchInterests.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  const search = async () => {
    if (!query.trim()) return
    setBusy(true)
    setErr('')
    try {
      setResults(await searchPapers(query.trim(), 365, false, 20))
    } catch (e) {
      setErr(friendly(e))
    } finally {
      setBusy(false)
    }
  }

  const savedFor = (p: Paper) => saved.find((s) => s.id === p.id)
  const show = (ps: Paper[]) => (onlyArxiv ? ps.filter((p) => p.venue === 'arXiv') : ps)

  return (
    <div>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search papers from the last year, e.g. power graph of finite groups" />
        <button className="btn primary" disabled={busy || !query.trim()}>
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>
      <div className="toolbar feed-bar">
        <label className="check">
          <input type="checkbox" checked={onlyArxiv} onChange={(e) => setOnlyArxiv(e.target.checked)} /> arXiv preprints only
        </label>
        <span className="spacer" />
        {results ? (
          <button className="btn ghost sm" onClick={() => setResults(null)}>
            ← Back to my feed
          </button>
        ) : (
          <button className="btn ghost sm" onClick={() => load(true)}>
            Refresh
          </button>
        )}
      </div>
      {err && <p className="status err">{err}</p>}

      {results ? (
        <div className="paper-list">
          {show(results).length === 0 && <p className="muted">No papers found.</p>}
          {show(results).map((p) => (
            <PaperCard key={p.id} p={p} profile={profile} saved={savedFor(p)} />
          ))}
        </div>
      ) : groups === null ? (
        !err && (
          <div className="reading">
            <span className="spinner" />
            <p>Finding new papers in your interests…</p>
          </div>
        )
      ) : (
        groups.map((g) => (
          <div key={g.topic} className="group">
            <h3 className="group-title">{g.topic}</h3>
            <div className="paper-list">
              {show(g.papers).length === 0 && <p className="muted small">Nothing new in the last 3 months.</p>}
              {show(g.papers).map((p) => (
                <PaperCard key={p.id} p={p} profile={profile} saved={savedFor(p)} />
              ))}
            </div>
          </div>
        ))
      )}
      <p className="hint small">
        New papers from the last 3 months in your research interests (from Edit profile), via OpenAlex, which covers arXiv and the journals. Paywalled papers show the title,
        authors and a link.
      </p>
    </div>
  )
}

export function Saved({ profile }: { profile: Profile }) {
  const saved = useList('papers', profile.id)
  const [filter, setFilter] = useState<PaperStatus | 'all'>('all')
  const list = saved.filter((p) => filter === 'all' || p.status === filter).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  return (
    <div>
      <div className="choices">
        {(['all', ...STATUS.map((s) => s[0])] as (PaperStatus | 'all')[]).map((s) => (
          <button key={s} className={'choice' + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : STATUS.find((x) => x[0] === s)![1]} ({s === 'all' ? saved.length : saved.filter((p) => p.status === s).length})
          </button>
        ))}
        <span className="spacer" />
        {list.length > 0 && (
          <button className="btn ghost sm" onClick={() => download(bibFile(list), 'saved-papers.bib', 'application/x-bibtex')}>
            Export BibTeX (.bib)
          </button>
        )}
      </div>
      <div className="paper-list" style={{ marginTop: 14 }}>
        {list.length === 0 && <p className="muted">No papers here yet. Save papers from the feed.</p>}
        {list.map((p) => (
          <PaperCard key={p.id} p={p} profile={profile} saved={p} />
        ))}
      </div>
    </div>
  )
}
