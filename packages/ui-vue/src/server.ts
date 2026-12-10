import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { ComputedRef, Ref, WatchHandle } from 'vue'

import { isHydrating, isServerRendering } from './primitive'

export { isHydrating, isServerRendering }

/**
 * Upstream's `useIsHydrating`: `true` while the server renders the part and while hydration takes
 * its markup over, `false` once it has mounted (and from the start in a client render). Call it
 * during setup.
 */
export function useIsHydrating(): Readonly<Ref<boolean>> {
  const hydrating = shallowRef(isServerRendering() || isHydrating())
  if (hydrating.value) {
    onMounted(() => {
      hydrating.value = false
    })
  }
  return hydrating
}

/**
 * Upstream's `useFormatLocale`: the server cannot know the visitor's locale, so a part formats
 * with `en-US` until hydration finishes (the server markup then matches the hydration render),
 * and with the runtime locale after. A given locale always wins. Call it during setup.
 */
export function useFormatLocale(
  getLocale: () => Intl.LocalesArgument | undefined,
): ComputedRef<Intl.LocalesArgument | undefined> {
  const hydrating = useIsHydrating()
  return computed(() => getLocale() ?? (hydrating.value ? 'en-US' : undefined))
}

/**
 * Starts a watcher that registers the part with its parent (an id, a label) now, or, on the
 * server and while hydrating, once the part has mounted, as upstream registers in an effect. The
 * server markup then has no registration, and hydration takes it over as it is; the parts update
 * once it lands. Call it during setup; the watcher stops when the part unmounts.
 */
export function deferWhileHydrating(start: () => WatchHandle | (() => void)) {
  if (!isServerRendering() && !isHydrating()) {
    start()
    return
  }
  let stop: (() => void) | undefined
  onMounted(() => {
    stop = start()
  })
  onBeforeUnmount(() => stop?.())
}
