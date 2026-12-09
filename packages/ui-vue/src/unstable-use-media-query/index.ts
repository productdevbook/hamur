import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
} from 'vue'
import type { ComputedRef, EffectScope, MaybeRefOrGetter } from 'vue'
import { createMediaQuerySource } from '@hamur/ui-dom'
import type { MediaQueryOptions, MediaQuerySource } from '@hamur/ui-dom'

/**
 * Whether a media query matches, as a read-only ref.
 *
 * Before the component mounts (on the server, and in the first client render) the ref holds the
 * server snapshot: `defaultMatches`, or what `ssrMatchMedia` answers, or, with `noSsr`, the
 * browser's answer. It subscribes to the query when the component mounts, holds the browser's
 * answer from then on, and unsubscribes when the component unmounts. Called outside a component
 * (in an effect scope), it subscribes at once and unsubscribes when the scope stops. A change of
 * the query or of an option subscribes again.
 *
 * `query` and `options` can be values, refs or getters. Without `matchMedia` (in `jsdom`, or with
 * `matchMedia: null`) the ref is `defaultMatches` and never changes.
 */
export function useMediaQuery(
  query: MaybeRefOrGetter<string>,
  options: MaybeRefOrGetter<useMediaQuery.Options> = {},
): ComputedRef<boolean> {
  const createSource = (): MediaQuerySource =>
    createMediaQuerySource(toValue(query), toValue(options))

  const matches = shallowRef(createSource().getServerSnapshot())
  let unsubscribe: (() => void) | undefined
  let stopWatching: (() => void) | undefined

  function connect() {
    unsubscribe?.()
    const source = createSource()
    matches.value = source.getSnapshot()
    unsubscribe = source.subscribe(() => {
      matches.value = source.getSnapshot()
    })
  }

  function start() {
    // A getter per field: a change of any of them subscribes again, an unrelated render does not.
    stopWatching = watch(
      [
        () => toValue(query),
        () => toValue(options).defaultMatches,
        () => toValue(options).matchMedia,
        () => toValue(options).ssrMatchMedia,
        () => toValue(options).noSsr,
      ],
      connect,
      { immediate: true },
    )
  }

  // In `setup` the active scope is the instance's own (`scope` is not in Vue's public types). A
  // render function sees the instance too, but its scope is not active there.
  const instance = getCurrentInstance()
  if (instance && getCurrentScope() === (instance as { scope?: EffectScope }).scope) {
    onMounted(start)
  } else {
    start()
  }
  onScopeDispose(() => {
    stopWatching?.()
    unsubscribe?.()
    unsubscribe = undefined
  })

  return computed(() => matches.value)
}

export interface UseMediaQueryOptions extends MediaQueryOptions {}

export interface UseMediaQueryState {}

export namespace useMediaQuery {
  export type State = UseMediaQueryState
  export type Options = UseMediaQueryOptions
}
