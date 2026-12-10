import { isToggleGroupDisabled, isToggleGroupValueInitialized } from '@hamur/ui-core'
import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { injectInstance, useOption } from '../primitive'

type NoneDetails = ChangeEventDetails<typeof REASONS.none>

/** What a custom part reads from the `ToggleGroup` it sits in. */
export interface ToggleGroupContextValue {
  readonly value: readonly string[]
  setGroupValue(value: string, nextPressed: boolean, details: NoneDetails): void
  readonly disabled: boolean
  /**
   * Whether the value has been initialized via `value` or `defaultValue`, which decides if a
   * `Toggle` without a `value` warns about data inconsistency.
   */
  readonly isValueInitialized: boolean
}

const select = (
  state: { value: readonly string[]; toolbarDisabled: boolean },
  options: {
    disabled: boolean
    value?: readonly string[] | undefined
    defaultValue?: readonly string[] | undefined
  },
) => ({
  value: state.value,
  disabled: isToggleGroupDisabled(state, options),
  isValueInitialized: isToggleGroupValueInitialized(options.value, options.defaultValue),
})

/** The nearest `ToggleGroup`'s context, or `undefined` outside one. */
export function useToggleGroupContext(): ToggleGroupContextValue | undefined {
  const instance = injectInstance(toggleGroupPrimitive)
  if (!instance) return undefined
  const view = useOption(instance, select)
  return {
    get value() {
      return view.value.value
    },
    get disabled() {
      return view.value.disabled
    },
    get isValueInitialized() {
      return view.value.isValueInitialized
    },
    setGroupValue: (instance.api as unknown as ToggleGroupApi).setGroupValue as never,
  }
}
