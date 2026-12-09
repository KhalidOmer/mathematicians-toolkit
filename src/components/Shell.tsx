import type { Profile } from '../types'
import { SECTIONS } from '../sections'
import { useHashRoute } from '../useHashRoute'
import TopBar from './TopBar'
import Home from './Home'
import SectionPlaceholder from './SectionPlaceholder'

interface Props {
  profile: Profile
  onEditProfile: () => void
  onNewProfile: () => void
}

export default function Shell({ profile, onEditProfile, onNewProfile }: Props) {
  const [route, go] = useHashRoute()
  const section = SECTIONS.find((s) => s.id === route)

  return (
    <div className="shell">
      <TopBar profile={profile} onEditProfile={onEditProfile} onNewProfile={onNewProfile} onHome={() => go('home')} />
      <nav className="nav" aria-label="Sections">
        <button className={route === 'home' ? 'active' : ''} onClick={() => go('home')}>
          <span className="nav-icon">⌂</span>
          <span className="nav-label">Home</span>
        </button>
        {SECTIONS.map((s) => (
          <button key={s.id} className={route === s.id ? 'active' : ''} onClick={() => go(s.id)}>
            <span className="nav-icon">{s.icon}</span>
            <span className="nav-label">{s.label}</span>
          </button>
        ))}
      </nav>
      <main className="main">{section ? <SectionPlaceholder section={section} /> : <Home profile={profile} onOpen={go} />}</main>
    </div>
  )
}
