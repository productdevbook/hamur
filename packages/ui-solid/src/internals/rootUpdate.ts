import { untrack } from 'solid-js'

/**
 * What a popup root tells its runtime about a change of its options: `rendering()` is true while
 * the root applies it, and the renderer's `commit()`, which a runtime that holds the effects of
 * such a change sets (Combobox and Autocomplete), runs in a microtask after it, once Solid has
 * written the DOM: the order React's layout effects give it. The first application, which makes
 * the instance, holds nothing.
 */
export function createRootUpdate(renderer: () => Record<string, any>) {
  let updating = false
  let updated = false
  return {
    rendering: () => updating,
    around(update: () => void) {
      updating = updated
      try {
        update()
      } finally {
        updating = false
      }
      if (updated) queueMicrotask(() => untrack(() => renderer().commit?.()))
      updated = true
    },
  }
}
