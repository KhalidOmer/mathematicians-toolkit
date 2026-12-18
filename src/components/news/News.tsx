import { useEffect, useState } from 'react'
import type { Profile } from '../../types'
import { upsert, useList } from '../../store'
import { blankItem } from '../../reading'
import { dailyNews, onThisDay, setRead, useReadIds, type DailyNews, type DayFact, type NewsItem } from '../../news'
import PageIcon from '../PageIcon'

const ago = (iso: string) => {
  const h = (Date.now() - new Date(iso).getTime()) / 3600000
  if (!isFinite(h)) return ''
  if (h < 1) return 'just now'
  if (h < 24) return `${Math.floor(h)} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

function OnThisDay() {
  const [facts, setFacts] = useState<DayFact[] | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    onThisDay()
      .then(setFacts)
      .catch(() => setErr(true))
  }, [])
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
  return (
    <div className="panel-card otd">
      <h3>On this day in math · {date}</h3>
      {err && <p className="muted small">Couldn't reach Wikipedia. Check your connection.</p>}
      {!err && facts === null && <p className="muted small">Loading…</p>}
      {facts && facts.length === 0 && <p className="muted small">No mathematicians in Wikipedia's list for today. Back tomorrow.</p>}
      {facts && facts.length > 0 && (
        <ul className="otd-list">
          {facts.slice(0, 6).map((f) => (
            <li key={f.text}>
              {f.image ? <img src={f.image} alt="" loading="lazy" /> : <span className="otd-dot">{f.kind === 'event' ? '★' : f.kind === 'born' ? '✦' : '†'}</span>}
              <div>
                <span className="otd-year">
                  {f.year} · {f.kind === 'born' ? 'born' : f.kind === 'died' ? 'died' : 'event'}
                </span>
                <span>
                  {f.url ? (
                    <a href={f.url} target="_blank" rel="noreferrer">
                      {f.text}
                    </a>
                  ) : (
                    f.text
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">From Wikipedia's "On this day".</p>
    </div>
  )
}

function NewsCard({ n, profile, read, inList }: { n: NewsItem; profile: Profile; read: boolean; inList: boolean }) {
  const later = () =>
    upsert('readingItems', blankItem(profile.id, { title: n.title, url: n.url, kind: 'article', by: n.source === 'Hacker News' ? n.summary : n.source, minutes: 15, why: 'Saved from Math news.' }))
  return (
    <article className={'news' + (read ? ' read' : '')}>
      {n.image && <img className="news-img" src={n.image} alt="" loading="lazy" />}
      <div className="news-body">
        <div className="paper-meta">
          <span className={'tag' + (n.source === 'Quanta Magazine' ? ' kind-quiz' : '')}>{n.source}</span>
          <span className="muted small">{ago(n.date)}</span>
          {n.points > 0 && <span className="muted small">· {n.points} points</span>}
        </div>
        <a className="paper-title" href={n.url} target="_blank" rel="noreferrer" onClick={() => setRead(profile.id, n.id)}>
          {n.title}
        </a>
        {n.summary && <p className="paper-abstract muted">{n.summary}</p>}
        <div className="paper-actions">
          {n.discussUrl && (
            <a className="btn ghost sm" href={n.discussUrl} target="_blank" rel="noreferrer">
              Discussion ({n.comments})
            </a>
          )}
          <button className="btn ghost sm" disabled={inList} onClick={later}>
            {inList ? 'In reading list ✓' : '+ Read later'}
          </button>
          <span className="spacer" />
          <button className="link small" onClick={() => setRead(profile.id, n.id, !read)}>
            {read ? 'Mark unread' : 'Mark read'}
          </button>
        </div>
      </div>
    </article>
  )
}

export default function News({ profile }: { profile: Profile }) {
  const [news, setNews] = useState<DailyNews | null>(null)
  const [busy, setBusy] = useState(false)
  const [src, setSrc] = useState<'all' | NewsItem['source']>('all')
  const [hideRead, setHideRead] = useState(false)
  const readIds = useReadIds(profile.id)
  const reading = useList('readingItems', profile.id)

  const load = async (force = false) => {
    setBusy(true)
    try {
      setNews(await dailyNews(profile, force))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    load()
  }, [profile.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = (news?.items ?? []).filter((n) => (src === 'all' || n.source === src) && (!hideRead || !readIds.includes(n.id)))
  const unread = (news?.items ?? []).filter((n) => !readIds.includes(n.id)).length

  return (
    <section>
      <div className="page-head">
        <div className="card-head">
          <span className="card-icon"><PageIcon page="news" size={20} /></span>
          <h1>Math news</h1>
        </div>
      </div>
      <div className="news-layout">
        <div className="news-main">
          <div className="toolbar">
            <div className="choices">
              {(['all', 'Quanta Magazine', 'Hacker News'] as const).map((s) => (
                <button key={s} className={'choice' + (src === s ? ' on' : '')} onClick={() => setSrc(s)}>
                  {s === 'all' ? `All${unread ? ` (${unread} new)` : ''}` : s}
                </button>
              ))}
            </div>
            <span className="spacer" />
            <label className="check small">
              <input type="checkbox" checked={hideRead} onChange={(e) => setHideRead(e.target.checked)} /> Hide read
            </label>
            <button className="btn ghost sm" disabled={busy} onClick={() => load(true)}>
              {busy ? 'Loading…' : 'Refresh'}
            </button>
          </div>
          {news?.errors.map((e) => (
            <p key={e} className="status err small">
              {e}
            </p>
          ))}
          {!news && (
            <div className="reading">
              <span className="spinner" />
              <p>Gathering today's math news…</p>
            </div>
          )}
          {news && news.items.length === 0 && <p className="muted">No news could be loaded right now. Try Refresh in a little while.</p>}
          {news && news.items.length > 0 && items.length === 0 && <p className="muted">All caught up. 🎉</p>}
          <div className="paper-list">
            {items.map((n) => (
              <NewsCard key={n.id} n={n} profile={profile} read={readIds.includes(n.id)} inList={reading.some((r) => r.url === n.url)} />
            ))}
          </div>
          <p className="hint small">
            Up to 10 stories a day: the latest mathematics stories from Quanta Magazine and the math stories most discussed on Hacker News this week. "Read later" adds a
            story to your reading list.
          </p>
        </div>
        <OnThisDay />
      </div>
    </section>
  )
}
