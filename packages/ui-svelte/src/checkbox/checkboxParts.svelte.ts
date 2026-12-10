import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { isCheckboxDisabled } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import { useFieldItem } from '../field/context'
import { useFormControl, useView } from '../internals/primitive-form.svelte'
import { useInstance } from '../internals/primitive.svelte'

/** The group and Field.Item the checkbox sits in reach its instance before its Field does. */
export function useCheckboxRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
  inputRef: () => any,
) {
  const group = useInstance('checkbox-group') ?? undefined
  const item = useFieldItem()
  const write = () => {
    const disabled = item.disabled
    untrack(() => (instance.api as CheckboxApi).setParent(group, disabled))
  }
  write()
  $effect.pre(write)
  const disabled = useView(instance, (view) => isCheckboxDisabled(view as never))
  // `|| undefined`: an empty `id` falls back to the scope's control id.
  const own = () => ({ ...options(), id: options().id || undefined, disabled: disabled.value })
  return useFormControl(instance, uid, own, restProps, inputRef)
}
