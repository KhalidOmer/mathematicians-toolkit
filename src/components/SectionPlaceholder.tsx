import type { SectionInfo } from '../sections'
import PageIcon from './PageIcon'

export default function SectionPlaceholder({ section }: { section: SectionInfo }) {
  return (
    <section className="placeholder">
      <div className="card-head">
        <span className="card-icon"><PageIcon page={section.id} size={20} /></span>
        <h1>{section.label}</h1>
      </div>
      <p className="muted">{section.blurb}</p>
      <div className="panel">
        <h3>Coming in this section</h3>
        <ul>
          {section.comingSoon.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
