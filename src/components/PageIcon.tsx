// Abstract page icons, one per page. Three drawn styles; PAGE_ICON_STYLE picks one.
// Shapes use currentColor; "cut-outs" use var(--icon-bg), the colour behind the icon.
import type { ReactNode } from 'react'

export type PageKey = 'home' | 'teaching' | 'research' | 'reading' | 'news' | 'settings'
type IconSet = Record<PageKey, ReactNode>

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const cut = 'var(--icon-bg, #fff)'

const fineLines: IconSet = {
  home: (<g {...line}><path d="M3.5 17.5h17" /><path d="M7 17.5a5 5 0 0 1 10 0" /><path d="M12 6.5v2M6.2 9.2l1.3 1.3M17.8 9.2l-1.3 1.3" /></g>),
  teaching: (<><path {...line} d="M4 19.5h5v-5h5v-5h5" /><circle cx="19" cy="5.5" r="1.6" fill="currentColor" /></>),
  research: (<><g {...line}><circle cx="12" cy="12" r="8" /><circle cx="14" cy="10" r="4" /></g><circle cx="15" cy="9" r="1.4" fill="currentColor" /></>),
  reading: (<g {...line}><path d="M3.5 6.5c3-1.2 6-.8 8.5 1.3 2.5-2.1 5.5-2.5 8.5-1.3v11c-3-1.2-6-.8-8.5 1.3-2.5-2.1-5.5-2.5-8.5-1.3z" /><path d="M12 7.8v11" /></g>),
  news: (<><g {...line}><path d="M4.5 13.5a6 6 0 0 1 6 6" /><path d="M4.5 8.5a11 11 0 0 1 11 11" /><path d="M4.5 3.8a15.7 15.7 0 0 1 15.7 15.7" /></g><circle cx="5" cy="19" r="1.6" fill="currentColor" /></>),
  settings: (<><path {...line} d="M4 8h16M4 16h16" /><g {...line} fill={cut}><circle cx="9" cy="8" r="2.4" /><circle cx="15.5" cy="16" r="2.4" /></g></>),
}

const boldShapes: IconSet = {
  home: (<><path d="M5 17a7 7 0 0 1 14 0z" fill="currentColor" /><rect x="3" y="18.5" width="18" height="2" rx="1" fill="currentColor" /></>),
  teaching: (<><path d="M12 21v-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M12 13c0-4 2.5-7 7-7 0 4-2.5 7-7 7z" fill="currentColor" /><path d="M12 15c0-3-2-5.5-6-5.5 0 3 2 5.5 6 5.5z" fill="currentColor" opacity=".55" /></>),
  research: (<><circle cx="9.5" cy="12" r="6.5" fill="currentColor" opacity=".45" /><circle cx="14.5" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 6.6a6.5 6.5 0 0 1 0 10.8 6.5 6.5 0 0 1 0-10.8z" fill="currentColor" /></>),
  reading: (<path d="M15.5 3.5A8.8 8.8 0 1 0 20.5 17 7 7 0 0 1 15.5 3.5z" fill="currentColor" />),
  news: (<><path d="M11 2.5c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="currentColor" /><circle cx="18.5" cy="18.5" r="2.2" fill="currentColor" opacity=".55" /></>),
  settings: (<><circle cx="12" cy="12" r="8.5" fill="currentColor" /><path d="M12 12l3.6-3.6" stroke={cut} strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="12" r="1.6" fill={cut} /></>),
}

const dot = (cx: number, cy: number, r: number) => <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" />
const dotsAndPaths: IconSet = {
  home: (<><circle cx="12" cy="12" r="8" {...line} strokeWidth={1.6} />{dot(12, 12, 3.2)}</>),
  teaching: (<><path {...line} strokeWidth={1.6} d="M5 18L11 13L18 6" />{dot(5, 18, 1.8)}{dot(11, 13, 2.4)}{dot(18, 6, 3.1)}</>),
  research: (<>{dot(5, 7, 1.5)}{dot(9, 17.5, 1.5)}{dot(19, 18, 1.5)}{dot(6, 13, 1.1)}{dot(12, 5, 1.1)}{dot(15.5, 10.5, 2)}<circle cx="15.5" cy="10.5" r="4.6" {...line} strokeWidth={1.6} /></>),
  reading: (<><path {...line} strokeWidth={1.6} d="M3.5 15h17" />{dot(4.5, 15, 1.8)}{dot(9.5, 15, 1.8)}{dot(14.5, 15, 1.8)}<path d="M12.8 4h3.4v7l-1.7-1.5-1.7 1.5z" fill="currentColor" /><circle cx="19.5" cy="15" r="1.8" fill={cut} stroke="currentColor" strokeWidth="1.6" /></>),
  news: (<>{dot(12, 12, 3)}<path {...line} strokeWidth={1.6} d="M12 7.5V4.5M16 14.5l2.6 1.5M8 14.5l-2.6 1.5" />{dot(12, 3.5, 1.5)}{dot(19.5, 16.6, 1.5)}{dot(4.5, 16.6, 1.5)}</>),
  settings: (<>{[6, 12, 18].flatMap((y) => [6, 12, 18].filter((x) => !(x === 12 && y === 12)).map((x) => dot(x, y, 1.5)))}<circle cx="12" cy="12" r="2.6" {...line} strokeWidth={1.6} /></>),
}

export const ICON_STYLES = { fineLines, boldShapes, dotsAndPaths }
export const PAGE_ICON_STYLE: keyof typeof ICON_STYLES = 'dotsAndPaths'

export default function PageIcon({ page, size = 18 }: { page: PageKey; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="page-icon">
      {ICON_STYLES[PAGE_ICON_STYLE][page]}
    </svg>
  )
}
