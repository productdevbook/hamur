/**
 * The theme (docs boards of 2026-11-05): `data-theme="light" | "dark"` on <html>, the reader's
 * choice from localStorage, else the system's. `THEME_SCRIPT` runs before the first paint
 * (root.tsx), so a page never flashes the other theme; `useTheme` reads it after hydration and
 * the toggle stores the choice.
 */
import { useCallback, useEffect, useState } from 'react'

type Theme = 'dark' | 'light'

/** The localStorage key; the old site stored `light` here too, so a reader's choice carries over. */
const THEME_KEY = 'docs-theme'

export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='light'&&t!=='dark'){try{t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){t='light'}}document.documentElement.dataset.theme=t})()`

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

const store = (choice: Theme | null) => {
  try {
    if (choice) localStorage.setItem(THEME_KEY, choice)
    else localStorage.removeItem(THEME_KEY)
  } catch {
    // The theme still applies for this visit.
  }
}

/** The current theme and a toggle that stores the choice. The prerendered HTML renders light. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>('light')
  useEffect(() => {
    setTheme(read())
    // Another tab, or another toggle on this page, changed it.
    const observer = new MutationObserver(() => setTheme(read()))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])
  const toggle = useCallback(() => {
    const next: Theme = read() === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    setTheme(next)
    store(next)
  }, [])
  return [theme, toggle] as const
}

const DARK = '(prefers-color-scheme: dark)'

/**
 * The reader's own choice, 'system' without one, and its setter; null in the prerendered HTML. The
 * page follows the system while the choice is 'system'.
 */
export function useThemeChoice() {
  const [choice, setChoice] = useState<Theme | 'system' | null>(null)
  useEffect(() => {
    const sync = () => {
      let stored: string | null = null
      try {
        stored = localStorage.getItem(THEME_KEY)
      } catch {
        // Without storage the page follows the system.
      }
      setChoice(stored === 'light' || stored === 'dark' ? stored : 'system')
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (choice !== 'system') return
    const system = window.matchMedia(DARK)
    const follow = () => {
      document.documentElement.dataset.theme = system.matches ? 'dark' : 'light'
    }
    follow()
    system.addEventListener('change', follow)
    return () => system.removeEventListener('change', follow)
  }, [choice])
  const choose = useCallback((next: Theme | 'system') => {
    store(next === 'system' ? null : next)
    if (next !== 'system') document.documentElement.dataset.theme = next
    setChoice(next)
  }, [])
  return [choice, choose] as const
}
