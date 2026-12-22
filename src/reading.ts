import { useSyncExternalStore } from 'react'
import type { Paper, Profile, ReadingItem, ReadingKind, ReadingLog, SavedPaper } from './types'
import { aiEnabled, askAI } from './ai'
import { getList, newId, upsert } from './store'
import { addDays, today } from './schedule'
import { readablePapers } from './research'
import { save } from './storage'

// Today's reading: each morning (from the profile's digest time) three suggestions;
// the user picks one, reads with a timer, leaves an "I stopped here" bookmark and notes.

export const KINDS: [ReadingKind, string, string][] = [
  ['paper', 'Paper', '📄'],
  ['chapter', 'Book chapter', '📘'],
  ['article', 'Blog / article', '📰'],
  ['video', 'Video / lecture', '🎬'],
  ['other', 'Other', '•'],
]
export const kindLabel = (k: ReadingKind) => KINDS.find((x) => x[0] === k)?.[1] ?? 'Other'
export const kindIcon = (k: ReadingKind) => KINDS.find((x) => x[0] === k)?.[2] ?? '•'

/** The reading day starts at the profile's digest time (default 07:00), in local time. */
export function readingDay(profile: Profile, now = new Date()): string {
  const [h, m] = (profile.digestTime || '07:00').split(':').map(Number)
  const d = today()
  return now.getHours() * 60 + now.getMinutes() < h * 60 + (m || 0) ? addDays(d, -1) : d
}

export function blankItem(profileId: string, patch: Partial<ReadingItem> = {}): ReadingItem {
  return {
    id: newId(),
    profileId,
    title: '',
    url: '',
    kind: 'paper',
    by: '',
    minutes: null,
    why: '',
    status: 'queued',
    bookmark: '',
    bookmarkAt: null,
    progress: 0,
    paperId: null,
    addedAt: new Date().toISOString(),
    finishedAt: null,
    ...patch,
  }
}

// ---------- daily suggestions ----------

export type Source = 'continue' | 'list' | 'to-read' | 'paper' | 'ai' | 'browse'
export interface Candidate {
  key: string
  source: Source
  title: string
  url: string
  kind: ReadingKind
  by: string
  minutes: number | null
  why: string
  itemId?: string
  paperId?: string
}
interface Day {
  candidates: Candidate[]
  picked: string | null // ReadingItem id
}

const dayKey = (pid: string, date: string) => `mt.reading.day.${pid}.${date}`
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function useDay(profile: Profile): Day | null {
  const date = readingDay(profile)
  const raw = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => localStorage.getItem(dayKey(profile.id, date)),
  )
  return raw ? (JSON.parse(raw) as Day) : null
}

function saveDay(profile: Profile, d: Day) {
  const date = readingDay(profile)
  save(dayKey(profile.id, date), JSON.stringify(d))
  // keep two weeks of days
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith(`mt.reading.day.${profile.id}.`) && k.slice(-10) < addDays(date, -14)) localStorage.removeItem(k)
  }
  emit()
}

/** Stable places worth browsing when nothing else is available. */
const BROWSE: Omit<Candidate, 'key' | 'source'>[] = [
  { title: "Peter Cameron's blog", url: 'https://cameroncounts.wordpress.com/', kind: 'article', by: 'Peter J. Cameron', minutes: 20, why: 'Often writes about graphs defined on groups.' },
  { title: "Terence Tao's blog", url: 'https://terrytao.wordpress.com/', kind: 'article', by: 'Terence Tao', minutes: 30, why: 'Expository posts and lecture notes across mathematics.' },
  { title: 'Quanta Magazine: Mathematics', url: 'https://www.quantamagazine.org/mathematics/', kind: 'article', by: 'Quanta Magazine', minutes: 15, why: 'Accessible stories on recent results.' },
  { title: 'Combinatorics and more', url: 'https://gilkalai.wordpress.com/', kind: 'article', by: 'Gil Kalai', minutes: 20, why: 'Combinatorics news and open problems.' },
  { title: '3Blue1Brown', url: 'https://www.youtube.com/@3blue1brown', kind: 'video', by: 'Grant Sanderson', minutes: 20, why: 'Visual explanations; good for teaching ideas too.' },
  { title: 'Notices of the AMS', url: 'https://www.ams.org/notices', kind: 'article', by: 'AMS', minutes: 25, why: 'Survey articles and "What is…?" columns.' },
]

function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 100000) / 100000
}

const AI_SYSTEM = `You suggest one reading for a mathematician's daily 20-30 minute reading slot. Reply with JSON only:
{"title": string, "kind": "chapter"|"article"|"video"|"paper", "by": string, "url": string, "minutes": number, "why": string}
Suggest a real, well-known item (a book chapter, an expository article or blog post, or a recorded lecture), not a recent research paper.
Only give a url if you are certain it is correct; otherwise use "". "why" is one short sentence.`

async function aiCandidate(profile: Profile, avoid: string[]): Promise<Candidate | null> {
  if (!aiEnabled(profile.ai)) return null
  const prompt = `Reader: ${profile.field}; interests: ${profile.researchInterests.join(', ') || 'general mathematics'}. Time available: ${profile.readingMinutes} minutes.
Prefer a format other than a research paper. Do not suggest any of: ${avoid.slice(0, 30).join('; ') || '(none)'}.`
  const raw = await askAI(profile.ai, prompt, AI_SYSTEM)
  const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  const kind = (['chapter', 'article', 'video', 'paper'] as ReadingKind[]).includes(j.kind) ? j.kind : 'other'
  const title = String(j.title ?? '').trim()
  if (!title) return null
  const url = /^https?:\/\//.test(j.url ?? '') ? j.url : `https://www.google.com/search?q=${encodeURIComponent(`${title} ${j.by ?? ''}`)}`
  return { key: 'ai:' + title, source: 'ai', title, url, kind, by: String(j.by ?? ''), minutes: Number(j.minutes) || null, why: String(j.why ?? '') }
}

function paperCandidate(p: Paper, source: Source, why: string): Candidate {
  return { key: 'p:' + p.id, source, title: p.title, url: p.url, kind: 'paper', by: p.authors.slice(0, 4).join(', '), minutes: null, why, paperId: p.id }
}

/** Build the day's three suggestions. */
export async function makeSuggestions(profile: Profile): Promise<Candidate[]> {
  const date = readingDay(profile)
  const rand = seeded(profile.id + date)
  const items = getList('readingItems', profile.id)
  const saved = getList('papers', profile.id) as SavedPaper[]
  const known = new Set(items.flatMap((i) => [i.title.toLowerCase(), i.paperId ?? '']))
  const groups: Candidate[][] = []

  // 1. Continue what you were reading
  const reading = items.filter((i) => i.status === 'reading').sort((a, b) => (b.bookmarkAt ?? b.addedAt).localeCompare(a.bookmarkAt ?? a.addedAt))
  groups.push(
    reading.map((i) => ({ key: 'i:' + i.id, source: 'continue', title: i.title, url: i.url, kind: i.kind, by: i.by, minutes: i.minutes, why: i.bookmark ? `You stopped at: ${i.bookmark}` : 'You started this earlier.', itemId: i.id })),
  )
  // 2. Your reading list and your research "to read" papers
  const queued = items.filter((i) => i.status === 'queued').sort((a, b) => a.addedAt.localeCompare(b.addedAt))
  const toRead = saved.filter((p) => p.status === 'to-read' && !known.has(p.id))
  groups.push([
    ...queued.map((i) => ({ key: 'i:' + i.id, source: 'list' as Source, title: i.title, url: i.url, kind: i.kind, by: i.by, minutes: i.minutes, why: i.why || 'From your reading list.', itemId: i.id })),
    ...toRead.map((p) => paperCandidate(p, 'to-read', 'On your research "to read" list.')),
  ])
  // 3. A well-cited, open-access survey or paper in one of your interests
  try {
    const topics = profile.researchInterests.length ? profile.researchInterests : [profile.field || 'mathematics']
    const topic = topics[Math.floor(rand() * topics.length)]
    const ps = (await readablePapers(topic)).filter((p) => !known.has(p.id) && !known.has(p.title.toLowerCase()))
    if (ps.length) groups.push([paperCandidate(ps[Math.floor(rand() * Math.min(ps.length, 10))], 'paper', `Open-access, well-cited reading on ${topic}.`)])
  } catch {
    /* offline: skip */
  }
  // 4. An AI suggestion (chapter, article or lecture)
  try {
    const c = await aiCandidate(profile, [...items.map((i) => i.title)])
    if (c) groups.push([c])
  } catch {
    /* AI unavailable: skip */
  }
  // 5. Somewhere good to browse
  const browse = BROWSE.filter((b) => !known.has(b.title.toLowerCase()))
  const offset = Math.floor(rand() * browse.length)
  groups.push(browse.map((_, i) => ({ ...browse[(i + offset) % browse.length], key: 'b:' + browse[(i + offset) % browse.length].title, source: 'browse' as Source })))

  // one from each group first, then fill from what's left
  const out: Candidate[] = []
  const take = (c?: Candidate) => c && out.length < 3 && !out.some((x) => x.key === c.key) && out.push(c)
  for (const g of groups) take(g[0])
  for (const g of groups) g.slice(1).forEach(take)
  return out
}

export async function refreshDay(profile: Profile, keepPick = true): Promise<void> {
  const prev = keepPick ? JSON.parse(localStorage.getItem(dayKey(profile.id, readingDay(profile))) ?? 'null') : null
  const candidates = await makeSuggestions(profile)
  saveDay(profile, { candidates, picked: prev?.picked ?? null })
}

/** Pick a suggestion: it becomes (or already is) a reading item, now "reading". */
export function pick(profile: Profile, c: Candidate): ReadingItem {
  const items = getList('readingItems', profile.id)
  let item = c.itemId ? items.find((i) => i.id === c.itemId) : items.find((i) => (c.paperId && i.paperId === c.paperId) || i.title === c.title)
  item = item
    ? { ...item, status: 'reading' }
    : blankItem(profile.id, { title: c.title, url: c.url, kind: c.kind, by: c.by, minutes: c.minutes, why: c.why, paperId: c.paperId ?? null, status: 'reading' })
  upsert('readingItems', item)
  const raw = localStorage.getItem(dayKey(profile.id, readingDay(profile)))
  const day: Day = raw ? JSON.parse(raw) : { candidates: [c], picked: null }
  saveDay(profile, { ...day, picked: item.id })
  return item
}

export function unpick(profile: Profile) {
  const raw = localStorage.getItem(dayKey(profile.id, readingDay(profile)))
  if (raw) saveDay(profile, { ...JSON.parse(raw), picked: null })
}

/** Start reading an item today without going through the suggestions. */
export function readToday(profile: Profile, item: ReadingItem) {
  pick(profile, { key: 'i:' + item.id, source: 'list', title: item.title, url: item.url, kind: item.kind, by: item.by, minutes: item.minutes, why: item.why, itemId: item.id })
}

// ---------- timer and log ----------

interface Running {
  itemId: string
  start: number
}
const timerKey = (pid: string) => `mt.reading.timer.${pid}`

export function useTimer(profileId: string): Running | null {
  const raw = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => localStorage.getItem(timerKey(profileId)),
  )
  return raw ? (JSON.parse(raw) as Running) : null
}

export function addMinutes(profile: Profile, itemId: string, minutes: number) {
  if (minutes <= 0) return
  const date = readingDay(profile)
  const log = getList('readingLog', profile.id).find((l) => l.id === date)
  const entry: ReadingLog = log
    ? { ...log, minutes: Math.round((log.minutes + minutes) * 10) / 10, itemIds: log.itemIds.includes(itemId) ? log.itemIds : [...log.itemIds, itemId] }
    : { id: date, profileId: profile.id, date, minutes: Math.round(minutes * 10) / 10, itemIds: [itemId] }
  upsert('readingLog', entry)
}

export function startTimer(profile: Profile, itemId: string) {
  stopTimer(profile)
  save(timerKey(profile.id), JSON.stringify({ itemId, start: Date.now() }))
  emit()
}

export function stopTimer(profile: Profile) {
  const raw = localStorage.getItem(timerKey(profile.id))
  if (!raw) return
  const r = JSON.parse(raw) as Running
  // cap a forgotten timer at 3 hours
  addMinutes(profile, r.itemId, Math.min((Date.now() - r.start) / 60000, 180))
  localStorage.removeItem(timerKey(profile.id))
  emit()
}

// ---------- week ----------

export function weekDays(profile: Profile): string[] {
  const d = readingDay(profile)
  return Array.from({ length: 7 }, (_, i) => addDays(d, i - 6))
}

export function streak(profile: Profile, logs: ReadingLog[]): number {
  const read = new Set(logs.filter((l) => l.minutes >= 1).map((l) => l.date))
  let d = readingDay(profile)
  if (!read.has(d)) d = addDays(d, -1) // today isn't over yet
  let n = 0
  while (read.has(d)) (n++, (d = addDays(d, -1)))
  return n
}

export async function weekSummaryAI(profile: Profile, text: string): Promise<string> {
  const prompt = `These are a mathematician's reading notes from the past week:\n\n${text}\n\nWrite a short summary (4-6 sentences) of what they read and learned, mention connections between items if any, and suggest one follow-up question to think about. Use $...$ for math.`
  return (await askAI(profile.ai!, prompt)).trim()
}
