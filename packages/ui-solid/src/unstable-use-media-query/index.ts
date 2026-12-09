import { createEffect, createSignal, untrack } from 'solid-js'
import { createMediaQuerySource } from '@hamur/ui-dom'
import type { MediaQueryOptions } from '@hamur/ui-dom'

const read = <T>(value: T | (() => T)): T =>
  typeof value === 'function' ? (value as () => T)() : value

/**
 * Whether a media query matches, as an accessor.
 *
 * Until the component has mounted (on the server, and in the first client render) it holds the
 * server snapshot: `defaultMatches`, or what `ssrMatchMedia` answers, or, with `noSsr`, the
 * browser's answer. It subscribes to the query once mounted, holds the browser's answer from then
 * on, and unsubscribes when the owner is disposed. A change of the query or of an option
 * subscribes again.
 *
 * `query` and `options` can be values or getters. Without `matchMedia` (in `jsdom`, or with
 * `matchMedia: null`) the accessor is `defaultMatches` and never changes.
 */
export function useMediaQuery(
  query: string | (() => string),
  options: useMediaQuery.Options | (() => useMediaQuery.Options) = {},
): () => boolean {
  const [matches, setMatches] = createSignal(
    untrack(() => createMediaQuerySource(read(query), read(options)).getServerSnapshot()),
  )

  // A field per dependency: a change of any of them subscribes again, an unrelated one does not.
  createEffect(
    () => {
      const current = read(options)
      return [
        read(query),
        current.defaultMatches,
        current.matchMedia,
        current.ssrMatchMedia,
        current.noSsr,
      ] as const
    },
    ([text, defaultMatches, matchMedia, ssrMatchMedia, noSsr]) => {
      const source = createMediaQuerySource(text, {
        defaultMatches,
        matchMedia,
        ssrMatchMedia,
        noSsr,
      })
      setMatches(source.getSnapshot())
      return source.subscribe(() => setMatches(source.getSnapshot()))
    },
  )

  return matches
}

export interface UseMediaQueryOptions extends MediaQueryOptions {}

export interface UseMediaQueryState {}

export namespace useMediaQuery {
  export type State = UseMediaQueryState
  export type Options = UseMediaQueryOptions
}
