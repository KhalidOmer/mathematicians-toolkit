import { useEffect, useState } from 'react'
import { save } from '../../storage'
import type { Paper, Profile, Scholar } from '../../types'
import { removeItem, upsert, useList } from '../../store'
import { authorPapers, bibFile, download, findScholars, followedFeed, friendly, recentCitations, refreshScholar, type Citation } from '../../research'
import { PaperCard } from './Papers'
import { MathText } from '../Math'

/** Search OpenAlex authors by name or ORCID and pick one. */
function AuthorSearch({ profileId, me, onPick, hint }: { profileId: string; me: boolean; onPick: (s: Scholar) => void; hint: string }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [found, setFound] = useState<Scholar[] | null>(null)
  const search = async () => {
    setBusy(true)
    setErr('')
    try {
      setFound(await findScholars(q.trim(), profileId, me))
    } catch (e) {
      setErr(friendly(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) search()
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} aria-label="Author name or ORCID" />
        <button className="btn primary" disabled={busy || !q.trim()}>
          {busy ? 'Searching…' : 'Find'}
        </button>
      </form>
      {err && <p className="status err">{err}</p>}
      {found && (
        <ul className="sug">
          {found.length === 0 && <li className="muted">No authors found. Try the full name or an ORCID iD.</li>}
          {found.map((s) => (
            <li key={s.id}>
              <div className="grow">
                <strong>{s.name}</strong>
                <div className="muted small">
                  {[s.institution, `${s.works} works`, `${s.citations} citations`, s.orcid && `ORCID ${s.orcid}`].filter(Boolean).join(' · ')}
                </div>
              </div>
              <button className="btn ghost sm" onClick={() => (onPick(s), setFound(null), setQ(''))}>
                {me ? 'This is me' : 'Follow'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- Following ----------

export function Following({ profile }: { profile: Profile }) {
  const followed = useList('scholars', profile.id).filter((s) => !s.me)
  const saved = useList('papers', profile.id)
  const [papers, setPapers] = useState<Paper[] | null>(null)
  const [err, setErr] = useState('')
  const [who, setWho] = useState<string | null>(null)
  const ids = followed.map((s) => s.id).join('|')

  useEffect(() => {
    if (!ids) return setPapers([])
    setPapers(null)
    setErr('')
    followedFeed(ids.split('|'))
      .then(setPapers)
      .catch((e) => setErr(friendly(e)))
  }, [ids])

  const shown = (papers ?? []).filter((p) => !who || p.authors.includes(followed.find((s) => s.id === who)?.name ?? ''))

  return (
    <div>
      <AuthorSearch profileId={profile.id} me={false} onPick={(s) => upsert('scholars', s)} hint="Follow an author: name or ORCID iD" />
      {followed.length > 0 && (
        <div className="choices tag-filter" style={{ marginTop: 12 }}>
          {followed.map((s) => (
            <span key={s.id} className={'chip' + (who === s.id ? ' on' : '')}>
              <button className="plain" onClick={() => setWho(who === s.id ? null : s.id)} title="Show only this author">
                {s.name}
              </button>
              <button onClick={() => (removeItem('scholars', s.id, profile.id), who === s.id && setWho(null))} aria-label={`Unfollow ${s.name}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {err && <p className="status err">{err}</p>}
      <div className="paper-list" style={{ marginTop: 14 }}>
        {followed.length === 0 && <p className="muted">Follow researchers to see their new papers here, newest first.</p>}
        {followed.length > 0 && papers === null && !err && (
          <div className="reading">
            <span className="spinner" />
            <p>Loading new papers…</p>
          </div>
        )}
        {papers && followed.length > 0 && shown.length === 0 && <p className="muted">No new papers in the last 6 months.</p>}
        {shown.map((p) => (
          <PaperCard key={p.id} p={p} profile={profile} saved={saved.find((s) => s.id === p.id)} />
        ))}
      </div>
      <p className="hint small">New papers from the last 6 months by the authors you follow.</p>
    </div>
  )
}

// ---------- My papers and citations ----------

const seenKey = (pid: string) => `mt.cites.seen.${pid}`

export function MyPapers({ profile }: { profile: Profile }) {
  const me = useList('scholars', profile.id).find((s) => s.me)
  const saved = useList('papers', profile.id)
  const [mine, setMine] = useState<Paper[] | null>(null)
  const [cites, setCites] = useState<Citation[] | null>(null)
  const [err, setErr] = useState('')
  const [view, setView] = useState<'cites' | 'papers'>('cites')
  const [seen, setSeen] = useState<string[]>(() => JSON.parse(localStorage.getItem(seenKey(profile.id)) ?? '[]'))

  useEffect(() => {
    if (!me) return
    let live = true
    setMine(null)
    setCites(null)
    setErr('')
    ;(async () => {
      try {
        refreshScholar(me)
          .then((s) => live && (s.works !== me.works || s.citations !== me.citations || s.hIndex !== me.hIndex) && upsert('scholars', s))
          .catch(() => {})
        const ps = await authorPapers(me.id)
        if (!live) return
        setMine(ps)
        const cs = await recentCitations(ps)
        if (live) setCites(cs)
      } catch (e) {
        if (live) setErr(friendly(e))
      }
    })()
    return () => {
      live = false
    }
  }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!me)
    return (
      <div className="panel-card">
        <h3>Link your scholar profile</h3>
        <p className="muted">Find yourself by name or ORCID iD. Then this tab lists your papers and tells you when someone new cites them.</p>
        <AuthorSearch profileId={profile.id} me onPick={(s) => upsert('scholars', s)} hint="Your name or ORCID iD, e.g. 0000-0002-1825-0097" />
      </div>
    )

  const fresh = (cites ?? []).filter((c) => !seen.includes(c.paper.id))
  const markSeen = () => {
    const all = (cites ?? []).map((c) => c.paper.id)
    save(seenKey(profile.id), JSON.stringify(all))
    setSeen(all)
  }

  return (
    <div>
      <div className="panel-card scholar-card">
        <div className="row-actions">
          <div className="grow">
            <h3>{me.name}</h3>
            <p className="muted small">{[me.institution, me.orcid && `ORCID ${me.orcid}`].filter(Boolean).join(' · ')}</p>
          </div>
          <button className="link small" onClick={() => removeItem('scholars', me.id, profile.id)}>
            Not me? Change
          </button>
        </div>
        <div className="stats">
          <div>
            <b>{me.works}</b>
            <span>works</span>
          </div>
          <div>
            <b>{me.citations}</b>
            <span>citations</span>
          </div>
          <div>
            <b>{me.hIndex}</b>
            <span>h-index</span>
          </div>
          <div>
            <b>{cites ? fresh.length : '…'}</b>
            <span>new citations</span>
          </div>
        </div>
      </div>

      <div className="toolbar" style={{ marginTop: 14 }}>
        <div className="seg">
          <button className={view === 'cites' ? 'on' : ''} onClick={() => setView('cites')}>
            Citations (last year)
          </button>
          <button className={view === 'papers' ? 'on' : ''} onClick={() => setView('papers')}>
            My papers
          </button>
        </div>
        <span className="spacer" />
        {view === 'cites' && fresh.length > 0 && (
          <button className="btn ghost sm" onClick={markSeen}>
            Mark all as seen
          </button>
        )}
        {view === 'papers' && mine && mine.length > 0 && (
          <button className="btn ghost sm" onClick={() => download(bibFile(mine), 'my-papers.bib', 'application/x-bibtex')}>
            Export BibTeX (.bib)
          </button>
        )}
      </div>
      {err && <p className="status err">{err}</p>}
      {!err && (view === 'cites' ? cites : mine) === null && (
        <div className="reading">
          <span className="spinner" />
          <p>Loading…</p>
        </div>
      )}
      <div className="paper-list">
        {view === 'cites' &&
          cites?.map((c) => (
            <div key={c.paper.id} className={'cite' + (seen.includes(c.paper.id) ? '' : ' new')}>
              {!seen.includes(c.paper.id) && <span className="tag kind-exam">New</span>}
              <PaperCard p={c.paper} profile={profile} saved={saved.find((s) => s.id === c.paper.id)} />
              {c.cites.length > 0 && (
                <p className="muted small cite-of">
                  Cites: <MathText text={c.cites.join('; ')} />
                </p>
              )}
            </div>
          ))}
        {view === 'cites' && cites?.length === 0 && <p className="muted">No citations in the last year yet.</p>}
        {view === 'papers' && mine?.map((p) => <PaperCard key={p.id} p={p} profile={profile} saved={saved.find((s) => s.id === p.id)} />)}
      </div>
      <p className="hint small">From OpenAlex. Counts can lag a few weeks behind Google Scholar and may miss some journals.</p>
    </div>
  )
}
