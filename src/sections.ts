import type { SectionId } from './types'

export interface SectionInfo {
  id: Exclude<SectionId, 'home'>
  label: string
  short: string // phone bottom menu
  icon: string
  blurb: string
  comingSoon: string[]
}

// The four main sections. Each is a placeholder for now and gets built in its own step.
export const SECTIONS: SectionInfo[] = [
  {
    id: 'teaching',
    label: 'My teaching',
    short: 'Teaching',
    icon: '∫',
    blurb: 'Your courses, schedule and classroom tools.',
    comingSoon: [
      'Course file and Prepare CRC (open your Course File desktop app)',
    ],
  },
  {
    id: 'research',
    label: 'My research',
    short: 'Research',
    icon: '◇',
    blurb: 'New papers and developments in your field.',
    comingSoon: [
      'Recent papers from arXiv and journals in your interests',
      'Ideas notebook',
      'Deadlines and conference calendar',
    ],
  },
  {
    id: 'reading',
    label: "Today's reading",
    short: 'Reading',
    icon: '¶',
    blurb: 'A little reading every day, with notes.',
    comingSoon: [
      'Three suggestions each morning, you pick one',
      '"I stopped here" bookmark',
      'LaTeX notes, searchable and exportable to PDF',
      'Weekly summary',
    ],
  },
  {
    id: 'news',
    label: 'Math news',
    short: 'News',
    icon: '✦',
    blurb: 'What is happening in the math world.',
    comingSoon: ['5 to 10 news items a day (Quanta and more)', 'On this day in math'],
  },
]
