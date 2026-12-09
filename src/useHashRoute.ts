import { useEffect, useState } from 'react'
import type { SectionId } from './types'

const valid: SectionId[] = ['home', 'teaching', 'research', 'reading', 'news']

function read(): SectionId {
  const h = window.location.hash.replace(/^#\/?/, '') as SectionId
  return valid.includes(h) ? h : 'home'
}

// Tiny router: #/teaching, #/research, ... Works when opened as a local file too.
export function useHashRoute(): [SectionId, (s: SectionId) => void] {
  const [route, setRoute] = useState<SectionId>(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [route, (s) => (window.location.hash = s === 'home' ? '' : `/${s}`)]
}
