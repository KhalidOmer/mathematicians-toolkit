import { useState } from 'react'
import type { Idea, Profile, SavedPaper } from '../../types'
import { newId, removeItem, upsert, useList } from '../../store'
import { fmtDate } from '../../schedule'
import { MathText } from '../Math'
import { downloadTex, openInOverleaf } from '../../latexDocs'

const texEsc = (t: string) => t.replace(/([&%#_])/g, '\\$1')

function ideaTex(i: Idea, papers: SavedPaper[] = []) {
  const body = i.body.replace(/\$\$([\s\S]*?)\$\$/g, '\\[$1\\]')
  const refs = papers.length
    ? `\n\n\\section*{Related papers}\n\\begin{enumerate}\n${papers
        .map((p) => `  \\item ${texEsc(p.authors.join(', '))}, \\emph{${texEsc(p.title)}}, ${texEsc(p.venue)} (${p.date.slice(0, 4)}). \\url{${p.url}}`)
        .join('\n')}\n\\end{enumerate}`
    : ''
  return `\\documentclass[11pt]{article}
\\usepackage{amsmath,amssymb,amsthm}
\\usepackage[margin=2.5cm]{geometry}
\\usepackage{url}
\\title{${i.title || 'Idea'}}
\\date{${fmtDate(i.createdAt.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}}
\\begin{document}
\\maketitle
${i.tags.length ? `\\noindent\\textit{Tags: ${i.tags.join(', ')}}\n\n` : ''}${body}${refs}
\\end{document}
`
}

export default function Ideas({ profile }: { profile: Profile }) {
  const ideas = useList('ideas', profile.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const [currentId, setCurrentId] = useState<string | null>(ideas[0]?.id ?? null)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [preview, setPreview] = useState(false)
  const current = ideas.find((i) => i.id === currentId) ?? null
  const saved = useList('papers', profile.id)
  const linked = current ? saved.filter((p) => current.paperIds?.includes(p.id)) : []

  const allTags = [...new Set(ideas.flatMap((i) => i.tags))].sort()
  const needle = q.trim().toLowerCase()
  const list = ideas.filter((i) => (!tag || i.tags.includes(tag)) && (!needle || (i.title + ' ' + i.body + ' ' + i.tags.join(' ')).toLowerCase().includes(needle)))

  const create = () => {
    const now = new Date().toISOString()
    const i: Idea = { id: newId(), profileId: profile.id, title: '', body: '', tags: tag ? [tag] : [], createdAt: now, updatedAt: now }
    upsert('ideas', i)
    setCurrentId(i.id)
    setPreview(false)
  }
  const edit = (patch: Partial<Idea>) => current && upsert('ideas', { ...current, ...patch, updatedAt: new Date().toISOString() })
  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, '')
    if (current && t && !current.tags.includes(t)) edit({ tags: [...current.tags, t] })
    setTagInput('')
  }
  const remove = () => {
    if (!current || !window.confirm(`Delete "${current.title || 'this idea'}"?`)) return
    removeItem('ideas', current.id, profile.id)
    setCurrentId(ideas.find((i) => i.id !== current.id)?.id ?? null)
  }

  return (
    <div className="ideas">
      <div className="ideas-list">
        <div className="add-row">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ideas" aria-label="Search ideas" />
          <button className="btn primary" onClick={create}>
            + New
          </button>
        </div>
        {allTags.length > 0 && (
          <div className="choices tag-filter">
            {allTags.map((t) => (
              <button key={t} className={'chip' + (tag === t ? ' on' : ' chip-add')} onClick={() => setTag(tag === t ? null : t)}>
                #{t}
              </button>
            ))}
          </div>
        )}
        <ul className="idea-items">
          {list.length === 0 && <li className="muted small">{ideas.length ? 'No matches.' : 'No ideas yet. Press "+ New" to write one down.'}</li>}
          {list.map((i) => (
            <li key={i.id}>
              <button className={i.id === currentId ? 'on' : ''} onClick={() => (setCurrentId(i.id), setPreview(true))}>
                <strong>{i.title || 'Untitled idea'}</strong>
                <small className="muted">
                  {fmtDate(i.updatedAt.slice(0, 10), { day: 'numeric', month: 'short' })}
                  {i.tags.length > 0 && ' · ' + i.tags.map((t) => '#' + t).join(' ')}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="idea-editor">
        {!current ? (
          <div className="empty">
            <h2>Ideas notebook</h2>
            <p className="muted">Write down research ideas, conjectures and questions as they come, with math in $…$. Tag them, search them, and send any idea to Overleaf.</p>
            <button className="btn primary" onClick={create}>
              + New idea
            </button>
          </div>
        ) : (
          <>
            <input className="idea-title" value={current.title} onChange={(e) => edit({ title: e.target.value })} placeholder="Title, e.g. Diameter of the unit graph of Z_n" />
            <div className="toolbar">
              <div className="seg">
                <button className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>
                  Write
                </button>
                <button className={preview ? 'on' : ''} onClick={() => setPreview(true)}>
                  Preview
                </button>
              </div>
              <span className="spacer" />
              <button className="btn ghost sm" onClick={() => openInOverleaf(ideaTex(current, linked), current.title || 'idea')}>
                Overleaf ↗
              </button>
              <button className="btn ghost sm" onClick={() => downloadTex(ideaTex(current, linked), current.title || 'idea')}>
                .tex
              </button>
              <button className="btn ghost sm danger" onClick={remove}>
                Delete
              </button>
            </div>
            {preview ? (
              <div className="preview idea-preview">
                {current.body.trim() ? (
                  current.body.split(/\n{2,}/).map((para, i) => (
                    <p key={i}>
                      <MathText text={para} />
                    </p>
                  ))
                ) : (
                  <p className="muted">Nothing written yet.</p>
                )}
              </div>
            ) : (
              <textarea
                className="code idea-body"
                value={current.body}
                onChange={(e) => edit({ body: e.target.value })}
                placeholder={'Conjecture: for every finite ring $R$, $\\operatorname{diam}\\Gamma(R) \\le 3$ …\n\nUse $…$ for inline math and $$…$$ for displayed math.'}
                spellCheck={false}
              />
            )}
            <div className="tags-row">
              {current.tags.map((t) => (
                <span key={t} className="chip">
                  #{t}
                  <button onClick={() => edit({ tags: current.tags.filter((x) => x !== t) })} aria-label={`Remove ${t}`}>
                    ×
                  </button>
                </span>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addTag()
                }}
              >
                <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="+ tag" className="tag-input" />
              </form>
            </div>
            <div className="idea-papers">
              <h4>Related papers</h4>
              {linked.length === 0 && <p className="muted small">Link papers from your saved list.</p>}
              <ul className="plain-list">
                {linked.map((p) => (
                  <li key={p.id}>
                    <a href={p.url} target="_blank" rel="noreferrer">
                      <MathText text={p.title} />
                    </a>
                    <span className="muted small"> · {p.authors.slice(0, 3).join(', ')}{p.authors.length > 3 ? ' et al.' : ''} ({p.date.slice(0, 4)})</span>
                    <button className="icon-btn" onClick={() => edit({ paperIds: (current.paperIds ?? []).filter((x) => x !== p.id) })} aria-label="Unlink paper">
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {saved.length > linked.length && (
                <select value="" onChange={(e) => e.target.value && edit({ paperIds: [...(current.paperIds ?? []), e.target.value] })} aria-label="Link a saved paper">
                  <option value="">+ Link a saved paper…</option>
                  {saved
                    .filter((p) => !current.paperIds?.includes(p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title.length > 90 ? p.title.slice(0, 90) + '…' : p.title}
                      </option>
                    ))}
                </select>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
