import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { NO_RADIO_PARENT } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { useFieldItem } from '../field/context'
import { useFieldContext } from '../internals/internals.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'
import { useInstance } from '../internals/primitive.svelte'

/**
 * The enclosing RadioGroup's instance is linked (`setGroup`), whose value and roving focus the
 * radio reads; the Field and Field.Item reach the instance through `setParent` before the Field
 * link reads them.
 */
export function useRadioParent(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
  inputRef: () => any,
) {
  const group = useInstance('radio-group') ?? undefined
  const field = useFieldContext()
  const item = useFieldItem()
  const { setGroup, setParent } = instance.api as RadioApi
  const write = () => {
    const itemDisabled = item.disabled
    const setFieldTouched = field.setTouched
    untrack(() => {
      setGroup(group)
      setParent({ ...NO_RADIO_PARENT, itemDisabled, setFieldTouched })
    })
  }
  write()
  $effect.pre(write)
  return useFormControl(instance, uid, options, restProps, inputRef)
}
