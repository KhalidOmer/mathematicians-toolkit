import Logo from './Logo'
import { useEffect, useRef, useState } from 'react'
import type { Profile } from '../types'
import { switchProfile, useCourses, useStore } from '../store'
import { fmtWhen, nextClass } from '../schedule'
import { go } from '../useHashRoute'
import { useProblemOfDay } from '../potd'
import { aiEnabled, providerInfo } from '../ai'
import { cachedGoogleEvents, eventDate, fetchGoogleEvents, googleToken } from '../calendar'

interface Props {
  profile: Profile
  onEditProfile: () => void
  onNewProfile: () => void
  onHome: () => void
}

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

function formatDate(d: Date, tz: string) {
  try {
    return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz })
  } catch {
    return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
}

export default function TopBar({ profile, onEditProfile, onNewProfile, onHome }: Props) {
  const now = useNow()
  const { profiles } = useStore()
  const next = nextClass(useCourses(profile.id), now)
  const [gEvents, setGEvents] = useState(cachedGoogleEvents)
  useEffect(() => {
    if (googleToken()) fetchGoogleEvents().then(setGEvents).catch(() => {})
  }, [])
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const g = gEvents.find((e) => (e.allDay ? eventDate(e) >= startOfToday : eventDate(e) > now))
  const gFirst = g && (!next || eventDate(g) < next.when)
  const potd = useProblemOfDay(profile)
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <header className="topbar">
      <button className="brand" onClick={onHome} aria-label="Home">
        <Logo />
        <span className="brand-text">Mathematician's Toolkit</span>
      </button>

      <div className="topbar-info">
        <div className="pill pill-today">
          <span className="pill-label">Today</span>
          <span>{formatDate(now, profile.timezone)}</span>
        </div>
        {gFirst && g ? (
          <a className="pill pill-btn" href={g.link} target="_blank" rel="noreferrer" title={g.location || g.title}>
            <span className="pill-label">Next event</span>
            <span>
              {g.allDay ? (eventDate(g) <= startOfToday ? 'Today' : fmtWhen(eventDate(g), now).replace(/ \d.*$/, '')) : fmtWhen(eventDate(g), now)} · {g.title}
            </span>
          </a>
        ) : next ? (
          <button className="pill pill-btn" onClick={() => go('teaching', next.course.id)} title={next.course.name}>
            <span className="pill-label">Next class</span>
            <span>
              {fmtWhen(next.when, now)} · {next.label}
            </span>
          </button>
        ) : (
          <div className="pill" title="Add courses in My teaching, or connect Google Calendar in Settings">
            <span className="pill-label">Next event</span>
            <span className="muted">Nothing scheduled</span>
          </div>
        )}
        <button className="pill pill-btn" onClick={() => go('teaching')} title="Open problem of the day">
          <span className="pill-label">Problem of the day</span>
          <span>{potd.topic || 'Open'}</span>
        </button>
      </div>

      <div className="profile-menu" ref={menuRef}>
        <button className="avatar" onClick={() => setOpen(!open)} aria-label="Profile menu" aria-expanded={open}>
          {profile.name.slice(0, 1).toUpperCase()}
        </button>
        {open && (
          <div className="menu" role="menu">
            <div className="menu-head">
              <strong>{[profile.title, profile.name].filter(Boolean).join(' ')}</strong>
              <small>{profile.institution || profile.field}</small>
            </div>
            <div className="menu-ai">
              AI: {aiEnabled(profile.ai) ? providerInfo(profile.ai.provider)?.name : 'not connected'}
            </div>
            <button role="menuitem" onClick={() => (setOpen(false), onEditProfile())}>
              Edit profile
            </button>
            <button role="menuitem" onClick={() => (setOpen(false), go('settings'))}>
              Settings &amp; connections
            </button>
            {profiles
              .filter((p) => p.id !== profile.id)
              .map((p) => (
                <button key={p.id} role="menuitem" onClick={() => (setOpen(false), switchProfile(p.id))}>
                  Switch to {p.name}
                </button>
              ))}
            <button role="menuitem" onClick={() => (setOpen(false), onNewProfile())}>
              + Add a profile
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
