import type { Profile } from '../types'
import { SECTIONS } from '../sections'
import { go, useHashRoute } from '../useHashRoute'
import TopBar from './TopBar'
import Home from './Home'
import SectionPlaceholder from './SectionPlaceholder'
import Teaching from './teaching/Teaching'
import Research from './research/Research'
import Reading from './reading/Reading'
import News from './news/News'
import Settings from './Settings'
import PageIcon from './PageIcon'
import StorageWarning from './StorageWarning'

interface Props {
  profile: Profile
  onEditProfile: () => void
  onNewProfile: () => void
}

export default function Shell({ profile, onEditProfile, onNewProfile }: Props) {
  const { section: route, sub } = useHashRoute()
  const section = SECTIONS.find((s) => s.id === route)

  return (
    <div className="shell">
      <TopBar profile={profile} onEditProfile={onEditProfile} onNewProfile={onNewProfile} onHome={() => go('home')} />
      <nav className="nav" aria-label="Sections">
        <button className={route === 'home' ? 'active' : ''} onClick={() => go('home')}>
          <span className="nav-icon"><PageIcon page="home" /></span>
          <span className="nav-label">Home</span>
        </button>
        {SECTIONS.map((s) => (
          <button key={s.id} className={route === s.id ? 'active' : ''} onClick={() => go(s.id)}>
            <span className="nav-icon"><PageIcon page={s.id} /></span>
            <span className="nav-label"><span className="nav-long">{s.label}</span><span className="nav-short">{s.short}</span></span>
          </button>
        ))}
      </nav>
      <main className="main">
        <StorageWarning />
        {route === 'teaching' ? (
          <Teaching profile={profile} courseId={sub} />
        ) : route === 'research' ? (
          <Research profile={profile} sub={sub} />
        ) : route === 'reading' ? (
          <Reading profile={profile} sub={sub} />
        ) : route === 'settings' ? (
          <Settings profile={profile} />
        ) : route === 'news' ? (
          <News profile={profile} />
        ) : section ? (
          <SectionPlaceholder section={section} />
        ) : (
          <Home profile={profile} onOpen={(s) => go(s)} />
        )}
      </main>
    </div>
  )
}
