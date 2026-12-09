import { computed, inject, untracked } from '@angular/core'
import { isToggleGroupDisabled } from '@hamur/ui-core/toggle-group'
import type { ChangeEventDetails } from '@hamur/ui-core'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import { injectDirection } from '../internals/direction'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectToolbarGroupContext, injectToolbarRootContext } from '../internals/toolbarContext'

type GroupApi = ToggleGroupApi & { setRtl(rtl: boolean): void }

/** The group's Toolbar, Toolbar.Group and direction reach the instance before it evaluates. */
export function injectToggleGroup(owner: Record<string, any>): PartHooks {
  const root = injectRoot(toggleGroupPrimitive)
  const toolbar = injectToolbarRootContext(true)
  const toolbarGroup = injectToolbarGroupContext()
  const direction = injectDirection()
  const options = injectOptimistic(root, owner, 'value')
  const toolbarRoot = inject(tokenOf(toolbarPrimitive), { optional: true }) as Root | null
  return {
    root,
    options,
    late: true,
    props() {
      const disabled = Boolean(toolbar?.disabled() || toolbarGroup?.disabled())
      const rtl = direction() === 'rtl'
      untracked(() => {
        const api = instanceOf(root).api as GroupApi
        api.setToolbar(
          toolbar !== null,
          disabled,
          toolbarRoot ? (instanceOf(toolbarRoot).api as ToolbarApi).roving : undefined,
        )
        api.setRtl(rtl)
      })
      return {}
    },
  }
}

/** What a toggle group shares with its toggles, as the hand-written group's `context` gave it. */
export interface ToggleGroupContextValue {
  /** The values of the pressed toggles. */
  value(): readonly string[]
  disabled(): boolean
  /** Whether the group has a value (controlled or default). */
  isValueInitialized(): boolean
  setGroupValue(value: string, pressed: boolean, details: ChangeEventDetails): void
}

export function injectToggleGroupContext(): ToggleGroupContextValue {
  const root = injectRoot(toggleGroupPrimitive)
  const seen = derived(root, (instance, tracker) => {
    const view = instance.view(tracker)
    return {
      value: (view.state as { value: readonly string[] }).value,
      disabled: isToggleGroupDisabled(view.state as never, view.options as never),
    }
  })
  const view = computed(() => seen().value)
  return {
    value: () => view().value,
    disabled: () => view().disabled,
    isValueInitialized: () => {
      const { value, defaultValue } = root.options?.() ?? {}
      return value !== undefined || defaultValue !== undefined
    },
    setGroupValue: (value, pressed, details) =>
      (instanceOf(root).api as ToggleGroupApi).setGroupValue(value, pressed, details as never),
  }
}
