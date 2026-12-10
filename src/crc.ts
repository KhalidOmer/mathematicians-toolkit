import type { Course } from './types'

// Link to the user's separate "CRC and course file" app.

export function crcLink(template: string, c: Course): string {
  return template
    .replaceAll('{code}', encodeURIComponent(c.code || c.name))
    .replaceAll('{name}', encodeURIComponent(c.name))
    .replaceAll('{term}', encodeURIComponent(c.term))
    .replaceAll('{id}', encodeURIComponent(c.id))
}

/** Everything the course file needs, as JSON the CRC app can import. Files stay on this device. */
export function courseFileData(c: Course) {
  return {
    format: 'mathematicians-toolkit/course@1',
    exportedAt: new Date().toISOString(),
    course: {
      name: c.name,
      code: c.code,
      level: c.level,
      term: c.term,
      startDate: c.startDate,
      endDate: c.endDate,
      meetings: c.meetings,
      lessons: c.lessons.map(({ week, date, title, notes, done }) => ({ week, date, title, notes, done })),
      homework: c.homework.map(({ title, due, notes, status }) => ({ title, due, notes, status })),
      events: c.events.map(({ date, title, kind }) => ({ date, title, kind })),
      materials: c.materials.map(({ kind, title, url, fileName }) => ({ kind, title, url, fileName })),
    },
  }
}

export function downloadCourseFile(c: Course) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(courseFileData(c), null, 2)], { type: 'application/json' }))
  a.download = `${(c.code || c.name).replace(/[^\w\- ]+/g, '')} ${c.term}`.trim() + ' course file.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
