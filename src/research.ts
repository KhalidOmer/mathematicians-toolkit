import type { AISettings, Paper, Profile, Scholar } from './types'
import { askAI } from './ai'
import { addDays, today } from './schedule'
import { saveCache } from './storage'

// New papers come from OpenAlex (free, no key; it indexes arXiv and the journals),
// which browsers can call directly. arXiv's own API blocks browser calls, so arXiv
// preprints are found through OpenAlex too and labelled "arXiv".

const API = 'https://api.openalex.org/works'
const SELECT = 'id,doi,title,display_name,publication_date,authorships,primary_location,best_oa_location,open_access,abstract_inverted_index,cited_by_count'
const MATH_FIELD = 'primary_topic.field.id:26' // OpenAlex field 26 = Mathematics

interface OAWork {
  id: string
  doi: string | null
  title: string | null
  display_name?: string
  publication_date: string
  authorships?: { author: { display_name: string } }[]
  primary_location?: { landing_page_url?: string | null; pdf_url?: string | null; source?: { display_name?: string } | null } | null
  best_oa_location?: { landing_page_url?: string | null; pdf_url?: string | null } | null
  open_access?: { is_oa?: boolean; oa_url?: string | null }
  abstract_inverted_index?: Record<string, number[]> | null
  cited_by_count?: number
  referenced_works?: string[]
}

function abstractFrom(inv?: Record<string, number[]> | null): string {
  if (!inv) return ''
  const words: string[] = []
  for (const [w, pos] of Object.entries(inv)) for (const p of pos) words[p] = w
  return words.join(' ').trim()
}

function toPaper(w: OAWork): Paper {
  const venue = w.primary_location?.source?.display_name ?? ''
  const doi = w.doi ?? ''
  const oa = w.best_oa_location?.pdf_url || w.best_oa_location?.landing_page_url || w.open_access?.oa_url || ''
  return {
    id: w.id.replace('https://openalex.org/', ''),
    title: (w.title ?? w.display_name ?? 'Untitled').replace(/<[^>]+>/g, ''),
    authors: (w.authorships ?? []).map((a) => a.author.display_name).slice(0, 8),
    date: w.publication_date,
    venue: /arxiv/i.test(venue) ? 'arXiv' : venue,
    url: oa || doi || w.primary_location?.landing_page_url || w.id,
    doi,
    openAccess: !!w.open_access?.is_oa,
    abstract: abstractFrom(w.abstract_inverted_index),
    citedBy: w.cited_by_count,
  }
}

export async function searchPapers(query: string, days = 90, mathOnly = true, perPage = 12): Promise<Paper[]> {
  const filter = [`from_publication_date:${addDays(today(), -days)}`, `to_publication_date:${today()}`, mathOnly ? MATH_FIELD : ''].filter(Boolean).join(',')
  const params = new URLSearchParams({
    search: query,
    filter,
    sort: 'publication_date:desc',
    'per-page': String(perPage),
    select: SELECT,
  })
  const res = await fetch(`${API}?${params}`)
  if (!res.ok) throw new Error(`Paper search failed (${res.status}). Try again later.`)
  const j = (await res.json()) as { results: OAWork[] }
  return j.results.map(toPaper)
}

/** One combined, de-duplicated feed for all of the profile's interests (cached for the day). */
export async function interestFeed(profile: Profile, force = false): Promise<{ topic: string; papers: Paper[] }[]> {
  const key = `mt.feed.${profile.id}.${today()}`
  if (!force) {
    const cached = localStorage.getItem(key)
    if (cached) return JSON.parse(cached)
  }
  const topics = profile.researchInterests.length ? profile.researchInterests : [profile.field || 'mathematics']
  const seen = new Set<string>()
  const out: { topic: string; papers: Paper[] }[] = []
  for (const topic of topics.slice(0, 8)) {
    let papers = await searchPapers(topic)
    if (papers.length === 0) papers = await searchPapers(topic, 180, false)
    papers = papers.filter((p) => !seen.has(p.id) && (seen.add(p.id), true))
    out.push({ topic, papers })
  }
  // keep only the last few days' caches
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith(`mt.feed.${profile.id}.`) && k !== key) localStorage.removeItem(k)
  }
  saveCache(key, JSON.stringify(out))
  return out
}

export async function summarize(ai: AISettings, p: Paper, profile: Profile): Promise<string> {
  const prompt = `Paper: "${p.title}" by ${p.authors.join(', ')} (${p.venue}, ${p.date}).
Abstract: ${p.abstract || '(no abstract available)'}

Reader: a mathematician working on ${profile.researchInterests.join(', ') || profile.field}.
In at most 3 short sentences: what is the main result, and why it might matter to this reader. Use $...$ for math. If the abstract is missing, say so briefly.`
  return (await askAI(ai, prompt)).trim()
}

// ---------- authors: my profile, followed authors, citations ----------

interface OAAuthor {
  id: string
  display_name: string
  orcid?: string | null
  works_count?: number
  cited_by_count?: number
  summary_stats?: { h_index?: number }
  last_known_institutions?: { display_name?: string }[]
}

const shortId = (id: string) => id.replace('https://openalex.org/', '')

function toScholar(a: OAAuthor, profileId: string, me: boolean): Scholar {
  return {
    id: shortId(a.id),
    profileId,
    name: a.display_name,
    institution: a.last_known_institutions?.[0]?.display_name ?? '',
    orcid: (a.orcid ?? '').replace('https://orcid.org/', ''),
    works: a.works_count ?? 0,
    citations: a.cited_by_count ?? 0,
    hIndex: a.summary_stats?.h_index ?? 0,
    me,
  }
}

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (res.status === 404) throw new Error('Not found. Check the name or ORCID.')
  if (!res.ok) throw new Error(`The paper database answered with an error (${res.status}). Try again later.`)
  return (await res.json()) as T
}

const ORCID = /(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i

/** Find authors by name, or by ORCID iD (e.g. 0000-0002-1825-0097). */
export async function findScholars(query: string, profileId: string, me = false): Promise<Scholar[]> {
  const sel = 'id,display_name,orcid,works_count,cited_by_count,summary_stats,last_known_institutions'
  const orcid = query.match(ORCID)?.[1]
  if (orcid) {
    const a = await getJSON<OAAuthor>(`https://api.openalex.org/authors/orcid:${orcid.toUpperCase()}?select=${sel}`)
    return [toScholar(a, profileId, me)]
  }
  const params = new URLSearchParams({ search: query, 'per-page': '8', select: sel })
  const j = await getJSON<{ results: OAAuthor[] }>(`https://api.openalex.org/authors?${params}`)
  return j.results.map((a) => toScholar(a, profileId, me))
}

/** Refresh an author's counts. */
export async function refreshScholar(s: Scholar): Promise<Scholar> {
  const a = await getJSON<OAAuthor>(`https://api.openalex.org/authors/${s.id}?select=id,display_name,orcid,works_count,cited_by_count,summary_stats,last_known_institutions`)
  return { ...toScholar(a, s.profileId, s.me) }
}

async function works(filter: string, sort = 'publication_date:desc', perPage = 50, extra = ''): Promise<OAWork[]> {
  const params = new URLSearchParams({ filter, sort, 'per-page': String(perPage), select: SELECT + extra })
  return (await getJSON<{ results: OAWork[] }>(`${API}?${params}`)).results
}

/** An author's papers, newest first. */
export async function authorPapers(authorId: string): Promise<Paper[]> {
  return (await works(`author.id:${authorId}`, 'publication_date:desc', 100)).map(toPaper)
}

/** New papers by any of the followed authors (last `days` days). */
export async function followedFeed(authorIds: string[], days = 180): Promise<Paper[]> {
  if (!authorIds.length) return []
  const out: Paper[] = []
  // OpenAlex allows up to 100 OR-values per filter; keep requests small anyway
  for (let i = 0; i < authorIds.length; i += 25) {
    const ids = authorIds.slice(i, i + 25).join('|')
    out.push(...(await works(`author.id:${ids},from_publication_date:${addDays(today(), -days)}`, 'publication_date:desc', 50)).map(toPaper))
  }
  const seen = new Set<string>()
  return out.filter((p) => !seen.has(p.id) && (seen.add(p.id), true)).sort((a, b) => b.date.localeCompare(a.date))
}

export interface Citation {
  paper: Paper // the citing paper
  cites: string[] // titles of my papers it cites
}

/** Papers from the last `days` days that cite any of my papers. */
export async function recentCitations(mine: Paper[], days = 365): Promise<Citation[]> {
  const ids = mine.map((p) => p.id)
  const title = new Map(mine.map((p) => ['https://openalex.org/' + p.id, p.title]))
  const out: Citation[] = []
  const seen = new Set<string>()
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50).join('|')
    const ws = await works(`cites:${batch},from_publication_date:${addDays(today(), -days)}`, 'publication_date:desc', 100, ',referenced_works')
    for (const w of ws) {
      if (seen.has(w.id)) continue
      seen.add(w.id)
      out.push({ paper: toPaper(w), cites: (w.referenced_works ?? []).filter((r) => title.has(r)).map((r) => title.get(r)!) })
    }
  }
  return out.sort((a, b) => b.paper.date.localeCompare(a.paper.date))
}

// ---------- BibTeX ----------

const bibEscape = (s: string) => s.replace(/([&%#_])/g, '\\$1')

export function bibKey(p: Paper, used?: Set<string>): string {
  const last = (p.authors[0] ?? 'anon').split(/\s+/).pop()!.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase() || 'anon'
  const word = (p.title.toLowerCase().match(/[a-z]{4,}/g) ?? ['paper']).find((w) => !['with', 'from', 'that', 'some', 'their', 'into', 'over'].includes(w)) ?? 'paper'
  let key = `${last}${p.date.slice(0, 4)}${word}`
  if (used) {
    let k = key
    for (let c = 98; used.has(k); c++) k = key + String.fromCharCode(c)
    used.add(k)
    key = k
  }
  return key
}

export function bibtex(p: Paper, key = bibKey(p)): string {
  const arxiv = p.venue === 'arXiv'
  const fields: [string, string][] = [
    ['title', `{${bibEscape(p.title)}}`],
    ['author', `{${p.authors.join(' and ') || 'Unknown'}}`],
    ['year', `{${p.date.slice(0, 4)}}`],
  ]
  if (arxiv) fields.push(['note', '{arXiv preprint}'])
  else if (p.venue) fields.push(['journal', `{${bibEscape(p.venue)}}`])
  if (p.doi) fields.push(['doi', `{${p.doi.replace('https://doi.org/', '')}}`])
  if (p.url) fields.push(['url', `{${p.url}}`])
  return `@${arxiv ? 'misc' : 'article'}{${key},\n${fields.map(([k, v]) => `  ${k} = ${v}`).join(',\n')}\n}`
}

export function bibFile(ps: Paper[]): string {
  const used = new Set<string>()
  return ps.map((p) => bibtex(p, bibKey(p, used))).join('\n\n') + '\n'
}

export function download(text: string, filename: string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** A readable message for a failed request. */
export function friendly(e: unknown): string {
  const m = (e as Error)?.message ?? String(e)
  return /failed to fetch|networkerror|load failed/i.test(m) ? 'Could not reach the paper database. Check your internet connection.' : m
}

/** Well-cited open-access papers on a topic from the last few years, surveys first: good daily reading. */
export async function readablePapers(topic: string): Promise<Paper[]> {
  const filter = `is_oa:true,${MATH_FIELD},from_publication_date:${addDays(today(), -365 * 6)}`
  const get = async (search: string) => {
    const params = new URLSearchParams({ search, filter, sort: 'cited_by_count:desc', 'per-page': '25', select: SELECT })
    return (await getJSON<{ results: OAWork[] }>(`${API}?${params}`)).results.map(toPaper)
  }
  const surveys = await get(`(${topic}) AND (survey OR introduction OR overview OR notes)`)
  return surveys.length >= 3 ? surveys : [...surveys, ...(await get(topic))]
}
