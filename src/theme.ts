// Colour themes. Each user picks one in Settings; the CSS lives in styles.css.
// The first theme (navy) is the default for anyone who has not picked one.
export const DEFAULT_THEME: ThemeId = 'navy'
export type ThemeId = 'navy' | 'walnut' | 'forest' | 'midnight' | 'slate' | 'burgundy'

export const THEMES: { id: ThemeId; name: string; frame: string; accent: string; paper: string }[] = [
  { id: 'navy', name: 'Navy and white', frame: '#0f2240', accent: '#1f63d6', paper: '#ffffff' },
  { id: 'walnut', name: 'Espresso and walnut', frame: '#17120f', accent: '#8b5a2b', paper: '#f3ece1' },
  { id: 'forest', name: 'Forest green', frame: '#14201b', accent: '#2f6b4f', paper: '#f2f0e8' },
  { id: 'midnight', name: 'Midnight blue and brass', frame: '#151a26', accent: '#a67c2e', paper: '#f4f1ea' },
  { id: 'slate', name: 'Slate grey and terracotta', frame: '#1f2328', accent: '#b5532d', paper: '#f4efe9' },
  { id: 'burgundy', name: 'Charcoal and burgundy', frame: '#1b1416', accent: '#7f2337', paper: '#f5f0ec' },
]

export function applyTheme(id: ThemeId | undefined) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0]
  const root = document.documentElement
  root.dataset.theme = t.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.frame)
}
