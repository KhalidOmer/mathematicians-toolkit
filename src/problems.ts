// Built-in problem bank, used when no AI is connected (and as an instant fallback).
// "students" = Pre-calculus / Calculus II level; "research" = algebra & graph theory.

export interface Problem {
  id: string
  level: 'students' | 'research'
  topic: string
  statement: string // may contain $…$ LaTeX
  hint: string
  answer: string
  source?: 'bank' | 'ai'
}

export const BANK: Problem[] = [
  { id: 's1', level: 'students', topic: 'Integration by parts', statement: 'Evaluate $\\displaystyle\\int x e^{x}\\,dx$.', hint: 'Take $u = x$ and $dv = e^x\\,dx$.', answer: '$xe^x - e^x + C$' },
  { id: 's2', level: 'students', topic: 'Trigonometric integrals', statement: 'Evaluate $\\displaystyle\\int_0^{\\pi/2} \\sin^3 x\\,dx$.', hint: 'Write $\\sin^3 x = \\sin x\\,(1-\\cos^2 x)$ and substitute $u=\\cos x$.', answer: '$\\tfrac{2}{3}$' },
  { id: 's3', level: 'students', topic: 'Partial fractions', statement: 'Evaluate $\\displaystyle\\int \\frac{3x+5}{(x+1)(x+2)}\\,dx$.', hint: 'Find $A, B$ with $\\frac{3x+5}{(x+1)(x+2)} = \\frac{A}{x+1} + \\frac{B}{x+2}$.', answer: '$2\\ln|x+1| + \\ln|x+2| + C$' },
  { id: 's4', level: 'students', topic: 'Partial fractions', statement: 'Evaluate $\\displaystyle\\int \\frac{dx}{x^2-1}$.', hint: '$\\frac{1}{x^2-1} = \\frac12\\left(\\frac{1}{x-1} - \\frac{1}{x+1}\\right)$.', answer: '$\\tfrac12 \\ln\\left|\\frac{x-1}{x+1}\\right| + C$' },
  { id: 's5', level: 'students', topic: 'Improper integrals', statement: 'Evaluate $\\displaystyle\\int_1^{\\infty} \\frac{\\ln x}{x^2}\\,dx$.', hint: 'Integrate by parts with $u = \\ln x$, then take the limit.', answer: '$1$' },
  { id: 's6', level: 'students', topic: 'Telescoping series', statement: 'Find the sum of $\\displaystyle\\sum_{n=1}^{\\infty} \\frac{1}{n^2+n}$.', hint: '$\\frac{1}{n(n+1)} = \\frac1n - \\frac{1}{n+1}$.', answer: '$1$' },
  { id: 's7', level: 'students', topic: 'Arc length', statement: 'Find the length of the curve $y = \\tfrac23 x^{3/2}$ for $0 \\le x \\le 3$.', hint: '$L = \\int_0^3 \\sqrt{1 + (y\')^2}\\,dx$ and $y\' = \\sqrt{x}$.', answer: '$\\tfrac{14}{3}$' },
  { id: 's8', level: 'students', topic: 'Power series', statement: 'Find the interval of convergence of $\\displaystyle\\sum_{n=1}^{\\infty} \\frac{x^n}{n\\,2^n}$.', hint: 'Ratio test gives the radius; check both endpoints separately.', answer: '$[-2, 2)$ (radius $2$)' },
  { id: 's9', level: 'students', topic: 'Taylor series', statement: 'Write the Maclaurin series of $\\dfrac{1}{1+x^2}$ and state where it converges.', hint: 'Substitute $-x^2$ into the geometric series $\\frac{1}{1-u}$.', answer: '$\\sum_{n\\ge0} (-1)^n x^{2n}$ for $|x|<1$' },
  { id: 's10', level: 'students', topic: 'Limits with series', statement: 'Compute $\\displaystyle\\lim_{x\\to 0} \\frac{\\sin x - x}{x^3}$.', hint: 'Use $\\sin x = x - \\frac{x^3}{6} + \\cdots$.', answer: '$-\\tfrac16$' },
  { id: 's11', level: 'students', topic: 'Volumes', statement: 'The region under $y = \\sqrt{x}$, $0 \\le x \\le 4$, is rotated about the $x$-axis. Find the volume.', hint: 'Disk method: $V = \\pi\\int_0^4 (\\sqrt x)^2\\,dx$.', answer: '$8\\pi$' },
  { id: 's12', level: 'students', topic: 'Alternating series', statement: 'Does $\\displaystyle\\sum_{n=1}^{\\infty} \\frac{(-1)^n}{\\sqrt n}$ converge absolutely, conditionally, or not at all?', hint: 'Alternating series test for the series; $p$-series for the absolute values.', answer: 'Conditionally' },
  { id: 's13', level: 'students', topic: 'Substitution', statement: 'Evaluate $\\displaystyle\\int_0^1 \\frac{x}{\\sqrt{1+x^2}}\\,dx$.', hint: 'Let $u = 1 + x^2$.', answer: '$\\sqrt2 - 1$' },
  { id: 's14', level: 'students', topic: 'Logarithms', statement: 'Solve $\\log_2 x + \\log_2(x-2) = 3$.', hint: 'Combine into $\\log_2\\big(x(x-2)\\big)$ and check the domain.', answer: '$x = 4$' },
  { id: 's15', level: 'students', topic: 'Trigonometric equations', statement: 'Solve $2\\cos^2 x - \\cos x - 1 = 0$ for $0 \\le x < 2\\pi$.', hint: 'Factor as a quadratic in $\\cos x$.', answer: '$x = 0,\\ \\tfrac{2\\pi}{3},\\ \\tfrac{4\\pi}{3}$' },
  { id: 's16', level: 'students', topic: 'Inverse functions', statement: 'Find $f^{-1}(x)$ for $f(x) = \\dfrac{2x+1}{x-3}$.', hint: 'Solve $y = \\frac{2x+1}{x-3}$ for $x$.', answer: '$f^{-1}(x) = \\dfrac{3x+1}{x-2}$' },
  { id: 's17', level: 'students', topic: 'Domains', statement: 'Find the domain of $f(x) = \\sqrt{\\dfrac{x-1}{x+2}}$.', hint: 'Sign chart for $\\frac{x-1}{x+2} \\ge 0$.', answer: '$(-\\infty, -2) \\cup [1, \\infty)$' },
  { id: 's18', level: 'students', topic: 'Exponential equations', statement: 'Solve $e^{2x} - 5e^{x} + 6 = 0$.', hint: 'Let $u = e^x$.', answer: '$x = \\ln 2$ or $x = \\ln 3$' },
  { id: 's19', level: 'students', topic: 'Quadratics', statement: 'Find the vertex of $y = 2x^2 - 8x + 3$ and say whether it is a maximum or minimum.', hint: 'Complete the square or use $x = -\\frac{b}{2a}$.', answer: '$(2, -5)$, a minimum' },
  { id: 's20', level: 'students', topic: 'Geometric series', statement: 'Find the sum $3 + \\tfrac32 + \\tfrac34 + \\tfrac38 + \\cdots$.', hint: '$\\sum a r^n = \\frac{a}{1-r}$ for $|r| < 1$.', answer: '$6$' },
  { id: 'r1', level: 'research', topic: 'Zero-divisor graphs', statement: 'Describe the zero-divisor graph $\\Gamma(\\mathbb{Z}_{p^2})$ for a prime $p$.', hint: 'The nonzero zero-divisors are the nonzero multiples of $p$.', answer: 'The complete graph $K_{p-1}$' },
  { id: 'r2', level: 'research', topic: 'Zero-divisor graphs', statement: 'For distinct primes $p, q$, identify $\\Gamma(\\mathbb{Z}_p \\times \\mathbb{Z}_q)$.', hint: 'Zero-divisors are $(a,0)$ and $(0,b)$ with $a,b \\neq 0$.', answer: 'The complete bipartite graph $K_{p-1,\\,q-1}$' },
  { id: 'r3', level: 'research', topic: 'Zero-divisor graphs', statement: 'Prove that the zero-divisor graph of a commutative ring is connected with diameter at most $3$.', hint: 'Given zero-divisors $x, y$, look for a common annihilator, or use $xy$ itself.', answer: 'This is the Anderson–Livingston theorem (1999).' },
  { id: 'r4', level: 'research', topic: 'Non-commuting graphs', statement: 'Draw the non-commuting graph of $S_3$ and count its edges.', hint: 'Vertices are the 5 non-central elements; the two 3-cycles commute.', answer: '$K_5$ minus one edge: $9$ edges' },
  { id: 'r5', level: 'research', topic: 'Power graphs', statement: 'For which $n$ is the power graph of $\\mathbb{Z}_n$ complete?', hint: 'Think about when every pair of elements has one a power of the other.', answer: 'Exactly when $n$ is a prime power' },
  { id: 'r6', level: 'research', topic: 'Group theory', statement: 'Show that every group of order $p^2$ ($p$ prime) is abelian.', hint: 'The center of a $p$-group is nontrivial; consider $G/Z(G)$.', answer: 'If $G/Z(G)$ is cyclic then $G$ is abelian.' },
  { id: 'r7', level: 'research', topic: 'Group theory', statement: 'How many elements of order $2$ are there in $S_4$?', hint: 'Count transpositions and products of two disjoint transpositions.', answer: '$6 + 3 = 9$' },
  { id: 'r8', level: 'research', topic: 'Spanning trees', statement: 'How many spanning trees does $K_4$ have? State the general formula.', hint: "Cayley's formula.", answer: '$16$; in general $n^{n-2}$' },
  { id: 'r9', level: 'research', topic: 'Spectral graph theory', statement: 'Find all eigenvalues of the cycle $C_n$.', hint: '$C_n$ is a Cayley graph of $\\mathbb{Z}_n$; use characters $k \\mapsto \\omega^{jk}$.', answer: '$2\\cos\\!\\left(\\frac{2\\pi j}{n}\\right)$, $j = 0, \\dots, n-1$' },
  { id: 'r10', level: 'research', topic: 'Graph theory', statement: 'Prove that every graph has an even number of vertices of odd degree.', hint: 'Handshake lemma: $\\sum \\deg v = 2|E|$.', answer: 'The sum of degrees is even, so odd degrees come in pairs.' },
  { id: 'r11', level: 'research', topic: 'Graph theory', statement: 'Show that the Petersen graph is not Hamiltonian.', hint: 'A Hamiltonian cycle plus a perfect matching would give a 3-edge-colouring.', answer: 'It has chromatic index 4, so no Hamiltonian cycle exists.' },
  { id: 'r12', level: 'research', topic: 'Trees', statement: 'Prove that every tree with $n \\ge 2$ vertices has at least two leaves.', hint: 'Consider a longest path.', answer: 'Both ends of a longest path must be leaves.' },
]

/** Same problem all day; changes each day. */
export function bankProblem(date: string, pref: 'mine' | 'students' | 'mix'): Problem {
  const n = Number(date.replaceAll('-', ''))
  const level = pref === 'mine' ? 'research' : pref === 'students' ? 'students' : n % 2 === 0 ? 'students' : 'research'
  const pool = BANK.filter((p) => p.level === level)
  return { ...pool[(n * 7919) % pool.length], source: 'bank' }
}
