import { useState } from 'react'
import { save } from '../../storage'
import { MathBlock, MathText } from '../Math'
import { go } from '../../useHashRoute'
import { TEMPLATES, downloadTex, loadDocs, newDoc, openInOverleaf, previewBlocks, saveDocs, type TexDoc } from '../../latexDocs'

const SNIPPETS: [string, string][] = [
  ['Fraction', '\\frac{a}{b}'],
  ['Integral', '\\int_{a}^{b} f(x)\\,dx'],
  ['Sum', '\\sum_{n=1}^{\\infty} a_n'],
  ['Limit', '\\lim_{x \\to 0}'],
  ['Root', '\\sqrt{x}'],
  ['Matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
  ['Cases', 'f(x) = \\begin{cases} x^2 & x \\ge 0 \\\\ -x & x < 0 \\end{cases}'],
  ['Aligned', '\\begin{aligned} (a+b)^2 &= a^2 + 2ab + b^2 \\\\ &\\ge 4ab \\end{aligned}'],
  ['Sets', '\\mathbb{Z}_n,\\ \\mathbb{R},\\ \\Gamma(R)'],
]

const QUICK_START = `Inline math like $\\int x e^x\\,dx = xe^x - e^x + C$ sits in the text.

Display math goes between double dollars:
$$\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}$$`

type Mode = 'quick' | 'doc'

function QuickMath() {
  const [src, setSrc] = useState(() => localStorage.getItem('mt.latex.scratch') ?? QUICK_START)
  const [copied, setCopied] = useState(false)
  const update = (v: string) => {
    setSrc(v)
    save('mt.latex.scratch', v)
  }
  const insert = (snip: string) => update(src + (src.endsWith('\n') || !src ? '' : '\n') + `$$${snip}$$\n`)
  const copy = async () => {
    await navigator.clipboard.writeText(src)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <>
      <div className="toolbar">
        {SNIPPETS.map(([l, s]) => (
          <button key={l} className="chip chip-add" onClick={() => insert(s)}>
            + {l}
          </button>
        ))}
        <span className="spacer" />
        <button className="btn ghost sm" onClick={copy}>
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
        <button className="btn ghost sm" onClick={() => openInOverleaf(src.replace(/\$\$([\s\S]*?)\$\$/g, '\\[$1\\]'), 'math')}>
          Open in Overleaf
        </button>
      </div>
      <div className="split">
        <textarea className="code" value={src} onChange={(e) => update(e.target.value)} spellCheck={false} aria-label="LaTeX source" />
        <div className="preview print-area">
          {src.split(/\n{2,}/).map((para, i) => (
            <p key={i}>
              <MathText text={para} />
            </p>
          ))}
        </div>
      </div>
      <p className="hint small">Write text with $…$ for inline math and $$…$$ for displayed math. Kept on this device.</p>
    </>
  )
}

function Documents() {
  const [docs, setDocs] = useState<TexDoc[]>(() => {
    const d = loadDocs()
    return d.length ? d : [newDoc('My worksheet', TEMPLATES[0].src)]
  })
  const [currentId, setCurrentId] = useState(docs[0].id)
  const doc = docs.find((d) => d.id === currentId) ?? docs[0]

  const persist = (next: TexDoc[]) => {
    setDocs(next)
    saveDocs(next)
  }
  const edit = (patch: Partial<TexDoc>) => persist(docs.map((d) => (d.id === doc.id ? { ...d, ...patch, updated: new Date().toISOString() } : d)))
  const create = (tpl: (typeof TEMPLATES)[number]) => {
    const d = newDoc(tpl.name === 'Blank' ? 'Untitled' : `New ${tpl.name.toLowerCase()}`, tpl.src)
    persist([d, ...docs])
    setCurrentId(d.id)
  }
  const remove = () => {
    if (!window.confirm(`Delete "${doc.name}"?`)) return
    const rest = docs.filter((d) => d.id !== doc.id)
    const next = rest.length ? rest : [newDoc('Untitled', TEMPLATES[TEMPLATES.length - 1].src)]
    persist(next)
    setCurrentId(next[0].id)
  }

  const blocks = previewBlocks(doc.src)

  return (
    <>
      <div className="toolbar doc-bar">
        <select value={doc.id} onChange={(e) => setCurrentId(e.target.value)} aria-label="Document">
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <input className="doc-name" value={doc.name} onChange={(e) => edit({ name: e.target.value })} aria-label="Document name" />
        <select value="" onChange={(e) => e.target.value && create(TEMPLATES[Number(e.target.value)])} aria-label="New document">
          <option value="">+ New from template…</option>
          {TEMPLATES.map((t, i) => (
            <option key={t.name} value={i}>
              {t.name}
            </option>
          ))}
        </select>
        <span className="spacer" />
        <button className="btn primary sm" onClick={() => openInOverleaf(doc.src, doc.name)}>
          Compile in Overleaf ↗
        </button>
        <button className="btn ghost sm" onClick={() => downloadTex(doc.src, doc.name)}>
          Download .tex
        </button>
        <button className="btn ghost sm danger" onClick={remove}>
          Delete
        </button>
      </div>
      <div className="split">
        <textarea className="code" value={doc.src} onChange={(e) => edit({ src: e.target.value })} spellCheck={false} aria-label="LaTeX document" />
        <div className="preview doc-preview">
          <div className="preview-note">Quick preview. "Compile in Overleaf" gives the exact PDF.</div>
          {blocks.map((b, i) => {
            if (b.kind === 'h') {
              const Tag = b.level === 1 ? 'h2' : b.level === 2 ? 'h3' : 'h4'
              return (
                <Tag key={i}>
                  <MathText text={b.text} />
                </Tag>
              )
            }
            if (b.kind === 'math') return <MathBlock key={i} tex={b.tex} />
            if (b.kind === 'list') {
              const L = b.ordered ? 'ol' : 'ul'
              return (
                <L key={i}>
                  {b.items.map((it, j) => (
                    <li key={j}>
                      <MathText text={it} />
                    </li>
                  ))}
                </L>
              )
            }
            if (b.kind === 'box')
              return (
                <div key={i} className="thm">
                  <strong>{b.label}.</strong> <MathText text={b.text} />
                </div>
              )
            return (
              <p key={i}>
                <MathText text={b.text} />
              </p>
            )
          })}
        </div>
      </div>
      <p className="hint small">
        Documents are kept on this device. "Compile in Overleaf" opens a new Overleaf project with your file and builds the PDF (free Overleaf account needed).
      </p>
    </>
  )
}

export default function LatexTool() {
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('mt.latex.mode') as Mode) || 'doc')
  const pick = (m: Mode) => {
    setMode(m)
    save('mt.latex.mode', m)
  }
  return (
    <section>
      <button className="back" onClick={() => go('teaching')}>
        ← My teaching
      </button>
      <div className="page-head">
        <h1>LaTeX writer</h1>
        <div className="seg" role="tablist">
          <button className={mode === 'doc' ? 'on' : ''} onClick={() => pick('doc')}>
            Documents
          </button>
          <button className={mode === 'quick' ? 'on' : ''} onClick={() => pick('quick')}>
            Quick math
          </button>
        </div>
      </div>
      {mode === 'doc' ? <Documents /> : <QuickMath />}
    </section>
  )
}
