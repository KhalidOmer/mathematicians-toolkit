import { useState } from 'react'
import { MathText } from '../Math'
import { go } from '../../useHashRoute'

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

const START = `Inline math like $\\int x e^x\\,dx = xe^x - e^x + C$ sits in the text.

Display math goes between double dollars:
$$\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}$$`

export default function LatexTool() {
  const [src, setSrc] = useState(() => localStorage.getItem('mt.latex.scratch') ?? START)
  const [copied, setCopied] = useState(false)
  const update = (v: string) => {
    setSrc(v)
    localStorage.setItem('mt.latex.scratch', v)
  }
  const insert = (snip: string) => update(src + (src.endsWith('\n') || !src ? '' : '\n') + `$$${snip}$$\n`)
  const copy = async () => {
    await navigator.clipboard.writeText(src)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <section>
      <button className="back" onClick={() => go('teaching')}>
        ← My teaching
      </button>
      <div className="page-head">
        <h1>LaTeX previewer</h1>
        <div className="head-actions">
          <button className="btn ghost" onClick={copy}>
            {copied ? 'Copied ✓' : 'Copy LaTeX'}
          </button>
          <button className="btn ghost" onClick={() => window.print()}>
            Print / save PDF
          </button>
        </div>
      </div>
      <div className="snippets">
        {SNIPPETS.map(([l, s]) => (
          <button key={l} className="chip chip-add" onClick={() => insert(s)}>
            + {l}
          </button>
        ))}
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
      <p className="hint small">Write text with $…$ for inline math and $$…$$ for displayed math. Your text is kept on this device.</p>
    </section>
  )
}
