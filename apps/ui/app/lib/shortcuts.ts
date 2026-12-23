/**
 * Keys that stand for a link or a letter of a case (the numbers over a page's contents, the
 * letters of the component list). They work while the case is in view and nothing that takes keys
 * itself has focus, never with a modifier, and the reader can turn them off for the whole site
 * (`useShortcutsOn`), since a single key can also be a word of someone who dictates.
 */
import { useCallback, useEffect, useRef, useSyncExternalStore, type RefObject } from 'react'
import { keyName, takesKeys } from './key-names'

const KEY = 'hamur-keys'
const readers = new Set<() => void>()

const wanted = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

/** Whether single keys act on the site's cases, and the setter that remembers it. */
export function useShortcutsOn() {
  const on = useSyncExternalStore(
    (change) => {
      readers.add(change)
      return () => readers.delete(change)
    },
    wanted,
    () => true,
  )
  const set = useCallback((next: boolean) => {
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off')
    } catch {
      // The choice lasts as long as the storage lets it.
    }
    for (const reader of readers) reader()
  }, [])
  return [on, set] as const
}

/**
 * Calls `onKey` with a single key pressed while `board` is in view; true from it means the key was
 * used. The drawn key (`data-key`) goes down with it.
 */
export function useShortcuts(
  board: RefObject<HTMLElement | null>,
  onKey: (key: string) => boolean,
) {
  const [on] = useShortcutsOn()
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    const element = board.current
    if (!element || !on) return
    const lower = (key: string, down: boolean) => {
      for (const cap of element.querySelectorAll(`[data-key="${CSS.escape(key)}"]`))
        cap.toggleAttribute('data-down', down)
    }
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (takesKeys(document.activeElement) || document.querySelector('[role="dialog"]')) return
      const key = keyName(e.key)
      if (!latest.current(key)) return
      e.preventDefault()
      lower(key, true)
    }
    const up = (e: KeyboardEvent) => lower(keyName(e.key), false)
    let stop: AbortController | null = null
    const seen = new IntersectionObserver((entries) => {
      stop?.abort()
      stop = null
      if (!entries.at(-1)!.isIntersecting) return
      stop = new AbortController()
      document.addEventListener('keydown', down, { signal: stop.signal })
      document.addEventListener('keyup', up, { signal: stop.signal })
    })
    seen.observe(element)
    return () => {
      seen.disconnect()
      stop?.abort()
    }
  }, [board, on])
}
