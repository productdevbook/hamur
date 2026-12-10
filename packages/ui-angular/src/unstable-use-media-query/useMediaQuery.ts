import {
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  isSignal,
  signal,
  untracked,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { createMediaQuerySource } from '@hamur/ui-dom'
import type { MediaQueryOptions } from '@hamur/ui-dom'

export type UseMediaQueryOptions = MediaQueryOptions

export interface UseMediaQueryState {}

/**
 * Whether a media query matches, as a signal that follows the browser. A leading `@media` is
 * stripped. Call from an injection context (a constructor or a field initializer): the
 * subscription ends with the directive, through `DestroyRef`.
 *
 * `query` can be a signal, and the subscription follows it. The `options` are read once. On the
 * server (`PLATFORM_ID` is `'server'`) the value is the server snapshot (`ssrMatchMedia`, else
 * `defaultMatches`) and nothing is subscribed; in the browser it is the browser's answer from the
 * first read, as there is no hydration pass to wait for (`noSsr` only matters on the server).
 *
 * @public
 */
export function useMediaQuery(
  query: string | Signal<string>,
  options: UseMediaQueryOptions = {},
): Signal<boolean> {
  const server = inject(PLATFORM_ID) === 'server'
  const source = computed(() => createMediaQuerySource(isSignal(query) ? query() : query, options))
  // Bumped when the browser reports a change (or the query changed): the snapshot is read again.
  const version = signal(0)

  const matches = computed(() => {
    version()
    const { getSnapshot, getServerSnapshot } = source()
    return server ? getServerSnapshot() : getSnapshot()
  })

  if (!server) {
    const notify = () => version.update((count) => count + 1)
    let current = untracked(source)
    let unsubscribe = current.subscribe(notify)
    if (isSignal(query)) {
      // A new query is a new source: leave the old list and join the new one.
      effect(() => {
        const next = source()
        untracked(() => {
          if (next !== current) {
            unsubscribe()
            current = next
            unsubscribe = next.subscribe(notify)
          }
        })
      })
    }
    inject(DestroyRef).onDestroy(() => unsubscribe())
  }

  return matches
}

export namespace useMediaQuery {
  export type State = UseMediaQueryState
  export type Options = UseMediaQueryOptions
}

export { useMediaQuery as unstable_useMediaQuery }
