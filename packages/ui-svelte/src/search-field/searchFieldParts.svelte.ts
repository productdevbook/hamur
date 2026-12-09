import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  provideLabelable,
  useFieldContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'
import { nameComponent, useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

nameComponent('search-field', 'SearchField')

/**
 * The Root's `fieldDisabled` option, and the labelable scope that names its Input: inside a Field
 * the Field's own, since one of our own would cut `Field.Label` off from it.
 */
export function useSearchFieldRoot(uid: string) {
  useIdScope(uid)
  const field = useFieldContext()
  if (!useLabelableContext().provided) provideLabelable()
  return () => ({ fieldDisabled: Boolean(field.disabled) })
}

/** The Input's `root` option: its Root's instance. */
export function useSearchFieldInputRoot(_uid?: string) {
  const root = useInstance('search-field')
  if (!root) {
    throw new Error(
      'Base UI: SearchFieldRootContext is missing. SearchField parts must be placed within <SearchField.Root>.',
    )
  }
  return () => ({ root })
}

/** The value, disabled and read-only come from the Root and the Field. */
export function useSearchFieldInput(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Props,
) {
  const control = useFormControl(instance, uid, options, () => {
    const {
      value: _value,
      defaultValue: _defaultValue,
      onValueChange: _onValueChange,
      disabled: _disabled,
      readOnly: _readOnly,
      readonly: _readonly,
      ...rest
    } = restProps()
    return rest
  })
  const key = createAttachmentKey()
  return () => ({
    ...control.rest(),
    [key]: (node: HTMLElement) => {
      control.ref(node)
      return () => control.ref(null)
    },
  })
}

/** The type is always `button`. */
export function useSearchFieldClear(slotProps: () => Props, restProps: () => Props): Hooked {
  return {
    slot: () => ({ ...slotProps(), 'aria-labelledby': restProps()['aria-labelledby'] }),
    rest: () => {
      const { type: _type, form: _form, ...rest } = restProps()
      return rest
    },
  }
}
