import { inject } from '@angular/core'
import type { Provider } from '@angular/core'
import { FIELD_CONTEXT, NoField, injectFieldContext } from '../internals/fieldContext'
import { LABELABLE, Labelable } from '../internals/labelable'
import { FieldControl } from './FieldControl'
import { FieldValidity } from './FieldValidity'
import { FieldDescription, FieldError, FieldItem, FieldLabel, FieldRoot } from './parts'

export {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldItem,
  FieldLabel,
  FieldRoot,
  FieldValidity,
}
export type {
  FieldDescriptionState,
  FieldErrorState,
  FieldItemState,
  FieldLabelState,
  FieldRootState,
} from './parts'
export type { FieldControlValueChangeEvent } from './FieldControl'
export type { FieldValidityContext, FieldValidityState } from './FieldValidity'

/** `imports: [Field]` brings in every part. */
export const Field = [
  FieldRoot,
  FieldItem,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldValidity,
  FieldControl,
] as const

/**
 * Whether a `Field.Root` is above (call it in an injection context). Unstable: lets a styled part
 * that Base UI's field requires render without one (the `ui` registry's `FieldDescription`).
 */
export function unstable_useHasFieldRoot(): boolean {
  return injectFieldContext().provided
}

/**
 * Unstable. A host directive is applied whether or not a `Field.Root` is above, so a directive
 * hosting a Field part lists these providers to let that part stand outside a Field: there it
 * reads an idle field and describes nothing (a labelable scope of its own), where it would throw.
 */
export const unstable_provideOptionalFieldRoot: Provider[] = [
  {
    provide: FIELD_CONTEXT,
    useFactory: () => inject(FIELD_CONTEXT, { skipSelf: true, optional: true }) ?? new NoField(),
  },
  {
    provide: LABELABLE,
    useFactory: () =>
      inject(FIELD_CONTEXT, { skipSelf: true, optional: true })
        ? inject(LABELABLE, { skipSelf: true })
        : new Labelable(null, false),
  },
]
