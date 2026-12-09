import Logo from './Logo'
import { switchProfile, useStore } from '../store'

export default function ProfilePicker({ onNew }: { onNew: () => void }) {
  const { profiles } = useStore()
  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="brand brand-lg">
          <Logo size={42} dark /> Mathematician's Toolkit
        </div>
        <p className="muted">Who's using the toolkit?</p>
        <div className="profile-list">
          {profiles.map((p) => (
            <button key={p.id} className="profile-btn" onClick={() => switchProfile(p.id)}>
              <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
              <span>
                <strong>{[p.title, p.name].filter(Boolean).join(' ')}</strong>
                <small>{p.field}</small>
              </span>
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={onNew}>
          + Add a profile
        </button>
      </div>
    </div>
  )
}
