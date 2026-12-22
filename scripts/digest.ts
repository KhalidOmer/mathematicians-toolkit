// Morning digest: runs on GitHub Actions every day (see .github/workflows/digest.yml)
// and pushes a notification to your phone through ntfy (https://ntfy.sh, free app).
//
// Settings (GitHub repo → Settings → Secrets and variables → Actions):
//   NTFY_TOPIC        secret    your private ntfy topic name (long and random)
//   DIGEST_INTERESTS  variable  research interests, separated by ";"
//   DIGEST_LEVEL      variable  problem level: mine | students | mix (default mix)
//   DIGEST_TIME       variable  when it should arrive, in that time zone (default 07:00)
//   DIGEST_TZ         variable  time zone for "today" (default Asia/Dubai)
//   APP_URL           variable  link opened when you tap the notification
//   NTFY_SERVER       variable  optional, default https://ntfy.sh
// GitHub starts scheduled runs hours late, so the daily run does not send right away: it hands
// the message to ntfy with the next DIGEST_TIME, and ntfy delivers it then.
// Run locally without sending: DRY_RUN=1 node --experimental-strip-types scripts/digest.ts

import { bankProblem } from '../src/problems.ts'

const env = process.env
const TZ = env.DIGEST_TZ || 'Asia/Dubai'
const TIME = /^\d{1,2}:\d{2}$/.test(env.DIGEST_TIME ?? '') ? env.DIGEST_TIME! : '07:00'
const INTERESTS = (env.DIGEST_INTERESTS || 'graph theory; group theory; ring theory')
  .split(/[;\n]/)
  .map((s) => s.trim())
  .filter(Boolean)
  .slice(0, 6)
const LEVEL = (['mine', 'students', 'mix'].includes(env.DIGEST_LEVEL ?? '') ? env.DIGEST_LEVEL : 'mix') as 'mine' | 'students' | 'mix'
const UA = 'mathematicians-toolkit-digest/1.0 (GitHub Actions)'

const dateIn = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) // YYYY-MM-DD

/** The next moment it is `time` ("HH:MM") in time zone `tz`, at least a minute from `now`. */
export function nextDelivery(now: Date, time = TIME, tz = TZ): Date {
  const [h, m] = time.split(':').map(Number)
  const wall = (d: Date) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map((x) => [x.type, Number(x.value)]),
    )
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
  }
  const today = new Date(wall(now))
  for (let i = 0; ; i++) {
    const target = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + i, h, m)
    let at = target
    for (let k = 0; k < 2; k++) at += target - wall(new Date(at)) // twice, for days the clocks change
    if (at - now.getTime() >= 60_000) return new Date(at)
  }
}

const daysAgo = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86400000

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#8217;/g, '’')
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '')

async function text(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.text()
}

// ---------- sections ----------

export interface ArxivPaper {
  title: string
  authors: string[]
  url: string
  published: string
  category: string
}

export async function arxivNew(interests: string[], days = 3): Promise<ArxivPaper[]> {
  const out: ArxivPaper[] = []
  const seen = new Set<string>()
  for (const topic of interests) {
    const q = `all:"${topic.replace(/"/g, '')}"`
    const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(q)}&sortBy=submittedDate&sortOrder=descending&max_results=15`
    const xml = await text(url)
    for (const entry of xml.split('<entry>').slice(1)) {
      const id = tag(entry, 'id')
      const category = entry.match(/<arxiv:primary_category[^>]*term="([^"]+)"/)?.[1] ?? ''
      const published = tag(entry, 'published')
      if (seen.has(id) || !category.startsWith('math') || daysAgo(published) > days) continue
      seen.add(id)
      out.push({ title: tag(entry, 'title'), authors: [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => decode(m[1])), url: id, published, category })
    }
    await new Promise((r) => setTimeout(r, 3000)) // arXiv asks for a pause between calls
  }
  return out.slice(0, 6)
}

export interface Story {
  title: string
  url: string
  source: string
}

export async function quantaMath(days = 3): Promise<Story[]> {
  const xml = await text('https://api.quantamagazine.org/feed/')
  return xml
    .split('<item>')
    .slice(1)
    .filter((it) => /<category>(<!\[CDATA\[)?\s*Mathematics/i.test(it) && daysAgo(tag(it, 'pubDate')) <= days)
    .map((it) => ({ title: tag(it, 'title'), url: tag(it, 'link'), source: 'Quanta' }))
    .slice(0, 3)
}

export async function hnMath(): Promise<Story[]> {
  const since = Math.floor(Date.now() / 1000) - 86400 * 2
  const res = await fetch(`https://hn.algolia.com/api/v1/search?query=mathematics&tags=story&numericFilters=created_at_i>${since},points>40&hitsPerPage=5`)
  if (!res.ok) throw new Error(`HN ${res.status}`)
  const j = (await res.json()) as { hits: { title: string; url: string | null; objectID: string; points: number }[] }
  return j.hits.slice(0, 2).map((h) => ({ title: h.title, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, source: `HN, ${h.points} points` }))
}

export async function onThisDay(now = new Date()): Promise<string[]> {
  const [, mm, dd] = dateIn(now).split('-')
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/births/${mm}/${dd}`, { headers: { 'Api-User-Agent': UA } })
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`)
  const j = (await res.json()) as { births: { text: string; year: number }[] }
  return j.births.filter((b) => /mathematic|logician|statistician/i.test(b.text)).slice(0, 2).map((b) => `${b.year}: ${b.text}`)
}

// ---------- message ----------

const plainMath = (s: string) =>
  s
    .replace(/\\displaystyle|\\,|\\;|\\!/g, '')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\\(?:d|t)?frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\(int|sum|infty|pi|ln|sin|cos|tan|theta|alpha|beta|lambda|mid|le|ge|ne|cdot|to)\b/g, (_, w) => ({ int: '∫', sum: 'Σ', infty: '∞', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', lambda: 'λ', mid: '|', le: '≤', ge: '≥', ne: '≠', cdot: '·', to: '→' })[w as string] ?? w)
    .replace(/\$/g, '')
    .replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/[{}]/g, '')

export async function buildDigest(now = new Date()) {
  const date = dateIn(now)
  const problem = bankProblem(date, LEVEL)
  const lines: string[] = []
  const errors: string[] = []
  const safe = async <T,>(name: string, f: () => Promise<T>, empty: T): Promise<T> => {
    try {
      return await f()
    } catch (e) {
      errors.push(`${name}: ${(e as Error).message}`)
      return empty
    }
  }
  const [papers, quanta, hn, otd] = await Promise.all([
    safe('arXiv', () => arxivNew(INTERESTS), [] as ArxivPaper[]),
    safe('Quanta', () => quantaMath(), [] as Story[]),
    safe('Hacker News', () => hnMath(), [] as Story[]),
    safe('Wikipedia', () => onThisDay(now), [] as string[]),
  ])

  lines.push(`🧩 Problem of the day (${problem.topic})`, plainMath(problem.statement), '')
  if (papers.length) {
    lines.push(`📄 New on arXiv in your interests (${papers.length})`)
    for (const p of papers) lines.push(`• ${p.title} (${p.authors.slice(0, 2).join(', ')}${p.authors.length > 2 ? ' et al.' : ''}) ${p.url}`)
    lines.push('')
  } else lines.push('📄 No new arXiv papers in your interests in the last few days.', '')
  const stories = [...quanta, ...hn]
  if (stories.length) {
    lines.push('📰 Math news')
    for (const s of stories) lines.push(`• ${s.title} (${s.source}) ${s.url}`)
    lines.push('')
  }
  if (otd.length) lines.push('🎂 On this day', ...otd.map((s) => `• ${s}`), '')
  lines.push('📖 Open the app for today\'s reading.')

  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(now)
  let body = lines.join('\n')
  if (Buffer.byteLength(body) > 3900) body = body.slice(0, 3800) + '\n…'
  return { title: `Your math morning - ${weekday}`, body, errors }
}

async function main() {
  if (!env.NTFY_TOPIC && !env.DRY_RUN) {
    console.log('::warning::The morning digest is not set up yet: add the NTFY_TOPIC secret (steps in the app, Settings).')
    return
  }
  // The daily run is for the next morning; "Run workflow" by hand sends straight away.
  const at = env.GITHUB_EVENT_NAME === 'schedule' ? nextDelivery(new Date()) : null
  const { title, body, errors } = await buildDigest(at ?? new Date())
  if (errors.length) console.warn('Some sources failed:\n' + errors.join('\n'))
  if (env.DRY_RUN) {
    console.log(title + '\n\n' + body)
    return
  }
  const server = (env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/$/, '')
  const headers: Record<string, string> = { Title: title, Tags: 'triangular_ruler', Priority: '3' }
  if (at) headers.At = String(Math.floor(at.getTime() / 1000))
  if (env.APP_URL) headers.Click = env.APP_URL
  const res = await fetch(`${server}/${encodeURIComponent(env.NTFY_TOPIC!)}`, { method: 'POST', headers, body })
  if (!res.ok) throw new Error(`ntfy answered ${res.status}: ${await res.text()}`)
  console.log(at ? `Digest handed to ntfy for ${at.toISOString()}.` : 'Digest sent.')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
