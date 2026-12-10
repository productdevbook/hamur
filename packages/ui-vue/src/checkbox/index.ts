import { checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import type { CheckboxState, FieldRootState } from '@hamur/ui-core'
import { checkboxPrimitive, checkboxTags, isCheckboxDisabled } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import { useFieldItemContext } from '../internals'
import type { TransitionStatus } from '../internals'
import { createParts, injectInstance } from '../primitive'
import { formControl } from '../primitive-form'

export interface CheckboxRootState extends FieldRootState, CheckboxState {}

export interface CheckboxIndicatorState extends CheckboxRootState {
  transitionStatus: TransitionStatus
}

/** The group and the Field.Item the checkbox sits in reach the instance before its Field does. */
const checkboxControl: typeof formControl = {
  props: { inputRef: formControl.props.inputRef },
  setup(instance, props, attrs, expose) {
    const group = injectInstance(checkboxGroupPrimitive)
    const item = useFieldItemContext()
    // An empty `id` falls back to the scope's control id.
    const view = new Proxy(props, {
      get: (target, key, receiver) =>
        key === 'id'
          ? target.id || undefined
          : key === 'disabled'
            ? isCheckboxDisabled(instance)
            : Reflect.get(target, key, receiver),
    })
    const control = formControl.setup(instance, view, attrs, expose)
    return {
      ...control,
      attrs(rest) {
        ;(instance.api as CheckboxApi).setParent(group ?? undefined, item.disabled())
        return control.attrs(rest)
      },
    }
  },
}

const parts = createParts(checkboxPrimitive, checkboxTags, checkboxControl)

/**
 * Represents the checkbox itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 */
export const Checkbox = { Root: parts.Root, Indicator: parts.Indicator }
