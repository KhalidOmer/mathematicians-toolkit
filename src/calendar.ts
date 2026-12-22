import type { Course, Deadline } from './types'
import { addDays, DAYS } from './schedule'
import { saveCache } from './storage'

// Calendar export (.ics), "Add to Google Calendar" links, and the optional live
// Google Calendar connection (read-only: upcoming events for the top bar).

const ICS_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const compact = (d: string) => d.replaceAll('-', '')
const time = (t: string) => t.replace(':', '') + '00'
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')

/** Fold lines longer than 75 octets, as the iCalendar format requires. */
function fold(line: string): string {
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 74) {
      out.push(cur)
      cur = ' ' + ch
    } else cur += ch
  }
  out.push(cur)
  return out.join('\r\n')
}

function allDay(uid: string, start: string, end: string | null, summary: string, description = '', location = ''): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@mathematicians-toolkit`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${compact(start)}`,
    `DTEND;VALUE=DATE:${compact(addDays(end ?? start, 1))}`,
    `SUMMARY:${esc(summary)}`,
    ...(description ? [`DESCRIPTION:${esc(description)}`] : []),
    ...(location ? [`LOCATION:${esc(location)}`] : []),
    'END:VEVENT',
  ]
}

function firstOnOrAfter(start: string, day: number): string {
  let d = start
  for (let i = 0; i < 7; i++, d = addDays(d, 1)) {
    const [y, m, dd] = d.split('-').map(Number)
    if (new Date(y, m - 1, dd).getDay() === day) return d
  }
  return start
}

export function courseEvents(c: Course): string[] {
  const label = [c.code, c.name].filter(Boolean).join(' ')
  const lines: string[] = []
  const holidays = c.events.filter((e) => e.kind === 'holiday')
  if (c.startDate && c.endDate) {
    c.meetings.forEach((m, i) => {
      const first = firstOnOrAfter(c.startDate, m.day)
      const ex = holidays.filter((h) => {
        const [y, mo, d] = h.date.split('-').map(Number)
        return new Date(y, mo - 1, d).getDay() === m.day
      })
      lines.push(
        'BEGIN:VEVENT',
        `UID:${c.id}-m${i}@mathematicians-toolkit`,
        `DTSTAMP:${stamp()}`,
        `DTSTART:${compact(first)}T${time(m.start)}`,
        `DTEND:${compact(first)}T${time(m.end || m.start)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAY[m.day]};UNTIL=${compact(c.endDate)}T235959`,
        ...ex.map((h) => `EXDATE:${compact(h.date)}T${time(m.start)}`),
        `SUMMARY:${esc(label)}`,
        ...(m.room ? [`LOCATION:${esc(m.room)}`] : []),
        `DESCRIPTION:${esc(`${c.term} · ${DAYS[m.day]} ${m.start}–${m.end}`)}`,
        'END:VEVENT',
      )
    })
  }
  for (const e of c.events) if (e.kind !== 'holiday') lines.push(...allDay(`${c.id}-e${e.id}`, e.date, null, `${e.kind === 'exam' ? 'Exam' : e.kind === 'quiz' ? 'Quiz' : 'Event'}: ${e.title} (${c.code || c.name})`))
  for (const e of holidays) lines.push(...allDay(`${c.id}-h${e.id}`, e.date, null, `No class: ${e.title} (${c.code || c.name})`))
  for (const h of c.homework) if (h.due) lines.push(...allDay(`${c.id}-hw${h.id}`, h.due, null, `Due: ${h.title} (${c.code || c.name})`, h.notes))
  return lines
}

export function deadlineEvents(d: Deadline): string[] {
  const kind = { conference: 'Conference', submission: 'Deadline', grant: 'Grant deadline', review: 'Review due', other: 'Deadline' }[d.kind]
  return allDay(`dl-${d.id}`, d.date, d.kind === 'conference' ? d.endDate : null, `${kind}: ${d.title}`, [d.notes, d.url].filter(Boolean).join('\n'), d.location)
}

export function buildICS(courses: Course[], deadlines: Deadline[], name = "Mathematician's Toolkit"): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//Mathematician's Toolkit//EN",
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(name)}`,
    ...courses.flatMap(courseEvents),
    ...deadlines.filter((d) => !d.done).flatMap(deadlineEvents),
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadICS(ics: string, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = filename.replace(/[^\w\- ]+/g, '').trim() + '.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** A link that opens Google Calendar with an all-day event filled in (no sign-in setup needed). */
export function googleAddLink(title: string, date: string, endDate?: string | null, details = '', location = ''): string {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${compact(date)}/${compact(addDays(endDate || date, 1))}`, details, location })
  return `https://calendar.google.com/calendar/render?${p}`
}

// ---------- live Google Calendar (optional) ----------

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(cfg: { client_id: string; scope: string; prompt?: string; callback: (r: { access_token?: string; expires_in?: number; error?: string }) => void }): {
            requestAccessToken(o?: { prompt?: string }): void
          }
        }
      }
    }
  }
}

export interface GEvent {
  id: string
  title: string
  start: string // ISO date-time, or YYYY-MM-DD for all-day
  allDay: boolean
  link: string
  location: string
}

const TOKEN = 'mt.gcal.token'
const EVENTS = 'mt.gcal.events'

function loadGIS(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load Google sign-in. Check your connection.'))
    document.head.appendChild(s)
  })
}

/** Ask Google for read-only calendar access (opens Google's own sign-in popup). */
export async function connectGoogle(clientId: string, silent = false): Promise<void> {
  await loadGIS()
  await new Promise<void>((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/calendar.events.readonly',
      callback: (r) => {
        if (r.error || !r.access_token) return reject(new Error(r.error || 'Google did not grant access.'))
        sessionStorage.setItem(TOKEN, JSON.stringify({ token: r.access_token, until: Date.now() + (r.expires_in ?? 3600) * 1000 - 60000 }))
        resolve()
      },
    })
    client.requestAccessToken({ prompt: silent ? '' : 'consent' })
  })
}

export function googleToken(): string | null {
  const raw = sessionStorage.getItem(TOKEN)
  if (!raw) return null
  const t = JSON.parse(raw) as { token: string; until: number }
  return t.until > Date.now() ? t.token : null
}

export function disconnectGoogle() {
  sessionStorage.removeItem(TOKEN)
  localStorage.removeItem(EVENTS)
}

/** Upcoming events from the primary calendar (next 14 days); cached so the top bar works offline. */
export async function fetchGoogleEvents(): Promise<GEvent[]> {
  const token = googleToken()
  if (!token) throw new Error('Not connected to Google Calendar.')
  const now = new Date()
  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: new Date(now.getTime() + 14 * 86400000).toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  })
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 401) {
    sessionStorage.removeItem(TOKEN)
    throw new Error('Google sign-in expired. Connect again.')
  }
  if (!res.ok) throw new Error(`Google Calendar answered ${res.status}.`)
  const j = (await res.json()) as { items: { id: string; summary?: string; start: { dateTime?: string; date?: string }; htmlLink: string; location?: string; status?: string }[] }
  const events = j.items
    .filter((e) => e.status !== 'cancelled')
    .map((e) => ({ id: e.id, title: e.summary || '(no title)', start: e.start.dateTime ?? e.start.date ?? '', allDay: !e.start.dateTime, link: e.htmlLink, location: e.location ?? '' }))
  saveCache(EVENTS, JSON.stringify({ at: Date.now(), events }))
  return events
}

export function cachedGoogleEvents(): GEvent[] {
  const raw = localStorage.getItem(EVENTS)
  if (!raw) return []
  return (JSON.parse(raw) as { events: GEvent[] }).events
}

/** When a Google event starts, as a Date (all-day events: 00:00 local). */
export function eventDate(e: GEvent): Date {
  if (e.allDay) {
    const [y, m, d] = e.start.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(e.start)
}
