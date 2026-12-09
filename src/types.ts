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

// ---------- Teaching ----------

export type CourseLevel = 'foundation' | 'undergraduate' | 'graduate'

export interface Meeting {
  day: number // 0 = Sunday … 6 = Saturday
  start: string // "09:00"
  end: string // "10:15"
  room: string
}

export interface Lesson {
  id: string
  week: number | null
  date: string | null // "2027-01-18"
  title: string
  notes: string
  done: boolean
}

export type HomeworkStatus = 'planned' | 'assigned' | 'graded'
export interface Homework {
  id: string
  title: string
  due: string | null
  notes: string
  status: HomeworkStatus
}

export type EventKind = 'exam' | 'quiz' | 'holiday' | 'other'
export interface CourseEvent {
  id: string
  date: string
  title: string
  kind: EventKind
}

export type MaterialKind = 'syllabus' | 'textbook' | 'other'
export interface Material {
  id: string
  kind: MaterialKind
  title: string
  url: string // web link, or empty when a file is stored
  fileId: string | null // stored on this device (IndexedDB)
  fileName: string
  size: number
}

export interface Course {
  id: string
  profileId: string
  createdAt: string
  updatedAt: string
  name: string // "Calculus II"
  code: string // "MATH 102"
  level: CourseLevel
  term: string // "Spring 2027"
  startDate: string
  endDate: string
  meetings: Meeting[]
  lessons: Lesson[]
  homework: Homework[]
  events: CourseEvent[]
  materials: Material[]
}
