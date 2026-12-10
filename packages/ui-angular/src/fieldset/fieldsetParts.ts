import { computed, inject } from '@angular/core'
import { fieldsetPrimitive, isFieldsetDisabled } from '@hamur/ui-core/fieldset'
import { derived, injectRoot, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'

/** Whether the Fieldset above (or the one around a part) disables its controls. */
export function injectFieldsetDisabled(skipSelf = false) {
  const root = inject(tokenOf(fieldsetPrimitive), { optional: true, skipSelf }) as Root | null
  return () => Boolean(root && isFieldsetDisabled(root.options!() as never))
}

export function injectFieldsetRoot(_owner: object): PartHooks {
  const parentDisabled = injectFieldsetDisabled(true)
  return {
    root: injectRoot(fieldsetPrimitive),
    options: () => ({ parentDisabled: parentDisabled() }),
  }
}

export function injectLegendId() {
  const seen = derived(
    injectRoot(fieldsetPrimitive),
    (instance, tracker) => (instance.view(tracker).state as { legendId?: string }).legendId,
  )
  return computed(() => seen().value)
}
