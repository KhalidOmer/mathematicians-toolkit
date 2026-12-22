import { useSyncExternalStore } from 'react'

// Safe writing to localStorage. A browser gives each site only about 5 MB; when it is
// full, writing throws. Here we first make room by dropping things that can be downloaded
// again, and if that is not enough the app shows a warning (see StorageWarning).

const REFETCHABLE = ['mt.feed.', 'mt.news.', 'mt.otd.', 'mt.gcal.events']
const KEEP = ['mt.news.read.'] // which stories were read: the user's own data

let full = false
const listeners = new Set<() => void>()

function setFull(v: boolean) {
  if (full === v) return
  full = v
  listeners.forEach((l) => l())
}

/** Delete cached downloads (not `except`). Returns whether anything was removed. */
function dropCaches(except: string): boolean {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
  const drop = keys.filter((k) => k !== except && REFETCHABLE.some((p) => k.startsWith(p)) && !KEEP.some((p) => k.startsWith(p)))
  drop.forEach((k) => localStorage.removeItem(k))
  return drop.length > 0
}

/** Save the user's own data. Returns false, and turns the warning on, when it could not be saved. */
export function save(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
  } catch {
    try {
      if (!dropCaches(key)) throw new Error('full')
      localStorage.setItem(key, value)
    } catch {
      setFull(true)
      return false
    }
  }
  setFull(false)
  return true
}

/** Save something that can be downloaded again; when there is no room it is simply not kept. */
export function saveCache(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* no room: fetched again next time */
  }
}

export function useStorageFull(): boolean {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => full,
  )
}
