import { useSyncExternalStore } from 'react'
import type { Course, Deadline, Idea, Profile, ReadingItem, ReadingLog, ReadingNote, SavedPaper, Scholar, Submission } from './types'
import { save } from './storage'

// Storage layer. Today it keeps everything in the browser (localStorage) so the
// app runs locally with no server. All reads/writes go through this file, so it
// can later be swapped for a real backend (accounts, sync) without touching the UI.

const KEY = 'mt.v1'

interface State {
  profiles: Profile[]
  activeProfileId: string | null
  courses: Course[]
  papers: SavedPaper[]
  ideas: Idea[]
  deadlines: Deadline[]
  scholars: Scholar[]
  submissions: Submission[]
  readingItems: ReadingItem[]
  readingNotes: ReadingNote[]
  readingLog: ReadingLog[]
}

const empty: State = { profiles: [], activeProfileId: null, courses: [], papers: [], ideas: [], deadlines: [], scholars: [], submissions: [], readingItems: [], readingNotes: [], readingLog: [] }

function load(): State {
  const raw = localStorage.getItem(KEY)
  try {
    if (!raw) return empty
    const parsed = JSON.parse(raw) as State
    return { ...empty, ...parsed, profiles: parsed.profiles ?? [], courses: parsed.courses ?? [], papers: parsed.papers ?? [], ideas: parsed.ideas ?? [], deadlines: parsed.deadlines ?? [], scholars: parsed.scholars ?? [], submissions: parsed.submissions ?? [], readingItems: parsed.readingItems ?? [], readingNotes: parsed.readingNotes ?? [], readingLog: parsed.readingLog ?? [] }
  } catch {
    if (raw) save(KEY + '.unreadable', raw) // never let the next save overwrite data we could not read
    return empty
  }
}

let state: State = load()
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  save(KEY, JSON.stringify(state)) // when storage is full the app warns and keeps the change in memory
  listeners.forEach((l) => l())
}

/** The data as it is now, for a backup; includes a change that could not be saved. */
export const currentData = (): [string, string] => [KEY, JSON.stringify(state)]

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
    ...state,
    profiles: exists ? state.profiles.map((x) => (x.id === p.id ? saved : x)) : [...state.profiles, saved],
    activeProfileId: p.id,
  })
}

export function switchProfile(id: string | null) {
  commit({ ...state, activeProfileId: id })
}

export function deleteProfile(id: string) {
  const profiles = state.profiles.filter((p) => p.id !== id)
  const keep = <T extends { profileId: string }>(xs: T[]) => xs.filter((x) => x.profileId !== id)
  commit({
    profiles,
    activeProfileId: profiles[0]?.id ?? null,
    courses: keep(state.courses),
    papers: keep(state.papers),
    ideas: keep(state.ideas),
    deadlines: keep(state.deadlines),
    scholars: keep(state.scholars),
    submissions: keep(state.submissions),
    readingItems: keep(state.readingItems),
    readingNotes: keep(state.readingNotes),
    readingLog: keep(state.readingLog),
  })
}

// ---------- Courses ----------

export function useCourses(profileId: string): Course[] {
  const s = useStore()
  return s.courses.filter((c) => c.profileId === profileId)
}

export function saveCourse(c: Course) {
  const saved = { ...c, updatedAt: new Date().toISOString() }
  const exists = state.courses.some((x) => x.id === c.id)
  commit({ ...state, courses: exists ? state.courses.map((x) => (x.id === c.id ? saved : x)) : [...state.courses, saved] })
}

export function deleteCourse(id: string) {
  commit({ ...state, courses: state.courses.filter((c) => c.id !== id) })
}

/** Is a stored file still used by any course? */
export function fileInUse(fileId: string): boolean {
  return state.courses.some((c) => c.materials.some((m) => m.fileId === fileId))
}

// ---------- Research: saved papers, ideas, deadlines ----------

type ListKey = 'papers' | 'ideas' | 'deadlines' | 'scholars' | 'submissions' | 'readingItems' | 'readingNotes' | 'readingLog'
type Item<K extends ListKey> = State[K][number]

export function useList<K extends ListKey>(key: K, profileId: string): Item<K>[] {
  const s = useStore()
  return (s[key] as Item<K>[]).filter((x) => x.profileId === profileId)
}

export function upsert<K extends ListKey>(key: K, item: Item<K>) {
  const list = state[key] as Item<K>[]
  const exists = list.some((x) => x.id === item.id && x.profileId === item.profileId)
  commit({
    ...state,
    [key]: exists ? list.map((x) => (x.id === item.id && x.profileId === item.profileId ? item : x)) : [item, ...list],
  })
}

export function removeItem(key: ListKey, id: string, profileId: string) {
  commit({ ...state, [key]: (state[key] as Item<ListKey>[]).filter((x) => !(x.id === id && x.profileId === profileId)) })
}

/** Read one list outside React (e.g. in timers). */
export function getList<K extends ListKey>(key: K, profileId: string): Item<K>[] {
  return (state[key] as Item<K>[]).filter((x) => x.profileId === profileId)
}
