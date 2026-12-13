import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * How long the stage in `host` took to show `library`'s examples, from the render that asked for
 * them (in render, not an effect: the examples' own effects run before this hook's) to React's
 * commit, or for islands to the moment `library`'s example is in `host` and each of its islands holds
 * its library's output. Null until then, and again when `key` changes.
 */
export function useMountedMs(
  host: RefObject<HTMLElement | null>,
  library: string,
  key: string,
): number | null {
  const timing = useRef({ key: '', start: 0 })
  if (timing.current.key !== key) timing.current = { key, start: performance.now() }
  const [measured, setMeasured] = useState<{ key: string; ms: number } | null>(null)
  useEffect(() => {
    const element = host.current
    if (!element) return
    const { start } = timing.current
    const done = () => setMeasured({ key, ms: Math.round(performance.now() - start) })
    const islands = () =>
      [...element.querySelectorAll('hamur-island')].filter(
        (island) => (island.closest('[data-library]')?.getAttribute('data-library') ?? library) === library,
      )
    const ready = () =>
      !!element.querySelector(`[data-library="${library}"]`) &&
      islands().every((island) => island.firstElementChild)
    if (ready()) return done()
    const observer = new MutationObserver(() => {
      if (!ready()) return
      observer.disconnect()
      done()
    })
    observer.observe(element, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [host, library, key])
  return measured?.key === key ? measured.ms : null
}
