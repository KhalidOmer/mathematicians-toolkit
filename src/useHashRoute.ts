import { useEffect, useState } from 'react'
import type { SectionId } from './types'

const valid: SectionId[] = ['home', 'teaching', 'research', 'reading', 'news', 'settings']

export interface Route {
  section: SectionId
  sub: string // e.g. a course id in #/teaching/<id>
}

function read(): Route {
  const [s, ...rest] = window.location.hash.replace(/^#\/?/, '').split('/')
  return valid.includes(s as SectionId) ? { section: s as SectionId, sub: rest.join('/') } : { section: 'home', sub: '' }
}

export function go(section: SectionId, sub = '') {
  window.location.hash = section === 'home' ? '' : `/${section}${sub ? '/' + sub : ''}`
}

// Tiny router: #/teaching, #/teaching/<courseId>, ... Works when opened as a local file too.
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
