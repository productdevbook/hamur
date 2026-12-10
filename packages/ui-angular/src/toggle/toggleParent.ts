import { computed, effect, inject, untracked } from '@angular/core'
import { NO_TOGGLE_PARENT, togglePrimitive } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { isToggleGroupValueInitialized } from '@hamur/ui-core/toggle-group'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { error } from '@hamur/ui-utils/error'
import { COMPOSITE_ROOT } from '../internals/composite'
import { isDevelopment } from '../internals/dev'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'

/**
 * Angular's `toggleParent` capability (rule 6): the enclosing ToggleGroup's instance is linked
 * (`setGroup`), whose roving focus the toggle joins; in a Toolbar the toggle is an item of the
 * Toolbar's engine (`setToolbar`).
 */
export function injectToggleParent(owner: { value(): string | undefined }): PartHooks {
  const root = injectRoot(togglePrimitive)
  const group = inject(tokenOf(toggleGroupPrimitive), { optional: true }) as Root | null
  const composite = inject(COMPOSITE_ROOT, { optional: true }) !== null
  if (group && isDevelopment()) {
    const initialized = computed(() => {
      const { value, defaultValue } = (group.options?.() ?? {}) as {
        value?: readonly unknown[]
        defaultValue?: readonly unknown[]
      }
      return isToggleGroupValueInitialized(value, defaultValue)
    })
    effect(() => {
      if (initialized() && owner.value() === undefined) {
        error(
          'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
          'This will cause issues between the Toggle Group and Toggle values.',
          'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
        )
      }
    })
  }
  return {
    root,
    props() {
      untracked(() => {
        const api = instanceOf(root).api as ToggleParentApi
        api.setGroup(group ? instanceOf(group) : undefined)
        api.setParent({ ...NO_TOGGLE_PARENT, composite, id: root.id })
      })
      return {}
    },
  }
}
