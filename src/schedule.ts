import type { Course } from './types'

// Date helpers. Dates are plain "YYYY-MM-DD" strings in the user's local time.

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const today = () => toISO(new Date())
export const addDays = (s: string, n: number) => {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
export const fmtDate = (s: string | null, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  s ? fromISO(s).toLocaleDateString('en-GB', opts) : ''
export const daysBetween = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000)

/** Every class date of the course, skipping holidays. */
export function classDates(c: Course): string[] {
  if (!c.startDate || !c.endDate || c.meetings.length === 0) return []
  const holidays = new Set(c.events.filter((e) => e.kind === 'holiday').map((e) => e.date))
  const days = new Set(c.meetings.map((m) => m.day))
  const out: string[] = []
  for (let d = c.startDate; d <= c.endDate && out.length < 400; d = addDays(d, 1)) {
    if (days.has(fromISO(d).getDay()) && !holidays.has(d)) out.push(d)
  }
  return out
}

/** Week number (1-based) of a date within the course. */
export const weekOf = (c: Course, date: string) => Math.floor(daysBetween(c.startDate, date) / 7) + 1

export type CourseStatus = 'upcoming' | 'running' | 'finished'
export function courseStatus(c: Course, now = today()): CourseStatus {
  if (c.startDate && now < c.startDate) return 'upcoming'
  if (c.endDate && now > c.endDate) return 'finished'
  return 'running'
}

export interface NextItem {
  when: Date
  label: string
  course: Course
}

/** Next class meeting across courses (from now on). */
export function nextClass(courses: Course[], now = new Date()): NextItem | null {
  let best: NextItem | null = null
  for (const c of courses) {
    const holidays = new Set(c.events.filter((e) => e.kind === 'holiday').map((e) => e.date))
    for (let i = 0; i < 14; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
      const iso = toISO(d)
      if ((c.startDate && iso < c.startDate) || (c.endDate && iso > c.endDate) || holidays.has(iso)) continue
      for (const m of c.meetings) {
        if (m.day !== d.getDay()) continue
        const [h, min] = m.start.split(':').map(Number)
        const when = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, min)
        const [eh, emin] = (m.end || m.start).split(':').map(Number)
        const endsAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), eh, emin)
        if (endsAt <= now) continue
        if (!best || when < best.when) best = { when, course: c, label: `${c.code || c.name}${m.room ? ' · ' + m.room : ''}` }
      }
    }
  }
  return best
}

export function fmtWhen(d: Date, now = new Date()) {
  const t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const iso = toISO(d)
  if (iso === toISO(now)) return d <= now ? `Now (${t})` : `Today ${t}`
  if (iso === addDays(toISO(now), 1)) return `Tomorrow ${t}`
  return `${DAYS[d.getDay()]} ${t}`
}

/** "Where am I": lessons done vs. lessons that should be done by today. */
export function progress(c: Course, now = today()) {
  const total = c.lessons.length
  const done = c.lessons.filter((l) => l.done).length
  let expected = 0
  if (total > 0) {
    const dated = c.lessons.filter((l) => l.date)
    if (dated.length > 0) expected = c.lessons.filter((l) => l.date && l.date <= now).length
    else {
      const dates = classDates(c)
      if (dates.length > 0) expected = Math.round((dates.filter((d) => d <= now).length / dates.length) * total)
    }
  }
  const next = c.lessons.find((l) => !l.done) ?? null
  return { total, done, expected: Math.min(expected, total), diff: done - Math.min(expected, total), next }
}

/** Give undated lessons dates by spreading them over the class meetings, in order. */
export function autoDateLessons(c: Course): Course {
  const dates = classDates(c)
  if (dates.length === 0) return c
  const byWeek = c.lessons.every((l) => l.week != null)
  const used = new Map<number, number>()
  const lessons = c.lessons.map((l, i) => {
    if (l.date) return l
    if (byWeek && l.week != null) {
      // nth lesson of that week -> nth class date of that week
      const n = used.get(l.week) ?? 0
      used.set(l.week, n + 1)
      const inWeek = dates.filter((d) => weekOf(c, d) === l.week)
      return { ...l, date: inWeek[Math.min(n, inWeek.length - 1)] ?? null }
    }
    return { ...l, date: dates[Math.floor((i * dates.length) / c.lessons.length)] ?? null }
  })
  return { ...c, lessons }
}
