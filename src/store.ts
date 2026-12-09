import { useSyncExternalStore } from 'react'
import type { Profile } from './types'

// Storage layer. Today it keeps everything in the browser (localStorage) so the
// app runs locally with no server. All reads/writes go through this file, so it
// can later be swapped for a real backend (accounts, sync) without touching the UI.

const KEY = 'mt.v1'

interface State {
  profiles: Profile[]
  activeProfileId: string | null
}

const empty: State = { profiles: [], activeProfileId: null }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as State
    return { profiles: parsed.profiles ?? [], activeProfileId: parsed.activeProfileId ?? null }
  } catch {
    return empty
  }
}

let state: State = load()
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

// Keep several open tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = load()
    listeners.forEach((l) => l())
  }
})

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state)
}

export function useActiveProfile(): Profile | null {
  const s = useStore()
  return s.profiles.find((p) => p.id === s.activeProfileId) ?? null
}

export function newId(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function saveProfile(p: Profile) {
  const now = new Date().toISOString()
  const exists = state.profiles.some((x) => x.id === p.id)
  const saved = { ...p, updatedAt: now }
  commit({
    profiles: exists ? state.profiles.map((x) => (x.id === p.id ? saved : x)) : [...state.profiles, saved],
    activeProfileId: p.id,
  })
}

export function switchProfile(id: string | null) {
  commit({ ...state, activeProfileId: id })
}

export function deleteProfile(id: string) {
  const profiles = state.profiles.filter((p) => p.id !== id)
  commit({ profiles, activeProfileId: profiles[0]?.id ?? null })
}
