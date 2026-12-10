import { NO_RADIO_PARENT } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import { useFieldContext, useFieldItemContext } from '../internals'
import { focusinAsFocus, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'
import { formControl } from '../primitive-form'

/**
 * The enclosing RadioGroup's instance is linked (`setGroup`), whose value and roving focus the
 * radio reads, and the Field and Field.Item reach the instance through `setParent` before
 * `formControl` reads them for the Field.
 */
export const radioParent: RootCapability<{ inputRef?: unknown }> = {
  props: { inputRef: formControl.props.inputRef },
  setup(instance, props, attrs, expose) {
    const group = injectInstance(radioGroupPrimitive)
    const field = useFieldContext()
    const fieldItem = useFieldItemContext()
    const control = formControl.setup(instance, props, attrs, expose)
    const api = instance.api as RadioApi
    return {
      ...control,
      attrs(rest) {
        api.setGroup(group ?? undefined)
        api.setParent({
          ...NO_RADIO_PARENT,
          itemDisabled: fieldItem.disabled(),
          setFieldTouched: field.setTouched,
        })
        return focusinAsFocus(attrs, control.attrs(rest))
      },
    }
  },
}
