import { addEventListener } from '@hamur/ui-utils/addEventListener'

export interface MediaQueryOptions {
  /** The value before the browser can be asked, on the server and during the first render. */
  defaultMatches?: boolean | undefined
  /** Replaces `window.matchMedia`, for an iframe's window for example. */
  matchMedia?: typeof window.matchMedia | undefined
  /** Answers the query on the server. */
  ssrMatchMedia?: ((query: string) => { matches: boolean }) | undefined
  /** Reads the browser's answer on the server snapshot too, for values used only on the client. */
  noSsr?: boolean | undefined
}

/**
 * A media query as an external store: `subscribe` and `getSnapshot` are what React's
 * `useSyncExternalStore` takes, and what a signal, a rune or an Angular signal can wrap.
 */
export interface MediaQuerySource {
  getSnapshot: () => boolean
  getServerSnapshot: () => boolean
  subscribe: (notify: () => void) => () => void
}

/** The query without a leading `@media`. */
export function normalizeMediaQuery(query: string) {
  return query.replace(/^@media( ?)/m, '')
}

function getDefaultMatchMedia() {
  // jsdom has no `matchMedia`; every browser Base UI supports has it. Without it the query never
  // matches and never changes.
  return typeof window !== 'undefined' && typeof window.matchMedia !== 'undefined'
    ? window.matchMedia
    : null
}

export function createMediaQuerySource(
  query: string,
  options: MediaQueryOptions = {},
): MediaQuerySource {
  const normalized = normalizeMediaQuery(query)
  const {
    defaultMatches = false,
    matchMedia = getDefaultMatchMedia(),
    ssrMatchMedia = null,
    noSsr = false,
  } = options

  const getDefaultSnapshot = () => defaultMatches

  let getServerSnapshot = getDefaultSnapshot
  if (noSsr && matchMedia) {
    getServerSnapshot = () => matchMedia(normalized).matches
  } else if (ssrMatchMedia !== null) {
    const { matches } = ssrMatchMedia(normalized)
    getServerSnapshot = () => matches
  }

  if (matchMedia === null) {
    return { getSnapshot: getDefaultSnapshot, getServerSnapshot, subscribe: () => () => {} }
  }

  const mediaQueryList = matchMedia(normalized)
  return {
    getSnapshot: () => mediaQueryList.matches,
    getServerSnapshot,
    subscribe: (notify) => addEventListener(mediaQueryList, 'change', notify),
  }
}
