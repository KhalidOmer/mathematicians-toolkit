import { useMemo, useState } from 'react'
import type { Profile } from '../../types'
import { newId, upsert } from '../../store'
import { go } from '../../useHashRoute'
import { openInOverleaf } from '../../latexDocs'
import { MathText } from '../Math'
import { GRAPH_KINDS, STRUCTURES, buildGraph, circleLayout, invariants, springLayout, tikz, type Invariants } from '../../algGraphs'

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n: number) => String(n).split('').map((c) => SUP[Number(c)]).join('')
const show = (x: number | null, none = '∞') => (x === null ? none : String(x))

function invariantRows(v: Invariants): [string, string][] {
  return [
    ['Vertices', String(v.order)],
    ['Edges', String(v.size)],
    ['Degrees', v.order ? `min ${v.minDeg}, max ${v.maxDeg}` : '—'],
    ['Degree sequence', v.degrees.map(([d, c]) => (c > 1 ? `${d}${sup(c)}` : String(d))).join(', ') || '—'],
    ['Connected', v.components === 1 ? 'yes' : `no (${v.components} components)`],
    ['Diameter', show(v.diameter)],
    ['Girth', show(v.girth)],
    ['Clique number ω', show(v.clique, 'too large to compute')],
    ['Independence number α', show(v.independence, 'too large to compute')],
    ['Bipartite', v.bipartite ? 'yes' : 'no'],
    ['Complete', v.complete ? 'yes' : 'no'],
    ['Regular', v.regular ? 'yes' : 'no'],
    ['Isolated vertices', String(v.isolated)],
  ]
}

export default function GraphExplorer({ profile }: { profile: Profile }) {
  const [sid, setSid] = useState('zn-ring')
  const [n, setN] = useState(12)
  const [m, setM] = useState(2)
  const opt = STRUCTURES.find((s) => s.id === sid)!
  const kinds = GRAPH_KINDS.filter((k) => k.on === opt.kind)
  const [kid, setKid] = useState('zerodivisor')
  const kind = kinds.find((k) => k.id === kid) ?? kinds[0]
  const [dropId, setDropId] = useState(false)
  const [layout, setLayout] = useState<'spring' | 'circle'>('spring')
  const [sel, setSel] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  const result = useMemo(() => {
    try {
      const s = opt.make(n, m)
      const g = buildGraph(s, kind.id, !!kind.dropIdentity && dropId)
      return { s, g, inv: invariants(g), err: '' }
    } catch (e) {
      return { err: (e as Error).message }
    }
  }, [opt, n, m, kind, dropId])

  const pos = useMemo(() => {
    if (!('g' in result) || !result.g) return []
    return layout === 'spring' ? springLayout(result.g.adj) : circleLayout(result.g.vertices.length)
  }, [result, layout])

  const pickStructure = (id: string) => {
    const o = STRUCTURES.find((s) => s.id === id)!
    setSid(id)
    setSel(null)
    if (o.kind !== opt.kind) setKid(GRAPH_KINDS.find((k) => k.on === o.kind)!.id)
    if (id === 'symmetric' || id === 'alternating') setN(4)
    if (id === 'dihedral') setN(4)
    if (id === 'gauss') setN(4)
  }

  const s = 's' in result ? result.s : undefined
  const g = 'g' in result ? result.g : undefined
  const inv = 'inv' in result ? result.inv : undefined
  const count = g?.vertices.length ?? 0
  const r = count > 60 ? 0.025 : count > 30 ? 0.04 : 0.065
  const showLabels = count <= 40
  const title = s ? `${kind.label} of $${s.tex}$${kind.dropIdentity && dropId ? ' (identity removed)' : ''}` : ''

  const copyTikz = async () => {
    if (!s || !g) return
    await navigator.clipboard.writeText(tikz(s, g, pos))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const overleaf = () => {
    if (!s || !g) return
    const doc = `\\documentclass[tikz,border=6pt]{standalone}\n\\usepackage{amssymb}\n\\begin{document}\n${tikz(s, g, pos)}\n\\end{document}\n`
    openInOverleaf(doc, `${kind.label} of ${s.name}`)
  }
  const toIdea = () => {
    if (!s || !inv) return
    const now = new Date().toISOString()
    const body = [
      kind.definition.replace('$G$', `$G = ${s.tex}$`).replace('$R$', `$R = ${s.tex}$`),
      invariantRows(inv)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join('\n'),
      'Observations:\n',
    ].join('\n\n')
    upsert('ideas', { id: newId(), profileId: profile.id, title: `${kind.label} of ${s.name}`, body, tags: ['graph explorer'], paperIds: [], createdAt: now, updatedAt: now })
    go('research', 'ideas')
  }

  return (
    <div className="gx">
      <div className="panel-card gx-controls">
        <label>
          Structure
          <select value={sid} onChange={(e) => pickStructure(e.target.value)}>
            {STRUCTURES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {opt.params.includes('m') && (
          <label>
            m
            <input type="number" min={2} max={60} value={m} onChange={(e) => (setM(Number(e.target.value)), setSel(null))} />
          </label>
        )}
        {opt.params.includes('n') && (
          <label>
            n
            <input type="number" min={1} max={120} value={n} onChange={(e) => (setN(Number(e.target.value)), setSel(null))} />
          </label>
        )}
        <label>
          Graph
          <select value={kind.id} onChange={(e) => (setKid(e.target.value), setSel(null))}>
            {kinds.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        {kind.dropIdentity && (
          <label className="check">
            <input type="checkbox" checked={dropId} onChange={(e) => (setDropId(e.target.checked), setSel(null))} /> Remove identity
          </label>
        )}
        <p className="muted small gx-def">
          <MathText text={kind.definition} />
        </p>
      </div>

      {result.err ? (
        <p className="status err">{result.err}</p>
      ) : (
        s &&
        g &&
        inv && (
          <div className="gx-out">
            <div className="panel-card gx-draw">
              <div className="row-actions">
                <h3 className="grow">
                  <MathText text={title} />
                </h3>
                <div className="seg">
                  <button className={layout === 'spring' ? 'on' : ''} onClick={() => setLayout('spring')}>
                    Spring
                  </button>
                  <button className={layout === 'circle' ? 'on' : ''} onClick={() => setLayout('circle')}>
                    Circle
                  </button>
                </div>
              </div>
              {count === 0 ? (
                <p className="empty">This graph has no vertices{opt.kind === 'ring' && kind.id === 'zerodivisor' ? ' (the ring has no nonzero zero-divisors, e.g. a field)' : opt.kind === 'group' ? ' (the group is abelian, so every element is central)' : ''}.</p>
              ) : (
                <svg className="gx-svg" viewBox="-1.15 -1.15 2.3 2.3" role="img" aria-label={`Drawing of the ${kind.label}`}>
                  {g.adj.map((row, i) =>
                    row.map((b, j) =>
                      b && i < j ? (
                        <line
                          key={`${i}-${j}`}
                          x1={pos[i][0]}
                          y1={pos[i][1]}
                          x2={pos[j][0]}
                          y2={pos[j][1]}
                          className={sel === null ? '' : sel === i || sel === j ? 'hl' : 'dim'}
                        />
                      ) : null,
                    ),
                  )}
                  {g.vertices.map((v, i) => (
                    <g key={v} transform={`translate(${pos[i][0]} ${pos[i][1]})`} onClick={() => setSel(sel === i ? null : i)} className={'gx-v' + (sel === i ? ' on' : sel !== null && g.adj[sel][i] ? ' nb' : '')}>
                      <circle r={r} />
                      {showLabels && (
                        <text dy="0.012" fontSize={s.labels[v].length > 4 ? 0.034 : 0.045}>
                          {s.labels[v]}
                        </text>
                      )}
                      <title>{s.labels[v]}</title>
                    </g>
                  ))}
                </svg>
              )}
              {sel !== null && (
                <p className="small">
                  <strong>{s.labels[g.vertices[sel]]}</strong>: degree {g.adj[sel].filter(Boolean).length}. Neighbours:{' '}
                  {g.vertices.filter((_, j) => g.adj[sel][j]).map((v) => s.labels[v]).join(', ') || 'none'}
                </p>
              )}
              <p className="muted small">Click a vertex to see its neighbours.</p>
            </div>
            <div className="panel-card gx-inv">
              <h3>Invariants</h3>
              <table>
                <tbody>
                  {invariantRows(inv).map(([k, v]) => (
                    <tr key={k}>
                      <th>{k}</th>
                      <td>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="paper-actions">
                <button className="btn ghost sm" onClick={copyTikz} disabled={!count}>
                  {copied ? 'Copied ✓' : 'Copy TikZ'}
                </button>
                <button className="btn ghost sm" onClick={overleaf} disabled={!count}>
                  Open in Overleaf ↗
                </button>
                <button className="btn primary sm" onClick={toIdea}>
                  Save to ideas notebook
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  )
}
