// Core data model. Every piece of data belongs to a profile, so the app is
// multi-user from day one (each colleague gets their own profile).

export type TeachingLevel = 'undergraduate' | 'graduate' | 'both' | 'none'
export type ProblemLevel = 'mine' | 'students' | 'mix'

export interface Profile {
  id: string
  createdAt: string
  updatedAt: string
  // About you
  name: string
  title: string // e.g. "Dr.", "Prof."
  institution: string
  // Research
  field: string // main area, e.g. "Algebra"
  researchInterests: string[] // e.g. ["Graph theory", "Graphs of groups"]
  // Teaching (courses are added later in the Teaching section's guided setup)
  teachingLevel: TeachingLevel
  // Daily habits
  readingMinutes: number
  problemLevel: ProblemLevel
  timezone: string // IANA zone, e.g. "Asia/Dubai"
  digestTime: string // "07:00"
  // AI (optional; older profiles may not have it)
  ai?: AISettings
}

export type AIProvider = 'none' | 'gemini' | 'claude' | 'openai'

// How this person's AI features are powered. Each user brings their own AI;
// the app never pays for or proxies AI usage.
export interface AISettings {
  provider: AIProvider
  apiKey: string // stays on this device; only sent to the chosen provider
  model: string // empty = provider default
}

export type SectionId = 'home' | 'teaching' | 'research' | 'reading' | 'news'
