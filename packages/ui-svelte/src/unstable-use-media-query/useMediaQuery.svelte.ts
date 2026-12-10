import { BROWSER } from 'esm-env'
import { createMediaQuerySource } from '@hamur/ui-dom'
import type { MediaQueryOptions } from '@hamur/ui-dom'

export interface UseMediaQueryOptions extends MediaQueryOptions {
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

const read = <T>(value: T | (() => T)): T =>
  typeof value === 'function' ? (value as () => T)() : value

/**
 * Whether a CSS media query matches, as a reactive reading: `useMediaQuery('(min-width: 600px)').value`.
 *
 * Call it during component setup. `query` and `options` can be given as functions that return them
 * (`() => query`) to follow reactive state; the query is read again, and the subscription
 * replaced, when they change.
 */
export function useMediaQuery(
  query: string | (() => string),
  options: UseMediaQueryOptions | (() => UseMediaQueryOptions) = {},
): { readonly value: boolean } {
  const source = $derived(createMediaQuerySource(read(query), read(options)))
  // The browser's answer is not reactive: a `change` event bumps this to read it again.
  let revision = $state(0)
  const matches = $derived.by(() => {
    void revision
    return BROWSER ? source.getSnapshot() : source.getServerSnapshot()
  })

  $effect(() =>
    source.subscribe(() => {
      revision += 1
    }),
  )

  return {
    get value() {
      return matches
    },
  }
}

export namespace useMediaQuery {
  export type State = UseMediaQueryState
  export type Options = UseMediaQueryOptions
}
