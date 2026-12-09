import * as React from 'react'
import { createMediaQuerySource } from '@hamur/ui-dom'
import { useSyncExternalStore } from 'use-sync-external-store/shim'

export function useMediaQuery(query: string, options: useMediaQuery.Options): boolean {
  const { defaultMatches, matchMedia, ssrMatchMedia, noSsr } = options

  const { getSnapshot, getServerSnapshot, subscribe } = React.useMemo(
    () => createMediaQuerySource(query, { defaultMatches, matchMedia, ssrMatchMedia, noSsr }),
    [query, defaultMatches, matchMedia, ssrMatchMedia, noSsr],
  )

  const match = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useDebugValue({ query, match })
  }

  return match
}

export interface UseMediaQueryOptions {
  /**
   * As `window.matchMedia()` is unavailable on the server,
   * it returns a default matches during the first mount.
   * @default false
   */
  defaultMatches?: boolean | undefined
  /**
   * You can provide your own implementation of matchMedia.
   * This can be used for handling an iframe content window.
   */
  matchMedia?: typeof window.matchMedia | undefined
  /**
   * To perform the server-side hydration, the hook needs to render twice.
   * A first time with `defaultMatches`, the value of the server, and a second time with the resolved value.
   * This double pass rendering cycle comes with a drawback: it's slower.
   * You can set this option to `true` if you use the returned value **only** client-side.
   * @default false
   */
  noSsr?: boolean | undefined
  /**
   * You can provide your own implementation of `matchMedia`, it's used when rendering server-side.
   */
  ssrMatchMedia?: ((query: string) => { matches: boolean }) | undefined
}

export interface UseMediaQueryState {}

export namespace useMediaQuery {
  export type State = UseMediaQueryState
  export type Options = UseMediaQueryOptions
}
