// Graphs attached to small groups and rings: build the structure, build the graph,
// compute basic invariants, lay it out and export it as TikZ.

export interface Structure {
  kind: 'group' | 'ring'
  name: string // plain text, e.g. "D_6"
  tex: string // LaTeX, e.g. "D_{6}"
  labels: string[] // display labels (unicode)
  texLabels: string[] // LaTeX labels
  op: number[][] // group operation, or ring addition
  mul?: number[][] // ring multiplication
  zero: number // identity of op
}

export const MAX_ORDER = 120

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' }
const sup = (n: number) => String(n).split('').map((c) => SUP[c] ?? c).join('')
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const mod = (a: number, n: number) => ((a % n) + n) % n
const table = (n: number, f: (i: number, j: number) => number) => range(n).map((i) => range(n).map((j) => f(i, j)))

function checkOrder(n: number) {
  if (!Number.isInteger(n) || n < 1) throw new Error('Please choose a positive size.')
  if (n > MAX_ORDER) throw new Error(`That structure has ${n} elements. The explorer handles up to ${MAX_ORDER}.`)
}

// ---------- groups ----------

export function cyclicGroup(n: number): Structure {
  checkOrder(n)
  const l = range(n).map(String)
  return { kind: 'group', name: `Z_${n}`, tex: `\\mathbb{Z}_{${n}}`, labels: l, texLabels: l, op: table(n, (i, j) => (i + j) % n), zero: 0 }
}

export function productGroup(m: number, n: number): Structure {
  checkOrder(m * n)
  const l = range(m * n).map((k) => `(${Math.floor(k / n)},${k % n})`)
  return {
    kind: 'group',
    name: `Z_${m} × Z_${n}`,
    tex: `\\mathbb{Z}_{${m}}\\times\\mathbb{Z}_{${n}}`,
    labels: l,
    texLabels: l,
    op: table(m * n, (i, j) => ((Math.floor(i / n) + Math.floor(j / n)) % m) * n + ((i % n) + (j % n)) % n),
    zero: 0,
  }
}

/** Dihedral group of order 2n, elements r^a s^e stored as a + n e. */
export function dihedral(n: number): Structure {
  if (n < 3) throw new Error('Use n ≥ 3 for the dihedral group D_n (order 2n).')
  checkOrder(2 * n)
  const lab = (k: number, tex: boolean) => {
    const a = k % n
    const e = k >= n
    const r = a === 0 ? '' : a === 1 ? 'r' : tex ? `r^{${a}}` : `r${sup(a)}`
    return (r + (e ? 's' : '')) || 'e'
  }
  return {
    kind: 'group',
    name: `D_${n}`,
    tex: `D_{${n}}`,
    labels: range(2 * n).map((k) => lab(k, false)),
    texLabels: range(2 * n).map((k) => lab(k, true)),
    op: table(2 * n, (i, j) => {
      const [a, e] = [i % n, i >= n ? 1 : 0]
      const [b, f] = [j % n, j >= n ? 1 : 0]
      return mod(a + (e ? -b : b), n) + n * (e ^ f)
    }),
    zero: 0,
  }
}

function permutations(n: number): number[][] {
  if (n === 1) return [[0]]
  const out: number[][] = []
  for (const p of permutations(n - 1)) for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)])
  return out
}
const isEven = (p: number[]) => {
  let inv = 0
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) inv++
  return inv % 2 === 0
}
function cycles(p: number[]): string {
  const seen = new Set<number>()
  let s = ''
  for (let i = 0; i < p.length; i++) {
    if (seen.has(i) || p[i] === i) continue
    let c = ''
    for (let j = i; !seen.has(j); j = p[j]) (seen.add(j), (c += j + 1))
    s += `(${c})`
  }
  return s || 'e'
}

function permGroup(name: string, tex: string, perms: number[][]): Structure {
  checkOrder(perms.length)
  perms.sort((a, b) => cycles(a).length - cycles(b).length || cycles(a).localeCompare(cycles(b)))
  const idx = new Map(perms.map((p, i) => [p.join(','), i]))
  const l = perms.map(cycles)
  return {
    kind: 'group',
    name,
    tex,
    labels: l,
    texLabels: l,
    op: table(perms.length, (i, j) => idx.get(perms[j].map((x) => perms[i][x]).join(','))!), // (p∘q)(x) = p(q(x))
    zero: idx.get(range(perms[0].length).join(','))!,
  }
}
export const symmetric = (n: number) => {
  if (n < 2 || n > 5) throw new Error('Choose S_n with 2 ≤ n ≤ 5.')
  return permGroup(`S_${n}`, `S_{${n}}`, permutations(n))
}
export const alternating = (n: number) => {
  if (n < 3 || n > 5) throw new Error('Choose A_n with 3 ≤ n ≤ 5.')
  return permGroup(`A_${n}`, `A_{${n}}`, permutations(n).filter(isEven))
}

/** Quaternion group: index = 4·sign + unit, units 1, i, j, k. */
export function quaternion(): Structure {
  const U = ['1', 'i', 'j', 'k']
  // unit products: [result unit, sign]
  const T: [number, number][][] = [
    [[0, 0], [1, 0], [2, 0], [3, 0]],
    [[1, 0], [0, 1], [3, 0], [2, 1]],
    [[2, 0], [3, 1], [0, 1], [1, 0]],
    [[3, 0], [2, 0], [1, 1], [0, 1]],
  ]
  const l = range(8).map((k) => (k >= 4 ? '-' : '') + U[k % 4])
  return {
    kind: 'group',
    name: 'Q_8',
    tex: 'Q_{8}',
    labels: l,
    texLabels: l,
    op: table(8, (a, b) => {
      const [u, s] = T[a % 4][b % 4]
      return u + 4 * ((s + (a >= 4 ? 1 : 0) + (b >= 4 ? 1 : 0)) % 2)
    }),
    zero: 0,
  }
}

// ---------- rings (all commutative with 1) ----------

export function zn(n: number): Structure {
  if (n < 2) throw new Error('Choose n ≥ 2.')
  return { ...cyclicGroup(n), kind: 'ring', mul: table(n, (i, j) => (i * j) % n) }
}

export function productRing(m: number, n: number): Structure {
  if (m < 2 || n < 2) throw new Error('Choose m, n ≥ 2.')
  const g = productGroup(m, n)
  return { ...g, kind: 'ring', mul: table(m * n, (i, j) => ((Math.floor(i / n) * Math.floor(j / n)) % m) * n + ((i % n) * (j % n)) % n) }
}

/** Gaussian integers mod n: a + bi stored as a·n + b. */
export function gaussian(n: number): Structure {
  if (n < 2) throw new Error('Choose n ≥ 2.')
  checkOrder(n * n)
  const lab = (k: number) => {
    const [a, b] = [Math.floor(k / n), k % n]
    if (b === 0) return String(a)
    const bi = b === 1 ? 'i' : `${b}i`
    return a === 0 ? bi : `${a}+${bi}`
  }
  const l = range(n * n).map(lab)
  return {
    kind: 'ring',
    name: `Z_${n}[i]`,
    tex: `\\mathbb{Z}_{${n}}[i]`,
    labels: l,
    texLabels: l,
    op: table(n * n, (x, y) => ((Math.floor(x / n) + Math.floor(y / n)) % n) * n + ((x % n) + (y % n)) % n),
    mul: table(n * n, (x, y) => {
      const [a, b, c, d] = [Math.floor(x / n), x % n, Math.floor(y / n), y % n]
      return mod(a * c - b * d, n) * n + mod(a * d + b * c, n)
    }),
    zero: 0,
  }
}

// ---------- graphs ----------

export interface Graph {
  vertices: number[] // element indices
  adj: boolean[][] // indexed by position in vertices
}

export interface GraphKind {
  id: string
  label: string
  on: 'group' | 'ring'
  definition: string // with $…$ math
  dropIdentity?: boolean // offers "remove identity"
}

export const GRAPH_KINDS: GraphKind[] = [
  { id: 'power', label: 'Power graph', on: 'group', dropIdentity: true, definition: 'Vertices: all elements of $G$. Edge $x \\sim y$ when one is a power of the other.' },
  { id: 'enhanced', label: 'Enhanced power graph', on: 'group', dropIdentity: true, definition: 'Vertices: all elements of $G$. Edge $x \\sim y$ when $\\langle x, y\\rangle$ is cyclic.' },
  { id: 'commuting', label: 'Commuting graph', on: 'group', definition: 'Vertices: $G \\setminus Z(G)$. Edge $x \\sim y$ when $xy = yx$.' },
  { id: 'noncommuting', label: 'Non-commuting graph', on: 'group', definition: 'Vertices: $G \\setminus Z(G)$. Edge $x \\sim y$ when $xy \\ne yx$.' },
  { id: 'zerodivisor', label: 'Zero-divisor graph', on: 'ring', definition: 'Vertices: nonzero zero-divisors $Z(R)^*$. Edge $x \\sim y$ when $xy = 0$.' },
  { id: 'unit', label: 'Unit graph', on: 'ring', definition: 'Vertices: all elements of $R$. Edge $x \\sim y$ when $x + y$ is a unit.' },
  { id: 'unitary', label: 'Unitary Cayley graph', on: 'ring', definition: 'Vertices: all elements of $R$. Edge $x \\sim y$ when $x - y$ is a unit.' },
  { id: 'total', label: 'Total graph', on: 'ring', definition: 'Vertices: all elements of $R$. Edge $x \\sim y$ when $x + y \\in Z(R)$.' },
]

function cyclicSubgroup(s: Structure, x: number): Set<number> {
  const out = new Set<number>([s.zero])
  for (let y = x; !out.has(y); y = s.op[y][x]) out.add(y)
  return out
}

function ringInfo(s: Structure) {
  const n = s.labels.length
  const mul = s.mul!
  const one = range(n).find((u) => range(n).every((x) => mul[u][x] === x))!
  const units = new Set(range(n).filter((x) => range(n).some((y) => mul[x][y] === one)))
  const zd = new Set(range(n).filter((x) => range(n).some((y) => y !== s.zero && mul[x][y] === s.zero))) // includes 0
  const neg = range(n).map((x) => range(n).find((y) => s.op[x][y] === s.zero)!)
  return { units, zd, neg }
}

export function buildGraph(s: Structure, kind: string, dropIdentity = false): Graph {
  const n = s.labels.length
  let vertices = range(n)
  let edge: (x: number, y: number) => boolean
  if (kind === 'power' || kind === 'enhanced') {
    const cyc = range(n).map((x) => cyclicSubgroup(s, x))
    if (kind === 'power') edge = (x, y) => cyc[y].has(x) || cyc[x].has(y)
    else edge = (x, y) => cyc.some((c) => c.has(x) && c.has(y))
    if (dropIdentity) vertices = vertices.filter((x) => x !== s.zero)
  } else if (kind === 'commuting' || kind === 'noncommuting') {
    const comm = (x: number, y: number) => s.op[x][y] === s.op[y][x]
    vertices = vertices.filter((x) => !range(n).every((y) => comm(x, y)))
    edge = kind === 'commuting' ? comm : (x, y) => !comm(x, y)
  } else {
    const { units, zd, neg } = ringInfo(s)
    if (kind === 'zerodivisor') {
      vertices = vertices.filter((x) => x !== s.zero && zd.has(x))
      edge = (x, y) => s.mul![x][y] === s.zero
    } else if (kind === 'unit') edge = (x, y) => units.has(s.op[x][y])
    else if (kind === 'unitary') edge = (x, y) => units.has(s.op[x][neg[y]])
    else edge = (x, y) => zd.has(s.op[x][y])
  }
  const adj = vertices.map((x, i) => vertices.map((y, j) => i !== j && edge(x, y)))
  return { vertices, adj }
}

// ---------- invariants ----------

export interface Invariants {
  order: number
  size: number
  minDeg: number
  maxDeg: number
  degrees: [number, number][] // [degree, how many vertices]
  components: number
  diameter: number | null // null = infinite (disconnected)
  girth: number | null // null = no cycle
  clique: number | null // null = too slow to compute
  independence: number | null
  bipartite: boolean
  complete: boolean
  regular: boolean
  isolated: number
}

const nbrs = (g: Graph) => g.adj.map((row) => row.flatMap((b, j) => (b ? [j] : [])))

function bfs(nb: number[][], s: number): number[] {
  const d = new Array(nb.length).fill(-1)
  d[s] = 0
  const q = [s]
  for (let h = 0; h < q.length; h++) for (const v of nb[q[h]]) if (d[v] < 0) (d[v] = d[q[h]] + 1), q.push(v)
  return d
}

function girth(nb: number[][]): number | null {
  let best = Infinity
  for (let s = 0; s < nb.length; s++) {
    const d = new Array(nb.length).fill(-1)
    const par = new Array(nb.length).fill(-1)
    d[s] = 0
    const q = [s]
    for (let h = 0; h < q.length; h++) {
      const u = q[h]
      for (const v of nb[u]) {
        if (d[v] < 0) (d[v] = d[u] + 1), (par[v] = u), q.push(v)
        else if (par[u] !== v) best = Math.min(best, d[u] + d[v] + 1)
      }
    }
  }
  return best === Infinity ? null : best
}

/** Largest clique (Bron–Kerbosch with pivoting); null if it takes too long. */
function maxClique(adj: boolean[][], budget = 400000): number | null {
  const n = adj.length
  let best = 0
  let calls = 0
  const rec = (r: number, p: number[], x: number[]): boolean => {
    if (++calls > budget) return false
    if (p.length === 0 && x.length === 0) return (best = Math.max(best, r)), true
    if (r + p.length <= best) return true
    const pivot = [...p, ...x].reduce((a, u) => (p.filter((v) => adj[u][v]).length > p.filter((v) => adj[a][v]).length ? u : a))
    for (const v of p.filter((v) => !adj[pivot][v])) {
      if (!rec(r + 1, p.filter((w) => adj[v][w]), x.filter((w) => adj[v][w]))) return false
      p = p.filter((w) => w !== v)
      x = [...x, v]
    }
    return true
  }
  return rec(0, range(n), []) ? best : null
}

export function invariants(g: Graph): Invariants {
  const n = g.vertices.length
  const nb = nbrs(g)
  const deg = nb.map((x) => x.length)
  const counts = new Map<number, number>()
  deg.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1))
  // components and diameter
  const comp = new Array(n).fill(-1)
  let components = 0
  for (let s = 0; s < n; s++) if (comp[s] < 0) bfs(nb, s).forEach((d, v) => d >= 0 && (comp[v] = components)), components++
  let diameter: number | null = null
  if (components === 1) diameter = n ? Math.max(...range(n).map((s) => Math.max(...bfs(nb, s)))) : 0
  // bipartite
  const color = new Array(n).fill(-1)
  let bipartite = true
  for (let s = 0; s < n && bipartite; s++) {
    if (color[s] >= 0) continue
    color[s] = 0
    const q = [s]
    for (let h = 0; h < q.length && bipartite; h++)
      for (const v of nb[q[h]]) {
        if (color[v] < 0) (color[v] = 1 - color[q[h]]), q.push(v)
        else if (color[v] === color[q[h]]) bipartite = false
      }
  }
  const size = deg.reduce((a, b) => a + b, 0) / 2
  const complement = g.adj.map((row, i) => row.map((b, j) => i !== j && !b))
  return {
    order: n,
    size,
    minDeg: n ? Math.min(...deg) : 0,
    maxDeg: n ? Math.max(...deg) : 0,
    degrees: [...counts].sort((a, b) => a[0] - b[0]),
    components,
    diameter,
    girth: girth(nb),
    clique: maxClique(g.adj),
    independence: maxClique(complement),
    bipartite,
    complete: size === (n * (n - 1)) / 2,
    regular: counts.size <= 1,
    isolated: deg.filter((d) => d === 0).length,
  }
}

// ---------- layout and export ----------

export type Pt = [number, number]

export function circleLayout(n: number): Pt[] {
  return range(n).map((i) => [Math.cos((2 * Math.PI * i) / n - Math.PI / 2), Math.sin((2 * Math.PI * i) / n - Math.PI / 2)])
}

/** Spring layout (Fruchterman–Reingold), deterministic; coordinates in [-1, 1]. */
export function springLayout(adj: boolean[][]): Pt[] {
  const n = adj.length
  if (n <= 2) return circleLayout(n)
  const pos = circleLayout(n).map(([x, y], i) => [x + 0.01 * Math.sin(i * 7.3), y + 0.01 * Math.cos(i * 3.1)] as Pt)
  const k = Math.sqrt(4 / n)
  let t = 0.2
  for (let it = 0; it < 300; it++) {
    const disp = pos.map(() => [0, 0])
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = pos[i][0] - pos[j][0]
        const dy = pos[i][1] - pos[j][1]
        const d = Math.max(Math.hypot(dx, dy), 0.01)
        let f = (k * k) / d
        if (adj[i][j]) f -= (d * d) / k
        disp[i][0] += (dx / d) * f
        disp[i][1] += (dy / d) * f
        disp[j][0] -= (dx / d) * f
        disp[j][1] -= (dy / d) * f
      }
    for (let i = 0; i < n; i++) {
      const d = Math.max(Math.hypot(disp[i][0], disp[i][1]), 0.01)
      pos[i][0] += (disp[i][0] / d) * Math.min(d, t) - pos[i][0] * 0.01
      pos[i][1] += (disp[i][1] / d) * Math.min(d, t) - pos[i][1] * 0.01
    }
    t *= 0.985
  }
  // normalise into [-1, 1]
  const xs = pos.map((p) => p[0])
  const ys = pos.map((p) => p[1])
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 || 1
  return pos.map(([x, y]) => [(x - cx) / r, (y - cy) / r])
}

export function tikz(s: Structure, g: Graph, pos: Pt[]): string {
  const scale = g.vertices.length > 20 ? 4 : 3
  const lines = [
    `% ${s.name}: ${g.vertices.length} vertices`,
    `\\begin{tikzpicture}[every node/.style={circle, draw, fill=white, inner sep=1.5pt, font=\\scriptsize}]`,
    ...g.vertices.map((v, i) => `  \\node (v${i}) at (${(pos[i][0] * scale).toFixed(2)}, ${(-pos[i][1] * scale).toFixed(2)}) {$${s.texLabels[v]}$};`),
  ]
  for (let i = 0; i < g.vertices.length; i++) for (let j = i + 1; j < g.vertices.length; j++) if (g.adj[i][j]) lines.push(`  \\draw (v${i}) -- (v${j});`)
  lines.push('\\end{tikzpicture}')
  return lines.join('\n')
}

// ---------- structure menu ----------

export interface StructureOption {
  id: string
  label: string
  kind: 'group' | 'ring'
  params: ('n' | 'm')[]
  make: (n: number, m: number) => Structure
}

export const STRUCTURES: StructureOption[] = [
  { id: 'zn-ring', label: 'ℤₙ (ring)', kind: 'ring', params: ['n'], make: (n) => zn(n) },
  { id: 'zmzn-ring', label: 'ℤₘ × ℤₙ (ring)', kind: 'ring', params: ['m', 'n'], make: (n, m) => productRing(m, n) },
  { id: 'gauss', label: 'ℤₙ[i] (Gaussian integers mod n)', kind: 'ring', params: ['n'], make: (n) => gaussian(n) },
  { id: 'zn-group', label: 'ℤₙ (cyclic group)', kind: 'group', params: ['n'], make: (n) => cyclicGroup(n) },
  { id: 'zmzn-group', label: 'ℤₘ × ℤₙ (group)', kind: 'group', params: ['m', 'n'], make: (n, m) => productGroup(m, n) },
  { id: 'dihedral', label: 'Dₙ (dihedral, order 2n)', kind: 'group', params: ['n'], make: (n) => dihedral(n) },
  { id: 'symmetric', label: 'Sₙ (symmetric)', kind: 'group', params: ['n'], make: (n) => symmetric(n) },
  { id: 'alternating', label: 'Aₙ (alternating)', kind: 'group', params: ['n'], make: (n) => alternating(n) },
  { id: 'quaternion', label: 'Q₈ (quaternion)', kind: 'group', params: [], make: () => quaternion() },
]
