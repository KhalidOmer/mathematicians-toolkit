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
  // Connections set up in Settings (all optional)
  links?: Links
  // Colour theme picked in Settings (default: burgundy)
  theme?: import('./theme').ThemeId
}

export interface Links {
  crcUrl?: string // CRC app address; may contain {code} {name} {term} {id}
  ntfyTopic?: string // phone digest topic on ntfy.sh
  googleClientId?: string // OAuth client id for live Google Calendar
}

export type AIProvider = 'none' | 'gemini' | 'claude' | 'openai'

// How this person's AI features are powered. Each user brings their own AI;
// the app never pays for or proxies AI usage.
export interface AISettings {
  provider: AIProvider
  apiKey: string // stays on this device; only sent to the chosen provider
  model: string // empty = provider default
}

export type SectionId = 'home' | 'teaching' | 'research' | 'reading' | 'news' | 'settings'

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

// ---------- Research ----------

export interface Paper {
  id: string // OpenAlex id, e.g. "W4391234567"
  title: string
  authors: string[]
  date: string // publication date
  venue: string // journal name or "arXiv"
  url: string // best link: open-access PDF/landing page or DOI
  doi: string
  openAccess: boolean
  abstract: string
  citedBy?: number
}

export type PaperStatus = 'saved' | 'to-read' | 'read'
export interface SavedPaper extends Paper {
  profileId: string
  status: PaperStatus
  savedAt: string
  note: string
  summary: string // AI summary, if made
}

export interface Idea {
  id: string
  profileId: string
  title: string
  body: string // text with $…$ math
  tags: string[]
  paperIds?: string[] // linked saved papers
  createdAt: string
  updatedAt: string
}

export type DeadlineKind = 'conference' | 'submission' | 'grant' | 'review' | 'other'
export interface Deadline {
  id: string
  profileId: string
  title: string
  kind: DeadlineKind
  date: string // the deadline, or a conference's first day
  endDate: string | null // conference last day
  location: string
  url: string
  notes: string
  done: boolean
}

/** An author from OpenAlex: either the user's own scholar profile (me) or someone they follow. */
export interface Scholar {
  id: string // OpenAlex author id, e.g. "A5023888391"
  profileId: string
  name: string
  institution: string
  orcid: string
  works: number
  citations: number
  hIndex: number
  me: boolean
}

export type SubmissionStatus = 'drafting' | 'submitted' | 'under-review' | 'revision' | 'accepted' | 'published' | 'rejected'
export interface Submission {
  id: string
  profileId: string
  title: string
  journal: string
  coauthors: string
  status: SubmissionStatus
  submittedOn: string | null
  url: string
  notes: string
  history: { status: SubmissionStatus; date: string }[]
}

// ---------- Today's reading ----------

export type ReadingKind = 'paper' | 'chapter' | 'article' | 'video' | 'other'
export type ReadingStatus = 'queued' | 'reading' | 'done'
export interface ReadingItem {
  id: string
  profileId: string
  title: string
  url: string
  kind: ReadingKind
  by: string // authors, book, channel…
  minutes: number | null // estimated length
  why: string // why it was suggested / note to self
  status: ReadingStatus
  bookmark: string // "I stopped here": page, section, timestamp…
  bookmarkAt: string | null
  progress: number // 0–100
  paperId: string | null // link to a saved research paper
  addedAt: string
  finishedAt: string | null
}

export interface ReadingNote {
  id: string
  profileId: string
  itemId: string
  date: string
  body: string // with $…$ math
  updatedAt: string
}

/** Minutes read on one reading day. id = date. */
export interface ReadingLog {
  id: string
  profileId: string
  date: string
  minutes: number
  itemIds: string[]
}
