// App mark: a small graph (K4 drawn as a triangle with a centre vertex),
// a nod to graph theory. Original artwork; avoids common symbols like Σ or π.
export default function Logo({ size = 34, dark = false }: { size?: number; dark?: boolean }) {
  // Colours follow the picked theme (CSS variables), with brown fallbacks.
  const bg = dark ? 'var(--navy, #1a1512)' : 'var(--sky-2, #e8d9c4)'
  const edge = dark ? 'var(--sky-2, #e8d9c4)' : 'var(--navy, #1a1512)'
  const node = 'var(--blue, #8b5a2b)'
  const pts = [
    [32, 11],
    [11, 50],
    [53, 50],
  ]
  const c = [32, 37]
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-svg">
      <rect width="64" height="64" rx="15" style={{ fill: bg }} />
      <g style={{ stroke: edge }} strokeWidth="3" strokeLinecap="round">
        <polygon points={pts.map((p) => p.join(',')).join(' ')} fill="none" strokeLinejoin="round" />
        {pts.map(([x, y]) => (
          <line key={`${x}${y}`} x1={c[0]} y1={c[1]} x2={x} y2={y} />
        ))}
      </g>
      {[...pts, c].map(([x, y]) => (
        <circle key={`n${x}${y}`} cx={x} cy={y} r="5.5" style={{ fill: node, stroke: bg }} strokeWidth="2" />
      ))}
    </svg>
  )
}
