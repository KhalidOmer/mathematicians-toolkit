import { useEffect, useState } from 'react'
import { applyTheme } from './theme'
import { useActiveProfile, useStore } from './store'
import Onboarding from './components/Onboarding'
import ProfilePicker from './components/ProfilePicker'
import Shell from './components/Shell'
import type { Profile } from './types'

export default function App() {
  const { profiles } = useStore()
  const profile = useActiveProfile()
  // null = not editing; 'new' = creating another profile; a Profile = editing it
  const [editing, setEditing] = useState<Profile | 'new' | null>(null)
  useEffect(() => applyTheme(profile?.theme), [profile?.theme])

  if (editing) {
    return (
      <Onboarding
        initial={editing === 'new' ? undefined : editing}
        onDone={() => setEditing(null)}
        onCancel={() => setEditing(null)}
      />
    )
  }
  if (profiles.length === 0) return <Onboarding onDone={() => setEditing(null)} />
  if (!profile) return <ProfilePicker onNew={() => setEditing('new')} />
  return <Shell profile={profile} onEditProfile={() => setEditing(profile)} onNewProfile={() => setEditing('new')} />
}
