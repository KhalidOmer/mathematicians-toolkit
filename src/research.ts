import type { AISettings, Paper, Profile } from './types'
import { askAI } from './ai'
import { addDays, today } from './schedule'

// New papers come from OpenAlex (free, no key; it indexes arXiv and the journals),
// which browsers can call directly. arXiv's own API blocks browser calls, so arXiv
// preprints are found through OpenAlex too and labelled "arXiv".

const API = 'https://api.openalex.org/works'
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
  }
}

export async function searchPapers(query: string, days = 90, mathOnly = true, perPage = 12): Promise<Paper[]> {
  const filter = [`from_publication_date:${addDays(today(), -days)}`, `to_publication_date:${today()}`, mathOnly ? MATH_FIELD : ''].filter(Boolean).join(',')
  const params = new URLSearchParams({
    search: query,
    filter,
    sort: 'publication_date:desc',
    'per-page': String(perPage),
    select: 'id,doi,title,display_name,publication_date,authorships,primary_location,best_oa_location,open_access,abstract_inverted_index',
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
  localStorage.setItem(key, JSON.stringify(out))
  return out
}

export async function summarize(ai: AISettings, p: Paper, profile: Profile): Promise<string> {
  const prompt = `Paper: "${p.title}" by ${p.authors.join(', ')} (${p.venue}, ${p.date}).
Abstract: ${p.abstract || '(no abstract available)'}

Reader: a mathematician working on ${profile.researchInterests.join(', ') || profile.field}.
In at most 3 short sentences: what is the main result, and why it might matter to this reader. Use $...$ for math. If the abstract is missing, say so briefly.`
  return (await askAI(ai, prompt)).trim()
}
