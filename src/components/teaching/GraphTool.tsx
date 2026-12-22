import { useMemo, useRef, useState } from 'react'
import { save as store } from '../../storage'
import { compile } from 'mathjs'
import { go } from '../../useHashRoute'

const COLORS = ['#8b5a2b', '#1a1512', '#2f7d6d', '#b5651d']
const W = 800
const H = 520

interface Fn {
  expr: string
  on: boolean
}

function niceStep(range: number) {
  const raw = range / 10
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}

function ticks(a: number, b: number, s: number) {
  const out: number[] = []
  for (let v = Math.ceil(a / s) * s; v <= b && out.length < 60; v += s) out.push(Number(v.toFixed(10)))
  return out
}

export default function GraphTool() {
  const [fns, setFns] = useState<Fn[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mt.graph.fns') ?? '') as Fn[]
    } catch {
      return [
        { expr: 'sin(x)', on: true },
        { expr: 'x^2/4 - 1', on: true },
      ]
    }
  })
  const [xr, setXr] = useState<[number, number]>([-6, 6])
  const svg = useRef<SVGSVGElement>(null)

  const save = (next: Fn[]) => {
    setFns(next)
    store('mt.graph.fns', JSON.stringify(next))
  }

  const plots = useMemo(() => {
    const [x0, x1] = xr
    const N = 600
    return fns.map((f) => {
      if (!f.on || !f.expr.trim() || !(x1 > x0)) return { pts: [] as [number, number][], err: '' }
      try {
        const code = compile(f.expr.replace(/^\s*y\s*=/, ''))
        const pts: [number, number][] = []
        for (let i = 0; i <= N; i++) {
          const x = x0 + ((x1 - x0) * i) / N
          let y = NaN
          try {
            y = Number(code.evaluate({ x }))
          } catch {
            /* outside domain */
          }
          pts.push([x, y])
        }
        return { pts, err: '' }
      } catch (e) {
        return { pts: [], err: (e as Error).message }
      }
    })
  }, [fns, xr])

  // y-range: fit finite values, ignoring huge spikes
  const [y0, y1] = useMemo(() => {
    const ys = plots
      .flatMap((p) => p.pts.map(([, y]) => y))
      .filter((y) => Number.isFinite(y))
      .sort((a, b) => a - b)
    if (ys.length === 0) return [-5, 5]
    let lo = ys[Math.floor(ys.length * 0.02)]
    let hi = ys[Math.ceil(ys.length * 0.98) - 1]
    if (hi - lo < 1e-9) {
      lo -= 1
      hi += 1
    }
    const pad = (hi - lo) * 0.1
    return [lo - pad, hi + pad]
  }, [plots])

  const sx = (x: number) => ((x - xr[0]) / (xr[1] - xr[0])) * W
  const sy = (y: number) => H - ((y - y0) / (y1 - y0)) * H
  const xStep = niceStep(xr[1] - xr[0])
  const yStep = niceStep(y1 - y0)

  const path = (pts: [number, number][]) => {
    let d = ''
    let pen = false
    const span = y1 - y0
    for (const [x, y] of pts) {
      if (!Number.isFinite(y) || y < y0 - span * 5 || y > y1 + span * 5) {
        pen = false
        continue
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`
      pen = true
    }
    return d
  }

  const zoom = (f: number) => {
    const c = (xr[0] + xr[1]) / 2
    const h = ((xr[1] - xr[0]) / 2) * f
    setXr([c - h, c + h])
  }

  const download = () => {
    if (!svg.current) return
    const blob = new Blob([new XMLSerializer().serializeToString(svg.current)], { type: 'image/svg+xml' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'graph.svg'
    a.click()
  }

  const labelY = Math.min(H - 6, Math.max(14, sy(0) + 16))
  const labelX = Math.min(W - 30, Math.max(6, sx(0) + 6))

  return (
    <section>
      <button className="back" onClick={() => go('teaching')}>
        ← My teaching
      </button>
      <div className="page-head">
        <h1>Graph plotter</h1>
        <div className="head-actions">
          <button className="btn ghost" onClick={download}>
            Download (SVG)
          </button>
        </div>
      </div>
      <div className="graph-layout">
        <div className="graph-fns">
          {fns.map((f, i) => (
            <div key={i} className="fn-row">
              <input
                type="checkbox"
                checked={f.on}
                onChange={(e) => save(fns.map((g, j) => (j === i ? { ...g, on: e.target.checked } : g)))}
                style={{ accentColor: COLORS[i] }}
                aria-label="Show"
              />
              <span className="fn-label" style={{ color: COLORS[i] }}>
                y =
              </span>
              <input
                value={f.expr}
                onChange={(e) => save(fns.map((g, j) => (j === i ? { ...g, expr: e.target.value } : g)))}
                spellCheck={false}
                placeholder="e.g. x^3 - 2x"
              />
              <button className="icon-btn" onClick={() => save(fns.filter((_, j) => j !== i))} aria-label="Remove">
                ×
              </button>
              {plots[i]?.err && <small className="fn-err">{plots[i].err}</small>}
            </div>
          ))}
          {fns.length < COLORS.length && (
            <button className="btn ghost sm" onClick={() => save([...fns, { expr: '', on: true }])}>
              + Add function
            </button>
          )}
          <div className="row">
            <label>
              x from
              <input type="number" value={xr[0]} onChange={(e) => setXr([Number(e.target.value), xr[1]])} />
            </label>
            <label>
              to
              <input type="number" value={xr[1]} onChange={(e) => setXr([xr[0], Number(e.target.value)])} />
            </label>
          </div>
          <div className="row">
            <button className="btn ghost sm" onClick={() => zoom(0.5)}>
              Zoom in
            </button>
            <button className="btn ghost sm" onClick={() => zoom(2)}>
              Zoom out
            </button>
          </div>
          <p className="hint small">Use x as the variable: sin(x), exp(x), log(x), sqrt(x), abs(x), x^2, pi, e.</p>
        </div>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="graph" xmlns="http://www.w3.org/2000/svg">
          <rect width={W} height={H} fill="#fff" />
          {ticks(xr[0], xr[1], xStep).map((v) => (
            <g key={'x' + v}>
              <line x1={sx(v)} x2={sx(v)} y1={0} y2={H} stroke="#efe6da" />
              {v !== 0 && (
                <text x={sx(v)} y={labelY} fontSize="12" textAnchor="middle" fill="#6b5d50">
                  {v}
                </text>
              )}
            </g>
          ))}
          {ticks(y0, y1, yStep).map((v) => (
            <g key={'y' + v}>
              <line x1={0} x2={W} y1={sy(v)} y2={sy(v)} stroke="#efe6da" />
              {v !== 0 && (
                <text x={labelX} y={sy(v) - 4} fontSize="12" fill="#6b5d50">
                  {v}
                </text>
              )}
            </g>
          ))}
          {y0 < 0 && y1 > 0 && <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="#1a1512" strokeWidth="1.2" />}
          {xr[0] < 0 && xr[1] > 0 && <line x1={sx(0)} x2={sx(0)} y1={0} y2={H} stroke="#1a1512" strokeWidth="1.2" />}
          {plots.map((p, i) => (
            <path key={i} d={path(p.pts)} fill="none" stroke={COLORS[i]} strokeWidth="2.5" strokeLinejoin="round" />
          ))}
        </svg>
      </div>
    </section>
  )
}
