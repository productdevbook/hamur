import { Injector, afterNextRender, inject, signal, untracked } from '@angular/core'
import { instanceOf } from './primitive'
import type { Root } from './primitive'

type Owner = Record<string, any>

/**
 * A controlled option reaches its instance with the next change detection pass, where React renders
 * the state a discrete event set before the next event. Until that pass the value a change handler
 * set counts as the option, written to the instance at once, so events that arrive back to back
 * start from the value the previous one set. If the consumer does not take the change, the prop
 * wins again after the pass. The options for a root's hook (`PartHooks.options`).
 */
export function injectOptimistic(root: Root, owner: Owner, key: string, payload = key) {
  const injector = inject(Injector)
  const pending = signal<{ value: unknown } | null>(null)
  const name = `${key.charAt(0).toUpperCase()}${key.slice(1)}`
  let scheduled = false
  return () => ({
    [key]: pending() ? pending()!.value : owner[key](),
    [`on${name}Change`]: (value: unknown, details: { isCanceled: boolean }) => {
      owner[`${key}Change`].emit({ [payload]: value, details })
      if (details.isCanceled || untracked(owner[key]) === undefined) return
      pending.set({ value })
      instanceOf(root).update(untracked(root.options!) as never)
      if (!scheduled) {
        scheduled = true
        afterNextRender(
          () => {
            scheduled = false
            pending.set(null)
            instanceOf(root).update(untracked(root.options!) as never)
          },
          { injector },
        )
      }
    },
  })
}
