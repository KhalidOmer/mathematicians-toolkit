import { newId } from './store'
import { save } from './storage'

// Saved LaTeX documents (kept on this device), templates, an approximate
// in-app preview, and hand-off to Overleaf for a full compile.

export interface TexDoc {
  id: string
  name: string
  src: string
  updated: string
}

const KEY = 'mt.latex.docs'

export function loadDocs(): TexDoc[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as TexDoc[]
  } catch {
    return []
  }
}

export function saveDocs(docs: TexDoc[]) {
  save(KEY, JSON.stringify(docs))
}

export function newDoc(name: string, src: string): TexDoc {
  return { id: newId(), name, src, updated: new Date().toISOString() }
}

export const TEMPLATES: { name: string; src: string }[] = [
  {
    name: 'Worksheet',
    src: String.raw`\documentclass[11pt]{article}
\usepackage[margin=2cm]{geometry}
\usepackage{amsmath,amssymb,enumitem}
\pagestyle{empty}

\begin{document}
\noindent\textbf{Calculus II} \hfill Worksheet 1 \\
Name: \rule{6cm}{0.4pt} \hfill Date: \rule{3cm}{0.4pt}

\section*{Integration by parts}
Evaluate each integral.
\begin{enumerate}[label=\arabic*.]
  \item $\displaystyle\int x e^{x}\,dx$
  \item $\displaystyle\int x^2 \sin x\,dx$
  \item $\displaystyle\int_1^e \ln x\,dx$
\end{enumerate}

\end{document}
`,
  },
  {
    name: 'Exam',
    src: String.raw`\documentclass[11pt,addpoints]{exam}
\usepackage{amsmath,amssymb}
\usepackage[margin=2cm]{geometry}

\begin{document}
\begin{center}
  {\Large \textbf{Calculus II --- Midterm Exam}}\\[4pt]
  Time: 75 minutes \hfill Total: \numpoints\ points
\end{center}
Name: \rule{7cm}{0.4pt}

\begin{questions}
\question[10] Evaluate $\displaystyle\int_0^{\pi/2} \sin^3 x\,dx$.
\vspace{4cm}

\question[10] Determine whether $\displaystyle\sum_{n=1}^{\infty} \frac{(-1)^n}{\sqrt{n}}$ converges absolutely, conditionally, or diverges.
\vspace{4cm}
\end{questions}

\end{document}
`,
  },
  {
    name: 'Lecture notes',
    src: String.raw`\documentclass[11pt]{article}
\usepackage{amsmath,amssymb,amsthm}
\usepackage[margin=2.5cm]{geometry}
\newtheorem{theorem}{Theorem}
\newtheorem{definition}{Definition}

\title{Graphs of Algebraic Structures}
\author{}
\date{}

\begin{document}
\maketitle

\section{Zero-divisor graphs}
\begin{definition}
Let $R$ be a commutative ring. The zero-divisor graph $\Gamma(R)$ has the nonzero zero-divisors of $R$ as vertices, with $x \sim y$ when $xy = 0$.
\end{definition}

\begin{theorem}[Anderson--Livingston]
$\Gamma(R)$ is connected and $\operatorname{diam}\Gamma(R) \le 3$.
\end{theorem}

\end{document}
`,
  },
  {
    name: 'Slides (Beamer)',
    src: String.raw`\documentclass{beamer}
\usepackage{amsmath,amssymb}
\title{Series and Convergence}
\date{}

\begin{document}
\frame{\titlepage}

\begin{frame}{The geometric series}
For $|r| < 1$,
\[
  \sum_{n=0}^{\infty} r^n = \frac{1}{1-r}.
\]
\end{frame}

\end{document}
`,
  },
  { name: 'Blank', src: String.raw`\documentclass[11pt]{article}
\usepackage{amsmath,amssymb}

\begin{document}

\end{document}
` },
]

/** Send the source to Overleaf in a new tab; Overleaf compiles it to PDF. */
export function openInOverleaf(src: string, name: string) {
  const form = document.createElement('form')
  form.action = 'https://www.overleaf.com/docs'
  form.method = 'post'
  form.target = '_blank'
  const add = (k: string, v: string) => {
    const i = document.createElement('input')
    i.type = 'hidden'
    i.name = k
    i.value = v
    form.appendChild(i)
  }
  add('encoded_snip', encodeURIComponent(src))
  add('snip_name', (name.replace(/[^\w\- ]+/g, '').trim() || 'document') + '.tex')
  add('engine', 'pdflatex')
  document.body.appendChild(form)
  form.submit()
  form.remove()
}

export function downloadTex(src: string, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([src], { type: 'application/x-tex' }))
  a.download = (name.replace(/[^\w\- ]+/g, '').trim() || 'document') + '.tex'
  a.click()
}

// ---------- approximate preview ----------

export type Block =
  | { kind: 'h'; level: 1 | 2 | 3; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'math'; tex: string }
  | { kind: 'box'; label: string; text: string }

const ENV_BOX = ['theorem', 'definition', 'lemma', 'proposition', 'corollary', 'proof', 'example', 'remark']

// Simplify text outside math; math segments ($…$, \(…\), \[…\]) are left untouched.
function inline(s: string): string {
  return s
    .split(/(\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/)
    .map((seg, i) => (i % 2 === 1 ? seg : inlineText(seg)))
    .join('')
}

function inlineText(s: string): string {
  return s
    .replace(/\\(noindent|hfill|centering|maketitle|newpage|clearpage|bigskip|medskip|smallskip|par|large|Large|LARGE|small|footnotesize)\b\s*/g, ' ')
    .replace(/\\(textbf|textit|emph|underline|text)\{([^{}]*)\}/g, '$2')
    .replace(/\\(vspace|hspace)\*?\{[^}]*\}/g, ' ')
    .replace(/\\rule\{[^}]*\}\{[^}]*\}/g, '________')
    .replace(/\\numpoints\\?/g, '')
    .replace(/\\\\(\[[^\]]*\])?/g, '\n')
    .replace(/~/g, ' ')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/[{}]/g, (m, off, str) => (str[off - 1] === '\\' ? m : ''))
}

/** Rough rendering of a LaTeX document's body. Overleaf gives the exact PDF. */
export function previewBlocks(src: string): Block[] {
  let body = src.replace(/(^|[^\\])%.*$/gm, '$1')
  const title = body.match(/\\title\{([^}]*)\}/)?.[1]
  const m = body.match(/\\begin\{document\}([\s\S]*?)(\\end\{document\}|$)/)
  body = m ? m[1] : body
  const out: Block[] = []
  if (title && /\\maketitle/.test(body)) out.push({ kind: 'h', level: 1, text: title })

  // Pull display environments out first so they stay intact.
  const tokens = body.split(
    /(\\begin\{(?:equation|align|gather|multline)\*?\}[\s\S]*?\\end\{(?:equation|align|gather|multline)\*?\}|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\\begin\{(?:enumerate|itemize|questions|parts)\}[\s\S]*?\\end\{(?:enumerate|itemize|questions|parts)\}|\\begin\{(?:theorem|definition|lemma|proposition|corollary|proof|example|remark)\}(?:\[[^\]]*\])?[\s\S]*?\\end\{(?:theorem|definition|lemma|proposition|corollary|proof|example|remark)\})/,
  )
  for (const t of tokens) {
    if (!t || !t.trim()) continue
    let mm: RegExpMatchArray | null
    if ((mm = t.match(/^\\begin\{(equation|align|gather|multline)\*?\}([\s\S]*?)\\end/))) {
      const inner = mm[2].trim()
      out.push({ kind: 'math', tex: mm[1] === 'equation' ? inner : `\\begin{aligned}${inner}\\end{aligned}` })
    } else if ((mm = t.match(/^\\\[([\s\S]*?)\\\]$/)) || (mm = t.match(/^\$\$([\s\S]*?)\$\$$/))) {
      out.push({ kind: 'math', tex: mm[1].trim() })
    } else if ((mm = t.match(/^\\begin\{(enumerate|itemize|questions|parts)\}(?:\[[^\]]*\])?([\s\S]*?)\\end/))) {
      const items = mm[2]
        .split(/\\(?:item|question|part)(?:\[[^\]]*\])?/)
        .slice(1)
        .map((x) => inline(x).trim())
        .filter(Boolean)
      out.push({ kind: 'list', ordered: mm[1] !== 'itemize', items })
    } else if ((mm = t.match(new RegExp(`^\\\\begin\\{(${ENV_BOX.join('|')})\\}(?:\\[([^\\]]*)\\])?([\\s\\S]*?)\\\\end`)))) {
      const label = mm[1][0].toUpperCase() + mm[1].slice(1) + (mm[2] ? ` (${mm[2].replace(/--/g, '–')})` : '')
      out.push({ kind: 'box', label, text: inline(mm[3]).trim() })
    } else {
      for (const part of t.split(/(\\(?:sub)*section\*?\{[^}]*\}|\\begin\{frame\}(?:\{[^}]*\})?|\\frametitle\{[^}]*\})/)) {
        let h: RegExpMatchArray | null
        if ((h = part.match(/^\\((?:sub)*)section\*?\{([^}]*)\}$/))) out.push({ kind: 'h', level: h[1] ? 3 : 2, text: h[2] })
        else if ((h = part.match(/^\\begin\{frame\}\{([^}]*)\}$/)) || (h = part.match(/^\\frametitle\{([^}]*)\}$/))) out.push({ kind: 'h', level: 3, text: h[1] })
        else {
          const clean = inline(
            part
              .replace(/\\(begin|end)\{(center|frame|flushleft|flushright|minipage)\}(\{[^}]*\})?/g, '')
              .replace(/\\frame\{\\titlepage\}|\\titlepage|\\tableofcontents/g, ''),
          )
          for (const para of clean.split(/\n\s*\n/)) if (para.trim()) out.push({ kind: 'p', text: para.trim() })
        }
      }
    }
  }
  return out
}
