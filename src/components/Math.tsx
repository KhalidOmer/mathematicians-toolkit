import katex from 'katex'
import 'katex/dist/katex.min.css'

// Renders text with $inline$ and $$display$$ math. KaTeX runs with trust off,
// so the output is safe to inject even for AI-generated text.
const render = (tex: string, display: boolean) => {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore' })
  } catch {
    return tex
  }
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g)
  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (/^\$\$[\s\S]+\$\$$/.test(p)) return <span key={i} className="math-display" dangerouslySetInnerHTML={{ __html: render(p.slice(2, -2), true) }} />
        if (/^\\\[[\s\S]+\\\]$/.test(p)) return <span key={i} className="math-display" dangerouslySetInnerHTML={{ __html: render(p.slice(2, -2), true) }} />
        if (/^\$[^$]+\$$/.test(p)) return <span key={i} dangerouslySetInnerHTML={{ __html: render(p.slice(1, -1), false) }} />
        if (/^\\\([\s\S]+\\\)$/.test(p)) return <span key={i} dangerouslySetInnerHTML={{ __html: render(p.slice(2, -2), false) }} />
        return <span key={i}>{p}</span>
      })}
    </span>
  )
}

export function MathBlock({ tex }: { tex: string }) {
  return <div className="math-display" dangerouslySetInnerHTML={{ __html: render(tex, true) }} />
}
