import type { AISettings, Course, EventKind } from './types'
import { aiEnabled, askAI } from './ai'

// Reads a syllabus (PDF, text, or pasted) and pulls out lessons, exams and homework.
// With AI connected it asks the user's AI; otherwise it uses a simple line reader.

export interface Extracted {
  lessons: { week: number | null; date: string | null; title: string }[]
  events: { date: string; title: string; kind: EventKind }[]
  homework: { title: string; due: string | null }[]
  textbook: string | null
  usedAI: boolean
}

export async function fileToText(file: File): Promise<string> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const pdfjs = await import('pdfjs-dist')
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent()
      // keep line breaks: pdf.js marks the end of a line with hasEOL
      pages.push(content.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join(''))
    }
    return pages.join('\n')
  }
  if (/\.docx$/i.test(file.name)) throw new Error('Word files are not supported yet. Save it as PDF, or copy and paste the text.')
  return file.text()
}

const SYSTEM = `You extract course structure from a university syllabus. Reply with JSON only, no prose, matching:
{"lessons":[{"week":number|null,"date":"YYYY-MM-DD"|null,"title":string}],
 "events":[{"date":"YYYY-MM-DD","title":string,"kind":"exam"|"quiz"|"holiday"|"other"}],
 "homework":[{"title":string,"due":"YYYY-MM-DD"|null}],
 "textbook":string|null}
Rules: one lesson per topic/section in teaching order, short titles (e.g. "7.1 Integration by parts").
Only include dates that the syllabus states or that follow clearly from it; otherwise null. Events need a date; skip undated ones.
textbook = full reference of the main textbook if given.`

export async function extractWithAI(ai: AISettings, text: string, course: Course): Promise<Extracted> {
  const prompt = `Course: ${course.name} ${course.code}. Term ${course.term}, ${course.startDate} to ${course.endDate}.

SYLLABUS:
${text.slice(0, 60_000)}`
  const raw = await askAI(ai, prompt, SYSTEM)
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)
  let data: Partial<Extracted>
  try {
    data = JSON.parse(json)
  } catch {
    throw new Error('The AI reply could not be read. Try again, or use the simple reader.')
  }
  const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
  return {
    lessons: (data.lessons ?? [])
      .filter((l) => l && l.title)
      .map((l) => ({ week: typeof l.week === 'number' ? l.week : null, date: isDate(l.date) ? l.date : null, title: String(l.title) })),
    events: (data.events ?? [])
      .filter((e) => e && isDate(e.date) && e.title)
      .map((e) => ({ date: e.date, title: String(e.title), kind: (['exam', 'quiz', 'holiday', 'other'].includes(e.kind) ? e.kind : 'other') as EventKind })),
    homework: (data.homework ?? []).filter((h) => h && h.title).map((h) => ({ title: String(h.title), due: isDate(h.due) ? h.due : null })),
    textbook: typeof data.textbook === 'string' ? data.textbook : null,
    usedAI: true,
  }
}

/** Simple reader: finds lines like "Week 3: Integration by parts" or "Lecture 5 - Series". */
export function extractSimple(text: string): Extracted {
  const lessons: Extracted['lessons'] = []
  const homework: Extracted['homework'] = []
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const head = /^(week|wk|lecture|lesson|class|session|day|unit|chapter|ch\.?|section)\s*(\d+)\s*[:.\-–—)]?\s*(.*)$/i
  for (const line of lines) {
    const m = line.match(head)
    if (m) {
      const kind = m[1].toLowerCase()
      const n = Number(m[2])
      const title = m[3].trim()
      if (!title) continue
      // split "Week 2: 7.1 Parts; 7.2 Trig integrals" into separate lessons
      const parts = title.split(/\s*[;•]\s*/).filter(Boolean)
      for (const p of parts) lessons.push({ week: kind.startsWith('w') ? n : null, date: null, title: p })
      continue
    }
    if (/^(homework|hw|assignment|problem set|ps)\s*\d+/i.test(line)) homework.push({ title: line.slice(0, 120), due: null })
  }
  return { lessons, events: [], homework, textbook: null, usedAI: false }
}

export async function extract(ai: AISettings | undefined, text: string, course: Course, useAI: boolean): Promise<Extracted> {
  if (useAI && aiEnabled(ai)) return extractWithAI(ai, text, course)
  return extractSimple(text)
}
