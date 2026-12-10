import { createRoot, createSignal, flush } from 'solid-js'
import { useMediaQuery } from '../src/unstable-use-media-query'

// Upstream's server snapshot tests render with `renderToString`, which the neutral layer lacks
// (`serverRendering`). The server snapshot is what the accessor holds before the effect that
// subscribes has run, which is all a server render ever sees.
function createMatchMedia(initialMatches: boolean) {
  const listeners = new Set<() => void>()
  const mediaQueryList = {
    matches: initialMatches,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }
  const matchMedia = vi.fn(() => mediaQueryList) as unknown as typeof window.matchMedia
  return {
    matchMedia,
    listeners,
    setMatches(matches: boolean) {
      mediaQueryList.matches = matches
      listeners.forEach((listener) => listener())
    },
  }
}

describe('useMediaQuery', () => {
  it('holds the ssrMatchMedia answer before it subscribes', () => {
    const ssrMatchMedia = vi.fn(() => ({ matches: true }))
    const dispose = createRoot((disposeRoot) => {
      const matches = useMediaQuery('(min-width: 600px)', { ssrMatchMedia })
      expect(ssrMatchMedia).toHaveBeenCalledWith('(min-width: 600px)')
      expect(matches()).toBe(true)
      return disposeRoot
    })
    dispose()
  })

  it('holds the browser answer before it subscribes with noSsr', () => {
    const media = createMatchMedia(true)
    createRoot((dispose) => {
      expect(
        useMediaQuery('(min-width: 600px)', { noSsr: true, matchMedia: media.matchMedia })(),
      ).toBe(true)
      dispose()
    })
  })

  it('follows the query, subscribes again for a new one and unsubscribes on dispose', () => {
    const media = createMatchMedia(false)
    const [query, setQuery] = createSignal('(min-width: 600px)')
    // The writes below happen outside the root, as an event handler would make them.
    const { matches, dispose } = createRoot((dispose) => ({
      matches: useMediaQuery(query, { matchMedia: media.matchMedia }),
      dispose,
    }))
    flush()
    expect(media.matchMedia).toHaveBeenLastCalledWith('(min-width: 600px)')
    expect(matches()).toBe(false)
    expect(media.listeners.size).toBe(1)

    media.setMatches(true)
    flush()
    expect(matches()).toBe(true)

    setQuery('(min-width: 900px)')
    flush()
    expect(media.matchMedia).toHaveBeenLastCalledWith('(min-width: 900px)')
    expect(media.listeners.size).toBe(1)

    dispose()
    expect(media.listeners.size).toBe(0)
  })
})
