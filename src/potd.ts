import { useSyncExternalStore } from 'react'
import type { Course, Profile } from './types'
import { askAI } from './ai'
import { BANK, bankProblem, type Problem } from './problems'
import { save } from './storage'
import { courseStatus, progress, today } from './schedule'

// Problem of the day: the built-in bank gives one instantly; with AI connected the
// user can ask for a fresh one (tied to their field or to what their class is on now).
// The day's AI problem is cached so it stays the same all day.

const key = (profileId: string, date: string) => `mt.potd.${profileId}.${date}`
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function read(profileId: string, date: string): string | null {
  return localStorage.getItem(key(profileId, date))
}

export function useProblemOfDay(profile: Profile): Problem {
  const date = today()
  const raw = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => read(profile.id, date),
  )
  if (raw) {
    try {
      return JSON.parse(raw) as Problem
    } catch {
      /* fall through */
    }
  }
  return bankProblem(date, profile.problemLevel)
}

export function setProblemOfDay(profileId: string, p: Problem | null) {
  const k = key(profileId, today())
  if (p) save(k, JSON.stringify(p))
  else localStorage.removeItem(k)
  emit()
}

/** Pick another bank problem (no AI). */
export function shuffleBank(profileId: string, current: Problem, level: Problem['level']) {
  const pool = BANK.filter((p) => p.level === level && p.id !== current.id)
  setProblemOfDay(profileId, { ...pool[Math.floor(Math.random() * pool.length)], source: 'bank' })
}

const SYSTEM = `You write one problem of the day for a mathematics professor. Reply with JSON only:
{"topic": string, "statement": string, "hint": string, "answer": string}
Use LaTeX inside $...$ for all math. The problem must be correct, self-contained, solvable in 10-20 minutes, with a short hint and a short final answer (or a one-line proof idea). Do not reveal the answer in the hint.`

export async function aiProblem(profile: Profile, courses: Course[], level: Problem['level']): Promise<Problem> {
  if (!profile.ai) throw new Error('No AI connected.')
  let context: string
  if (level === 'students') {
    const current = courses.filter((c) => courseStatus(c) === 'running')
    const topics = current.map((c) => `${c.name}: currently on "${progress(c).next?.title ?? 'general review'}"`).join('; ')
    context = topics ? `For the professor's students. Courses and current topics: ${topics}. Base it on one of these topics.` : 'For undergraduate students (pre-calculus or calculus).'
  } else {
    context = `At the professor's own research level. Field: ${profile.field}. Interests: ${profile.researchInterests.join(', ') || 'general'}.`
  }
  const raw = await askAI(profile.ai, `${context}\nDate: ${today()}. Make it different from common textbook examples.`, SYSTEM)
  const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  if (!j.statement) throw new Error('The AI reply was empty. Try again.')
  return { id: 'ai-' + Date.now(), level, topic: String(j.topic ?? ''), statement: String(j.statement), hint: String(j.hint ?? ''), answer: String(j.answer ?? ''), source: 'ai' }
}
