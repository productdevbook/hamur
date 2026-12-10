import { untrack } from 'solid-js'
import type { Props } from '@hamur/ui-core'
import type { FieldContextValue } from '@hamur/ui-dom/field'
import { createLive } from '../internals/state'
import { useFieldContext } from '../internals/field'
import type { FieldContext } from '../internals/field'

/**
 * The Field context of a `Field.Root`: a stable object over its primitive's context, whose
 * `validation` is stable too (the validator's parts; only `getValidationProps` follows the
 * context, in a prop getter of the control, which tracks the Field's state).
 */
export function createFieldContext(value: () => FieldContextValue, validate: () => void) {
  const validation = {
    ...untrack(value).validation,
    getValidationProps: (disabled: boolean, props?: Props) =>
      value().validation.getValidationProps(disabled, props),
  }
  return Object.assign(createLive(value, { validation }), {
    validate,
    provided: true,
  }) as FieldContext
}

/**
 * Whether a `Field.Root` is above. Unstable: lets a styled part that Base UI's field requires
 * render without one (the `ui` registry's `FieldDescription`).
 */
export function unstable_useHasFieldRoot(): boolean {
  return useFieldContext().provided
}
