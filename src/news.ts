import { useSyncExternalStore } from 'react'
import type { Profile } from './types'
import { addDays, today } from './schedule'
import { save, saveCache } from './storage'

// Math news from sources a browser can read directly (no server):
// - Quanta Magazine's RSS feed, read through rss2json.com (adds the CORS headers RSS lacks)
// - Hacker News (Algolia search API): math stories people are discussing
// - Wikipedia's "On this day" feed: mathematicians born or died today, and events

export interface NewsItem {
  id: string
  title: string
  url: string
  source: 'Quanta Magazine' | 'Hacker News'
  date: string // ISO date-time
  summary: string
  image: string
  discussUrl: string
  comments: number
  points: number
}

export interface DayFact {
  kind: 'born' | 'died' | 'event'
  year: number
  text: string
  url: string
  image: string
}

const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#\d+;/g, '')
    .replace(/\s+/g, ' ')
    .trim()

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`News source answered with an error (${res.status}).`)
  return (await res.json()) as T
}

// ---------- Quanta ----------

interface RssItem {
  title: string
  pubDate: string
  link: string
  description?: string
  content?: string
  thumbnail?: string
  enclosure?: { link?: string }
  categories?: string[]
}

export async function quanta(): Promise<NewsItem[]> {
  const feed = 'https://api.quantamagazine.org/feed/'
  const j = await getJSON<{ status: string; items?: RssItem[] }>(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed)}`)
  if (j.status !== 'ok' || !j.items) throw new Error('Quanta feed unavailable.')
  const hasCats = j.items.some((i) => i.categories?.length)
  return j.items
    .filter((i) => !hasCats || i.categories!.some((c) => /math/i.test(c)) || /\/mathematics?\b|math/i.test(i.link))
    .map((i) => ({
      id: 'q:' + i.link,
      title: strip(i.title),
      url: i.link,
      source: 'Quanta Magazine' as const,
      date: i.pubDate.replace(' ', 'T') + 'Z',
      summary: strip(i.description ?? i.content ?? '').slice(0, 280),
      image: i.thumbnail || i.enclosure?.link || '',
      discussUrl: '',
      comments: 0,
      points: 0,
    }))
}

// ---------- Hacker News ----------

const MATHY =
  /\b(math|mathematic|mathematician|theorem|conjecture|prime numbers?|topolog|algebra|geometr|combinator|graph theory|number theory|calculus|riemann|fermat|euler|gauss|polynomial|fields medal|abel prize|erd[oő]s|knot theory|manifold|group theory|infinit)\w*/i

interface HNHit {
  objectID: string
  title: string
  url: string | null
  points: number
  num_comments: number
  created_at: string
}

export async function hackerNews(days = 7): Promise<NewsItem[]> {
  const since = Math.floor(Date.now() / 1000) - days * 86400
  const queries = ['mathematics', 'mathematician', 'theorem', 'conjecture', 'math']
  const hits: HNHit[] = []
  for (const q of queries) {
    const params = new URLSearchParams({ query: q, tags: 'story', numericFilters: `created_at_i>${since},points>15`, hitsPerPage: '20' })
    const j = await getJSON<{ hits: HNHit[] }>(`https://hn.algolia.com/api/v1/search?${params}`)
    hits.push(...j.hits)
  }
  const seen = new Set<string>()
  return hits
    .filter((h) => h.title && !seen.has(h.objectID) && (seen.add(h.objectID), true))
    .map((h) => ({
      id: 'hn:' + h.objectID,
      title: h.title,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      source: 'Hacker News' as const,
      date: h.created_at,
      summary: h.url ? new URL(h.url).hostname.replace(/^www\./, '') : 'Discussion on Hacker News',
      image: '',
      discussUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
      comments: h.num_comments,
      points: h.points,
    }))
}

// ---------- the day's news (cached) ----------

export interface DailyNews {
  date: string
  items: NewsItem[]
  errors: string[]
}

const key = (pid: string, date: string) => `mt.news.${pid}.${date}`

/** 5–10 items: the newest Quanta math stories plus the most-discussed math stories on HN. */
export async function dailyNews(profile: Profile, force = false): Promise<DailyNews> {
  const date = today()
  if (!force) {
    const c = localStorage.getItem(key(profile.id, date))
    if (c) return JSON.parse(c)
  }
  const errors: string[] = []
  const [q, hn] = await Promise.all([
    quanta().catch((e) => (errors.push(`Quanta: ${friendlyErr(e)}`), [] as NewsItem[])),
    hackerNews().catch((e) => (errors.push(`Hacker News: ${friendlyErr(e)}`), [] as NewsItem[])),
  ])
  // attach HN discussion to Quanta stories that are being discussed
  const byUrl = new Map(q.map((i) => [i.url.replace(/[?#].*$/, '').replace(/\/$/, ''), i]))
  const hnOnly = hn.filter((h) => {
    const twin = byUrl.get(h.url.replace(/[?#].*$/, '').replace(/\/$/, ''))
    if (twin) return (twin.discussUrl = h.discussUrl), (twin.comments = h.comments), (twin.points = h.points), false
    return MATHY.test(h.title)
  })
  const recentQ = q.filter((i) => i.date.slice(0, 10) >= addDays(date, -21)).slice(0, 6)
  const quantaItems = recentQ.length >= 3 ? recentQ : q.slice(0, 4)
  const hnItems = hnOnly.sort((a, b) => b.points - a.points).slice(0, Math.max(10 - quantaItems.length, 4))
  const items = [...quantaItems, ...hnItems].slice(0, 10).sort((a, b) => b.date.localeCompare(a.date))
  const out = { date, items, errors }
  if (items.length) {
    saveCache(key(profile.id, date), JSON.stringify(out))
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(`mt.news.${profile.id}.`) && k !== key(profile.id, date)) localStorage.removeItem(k)
    }
  }
  return out
}

function friendlyErr(e: unknown) {
  const m = (e as Error)?.message ?? String(e)
  return /failed to fetch|networkerror|load failed/i.test(m) ? 'could not connect' : m
}

// ---------- On this day ----------

const MATH_PERSON = /mathematic|statistician|logician|geometer|number theorist|cryptograph|computer scientist|astronomer and math|physicist and math/i
const MATH_EVENT = /theorem|conjecture|mathematic|proof|fields medal|abel prize|computer|calculus|prime number/i

interface WikiPage {
  titles?: { normalized?: string }
  description?: string
  extract?: string
  content_urls?: { desktop?: { page?: string } }
  thumbnail?: { source?: string }
}
interface WikiEntry {
  text: string
  year: number
  pages: WikiPage[]
}

export async function onThisDay(d = new Date()): Promise<DayFact[]> {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const cacheKey = `mt.otd.${mm}-${dd}`
  const c = localStorage.getItem(cacheKey)
  if (c) return JSON.parse(c)
  const j = await getJSON<{ births?: WikiEntry[]; deaths?: WikiEntry[]; events?: WikiEntry[]; selected?: WikiEntry[] }>(
    `https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`,
  )
  const pick = (list: WikiEntry[] | undefined, kind: DayFact['kind'], re: RegExp): DayFact[] =>
    (list ?? [])
      .filter((e) => re.test(e.text) || re.test(e.pages?.[0]?.description ?? ''))
      .map((e) => ({
        kind,
        year: e.year,
        text: e.text,
        url: e.pages?.[0]?.content_urls?.desktop?.page ?? '',
        image: e.pages?.[0]?.thumbnail?.source ?? '',
      }))
  const facts = [...pick(j.births, 'born', MATH_PERSON), ...pick(j.deaths, 'died', MATH_PERSON), ...pick([...(j.selected ?? []), ...(j.events ?? [])], 'event', MATH_EVENT)]
  const seen = new Set<string>()
  const out = facts.filter((f) => !seen.has(f.text) && (seen.add(f.text), true))
  // keep only today's cache
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith('mt.otd.') && k !== cacheKey) localStorage.removeItem(k)
  }
  saveCache(cacheKey, JSON.stringify(out))
  return out
}

// ---------- read state ----------

const readKey = (pid: string) => `mt.news.read.${pid}`
const listeners = new Set<() => void>()

export function useReadIds(profileId: string): string[] {
  const raw = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => localStorage.getItem(readKey(profileId)) ?? '[]',
  )
  return JSON.parse(raw)
}

export function setRead(profileId: string, id: string, read = true) {
  const ids: string[] = JSON.parse(localStorage.getItem(readKey(profileId)) ?? '[]')
  const next = read ? [...new Set([...ids, id])].slice(-500) : ids.filter((x) => x !== id)
  save(readKey(profileId), JSON.stringify(next))
  listeners.forEach((l) => l())
}

/** Today's cached news without fetching (for the home card). */
export function cachedNews(profileId: string): NewsItem[] {
  const c = localStorage.getItem(key(profileId, today()))
  return c ? (JSON.parse(c) as DailyNews).items : []
}
