// Problem makers that work without AI: each builds a fresh problem from random
// numbers and computes its answer exactly, so answer keys are always right.

export interface WsProblem {
  statement: string // LaTeX in $…$
  answer: string
}

export interface Generator {
  id: string
  name: string
  course: 'Pre-calculus' | 'Calculus II'
  make: (rnd: () => number) => WsProblem
}

const pick = <T,>(rnd: () => number, xs: T[]): T => xs[Math.floor(rnd() * xs.length)]
const int = (rnd: () => number, lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1))
const nz = (rnd: () => number, lo: number, hi: number) => {
  let v = 0
  while (v === 0) v = int(rnd, lo, hi)
  return v
}
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))

/** Reduced fraction as LaTeX. */
export function frac(n: number, d: number): string {
  if (d < 0) (n = -n), (d = -d)
  const g = gcd(n, d) || 1
  n /= g
  d /= g
  if (d === 1) return String(n)
  return `${n < 0 ? '-' : ''}\\tfrac{${Math.abs(n)}}{${d}}`
}

/** Polynomial a_k x^k + … as LaTeX, from [coef, power] pairs. */
function poly(terms: [number, number][], v = 'x'): string {
  let s = ''
  for (const [c, p] of terms) {
    if (c === 0) continue
    const sign = c < 0 ? '-' : s ? '+' : ''
    const a = Math.abs(c)
    const coef = a === 1 && p !== 0 ? '' : String(a)
    const vp = p === 0 ? '' : p === 1 ? v : `${v}^{${p}}`
    s += `${s ? ` ${sign} ` : sign}${coef}${vp}`
  }
  return s || '0'
}

/** "x - p" with the right sign. */
const shift = (p: number, v = 'x') => (p === 0 ? v : p > 0 ? `${v} - ${p}` : `${v} + ${-p}`)

/** c·term with sign handling for answers like "2\ln|x-1| - 3\ln|x+2|". */
function sumTerms(parts: [string, string][]): string {
  // parts: [coefficient latex (may start with '-'), body]
  let s = ''
  for (const [c, body] of parts) {
    if (c === '0') continue
    const neg = c.startsWith('-')
    const a = neg ? c.slice(1) : c
    const coef = a === '1' ? '' : a
    s += s ? ` ${neg ? '-' : '+'} ${coef}${body}` : `${neg ? '-' : ''}${coef}${body}`
  }
  return s
}

export const GENERATORS: Generator[] = [
  {
    id: 'vertex',
    name: 'Vertex of a parabola',
    course: 'Pre-calculus',
    make: (r) => {
      const a = pick(r, [1, -1, 2, -2, 3])
      const h = int(r, -5, 5)
      const k = int(r, -9, 9)
      // a(x-h)^2 + k = a x^2 - 2ah x + (a h^2 + k)
      return {
        statement: `Find the vertex of $y = ${poly([[a, 2], [-2 * a * h, 1], [a * h * h + k, 0]])}$. Is it a maximum or a minimum?`,
        answer: `$(${h}, ${k})$, a ${a > 0 ? 'minimum' : 'maximum'}`,
      }
    },
  },
  {
    id: 'expeq',
    name: 'Exponential equations',
    course: 'Pre-calculus',
    make: (r) => {
      const b = pick(r, [2, 3, 5])
      const m = pick(r, [1, 2, 3])
      const p = int(r, -4, 4)
      const q = int(r, -3, 6)
      const lhs = m === 1 ? shift(-p) : `${m}x ${p < 0 ? '-' : '+'} ${Math.abs(p)}`
      const exp = p === 0 ? (m === 1 ? 'x' : `${m}x`) : lhs
      return { statement: `Solve $${b}^{${exp}} = ${b}^{${q}}$.`, answer: `$x = ${frac(q - p, m)}$` }
    },
  },
  {
    id: 'logeq',
    name: 'Logarithmic equations',
    course: 'Pre-calculus',
    make: (r) => {
      // log_b(x) + log_b(x - d) = log_b(s(s-d)) with solution x = s
      const d = int(r, 1, 4)
      const s = d + int(r, 1, 5)
      const b = pick(r, [2, 3, 10])
      const prod = s * (s - d)
      return {
        statement: `Solve $\\log_{${b}} x + \\log_{${b}}(x - ${d}) = \\log_{${b}} ${prod}$.`,
        answer: `$x = ${s}$ (the other root, $x = ${-(s - d)}$, is not in the domain)`,
      }
    },
  },
  {
    id: 'geo',
    name: 'Geometric series',
    course: 'Calculus II',
    make: (r) => {
      const a = nz(r, 1, 9)
      const k = pick(r, [2, 3, 4, 5])
      const neg = r() < 0.4
      // sum a (±1/k)^n, n>=0 = a / (1 ∓ 1/k) = a k / (k ∓ 1)
      return {
        statement: `Find the sum of $\\displaystyle\\sum_{n=0}^{\\infty} ${a === 1 ? '' : a}\\left(${neg ? '-' : ''}\\frac{1}{${k}}\\right)^{n}$.`,
        answer: `$${frac(a * k, neg ? k + 1 : k - 1)}$`,
      }
    },
  },
  {
    id: 'usub',
    name: 'Substitution',
    course: 'Calculus II',
    make: (r) => {
      const c = nz(r, -5, 9)
      const n = int(r, 2, 6)
      const inner = `x^2 ${c < 0 ? '-' : '+'} ${Math.abs(c)}`
      return {
        statement: `Evaluate $\\displaystyle\\int x\\left(${inner}\\right)^{${n}}\\,dx$.`,
        answer: `$\\dfrac{(${inner})^{${n + 1}}}{${2 * (n + 1)}} + C$`,
      }
    },
  },
  {
    id: 'parts',
    name: 'Integration by parts',
    course: 'Calculus II',
    make: (r) => {
      const a = pick(r, [1, 2, 3, -1, -2])
      const kind = pick(r, ['exp', 'cos', 'sin'])
      const ax = a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`
      if (kind === 'exp') {
        // ∫ x e^{ax} = e^{ax}(x/a - 1/a^2)
        return {
          statement: `Evaluate $\\displaystyle\\int x e^{${ax}}\\,dx$.`,
          answer: `$e^{${ax}}\\left(${a === 1 ? 'x' : a === -1 ? '-x' : `${frac(1, a)}x`} - ${frac(1, a * a)}\\right) + C$`,
        }
      }
      if (kind === 'cos') {
        // ∫ x cos(ax) = x sin(ax)/a + cos(ax)/a^2
        return {
          statement: `Evaluate $\\displaystyle\\int x\\cos(${ax})\\,dx$.`,
          answer: `$${sumTerms([[frac(1, a), `x\\sin(${ax})`], [frac(1, a * a), `\\cos(${ax})`]])} + C$`,
        }
      }
      // ∫ x sin(ax) = -x cos(ax)/a + sin(ax)/a^2
      return {
        statement: `Evaluate $\\displaystyle\\int x\\sin(${ax})\\,dx$.`,
        answer: `$${sumTerms([[frac(-1, a), `x\\cos(${ax})`], [frac(1, a * a), `\\sin(${ax})`]])} + C$`,
      }
    },
  },
  {
    id: 'pf',
    name: 'Partial fractions',
    course: 'Calculus II',
    make: (r) => {
      const p = int(r, -4, 4)
      let q = int(r, -4, 4)
      while (q === p) q = int(r, -4, 4)
      const al = nz(r, -4, 4)
      const be = nz(r, -4, 4)
      // al/(x-p) + be/(x-q) = [(al+be)x - (al q + be p)] / ((x-p)(x-q))
      const num = poly([[al + be, 1], [-(al * q + be * p), 0]])
      const factor = (v: number) => (v === 0 ? 'x' : `(${shift(v)})`)
      const den = q === 0 ? `x${factor(p)}` : `${factor(p)}${factor(q)}` // write x(x-a), not (x)(x-a)
      return {
        statement: `Evaluate $\\displaystyle\\int \\frac{${num}}{${den}}\\,dx$.`,
        answer: `$${sumTerms([[String(al), `\\ln|${shift(p)}|`], [String(be), `\\ln|${shift(q)}|`]])} + C$`,
      }
    },
  },
  {
    id: 'radius',
    name: 'Radius of convergence',
    course: 'Calculus II',
    make: (r) => {
      const k = pick(r, [2, 3, 4, 5, 10])
      const form = pick(r, ['plain', 'n', 'over-n'])
      const term = form === 'plain' ? `\\frac{x^n}{${k}^n}` : form === 'n' ? `\\frac{n\\,x^n}{${k}^n}` : `\\frac{x^n}{n\\,${k}^n}`
      return {
        statement: `Find the radius of convergence of $\\displaystyle\\sum_{n=1}^{\\infty} ${term}$.`,
        answer: `$R = ${k}$`,
      }
    },
  },
  {
    id: 'improper',
    name: 'Improper integrals',
    course: 'Calculus II',
    make: (r) => {
      const a = pick(r, [1, 2, 3])
      const p = pick(r, [2, 3, 4, 0.5])
      if (p === 0.5)
        return { statement: `Does $\\displaystyle\\int_{${a}}^{\\infty} \\frac{dx}{\\sqrt{x}}$ converge? If so, find its value.`, answer: 'Diverges ($p = \\tfrac12 \\le 1$)' }
      // ∫_a^∞ x^{-p} dx = a^{1-p}/(p-1)
      return {
        statement: `Does $\\displaystyle\\int_{${a}}^{\\infty} \\frac{dx}{x^{${p}}}$ converge? If so, find its value.`,
        answer: `Converges to $${frac(1, (p - 1) * a ** (p - 1))}$`,
      }
    },
  },
]

/** Small seeded random generator so a worksheet can be regenerated identically. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

export function makeWorksheet(ids: string[], count: number, seed: number): WsProblem[] {
  const gens = GENERATORS.filter((g) => ids.includes(g.id))
  if (gens.length === 0) return []
  const rnd = seeded(seed)
  const out: WsProblem[] = []
  const seen = new Set<string>()
  for (let i = 0, tries = 0; out.length < count && tries < count * 20; tries++) {
    const p = gens[i % gens.length].make(rnd)
    if (seen.has(p.statement)) continue
    seen.add(p.statement)
    out.push(p)
    i++
  }
  return out
}

/** Turn a worksheet into a full LaTeX document. */
export function worksheetTex(title: string, course: string, problems: WsProblem[], withKey: boolean): string {
  const items = problems.map((p) => `  \\item ${p.statement}\n  \\vspace{2.5cm}`).join('\n')
  const key = problems.map((p) => `  \\item ${p.answer}`).join('\n')
  return String.raw`\documentclass[11pt]{article}
\usepackage[margin=2cm]{geometry}
\usepackage{amsmath,amssymb,enumitem}
\pagestyle{empty}

\begin{document}
\noindent\textbf{${course || 'Worksheet'}} \hfill ${title} \\
Name: \rule{6cm}{0.4pt} \hfill Date: \rule{3cm}{0.4pt}

\begin{enumerate}[label=\arabic*.]
${items}
\end{enumerate}
` + (withKey ? String.raw`
\newpage
\section*{Answer key}
\begin{enumerate}[label=\arabic*.]
${key}
\end{enumerate}
` : '') + String.raw`
\end{document}
`
}
