import { defineComponent, inject } from 'vue'
import type { FieldValidityData } from '@hamur/ui-core'
import { fieldPrimitive, fieldTags } from '@hamur/ui-dom/field'
import type { FieldApi, FieldValidityValue } from '@hamur/ui-dom/field'
import { fieldLives, fieldRoot } from '../field-parts'
import { useFieldContext } from '../internals'
import type { TransitionStatus } from '../internals'
import { Input } from '../input'
import { createParts, instanceKey, useOption } from '../primitive'

export interface FieldValidityState extends Omit<FieldValidityData, 'state'> {
  validity: FieldValidityData['state']
  transitionStatus: TransitionStatus
}

const parts = createParts(fieldPrimitive, fieldTags, fieldRoot, fieldLives)

/** Groups all parts of the field. Renders a `<div>` element. */
export const FieldRoot = parts.Root

/** Groups individual items in a checkbox group or radio group. Renders a `<div>` element. */
export const FieldItem = parts.Item

/** An accessible label that is automatically associated with the field control. Renders a `<label>` element. */
export const FieldLabel = parts.Label

/** A paragraph with additional information about the field. Renders a `<p>` element. */
export const FieldDescription = parts.Description

/** An error message displayed if the field control fails validation. Renders a `<div>` element. */
export const FieldError = parts.Error

/** Displays a custom message based on the field's validity: the default slot is called with it. */
export const FieldValidity = /* @__PURE__ */ defineComponent({
  name: 'FieldValidity',
  setup(_props, { slots }) {
    const instance = inject(instanceKey(fieldPrimitive), null)
    if (!instance) {
      throw new Error(
        'Base UI: FieldRootContext is missing. Field parts must be placed within <Field.Root>.',
      )
    }
    const validity = useOption(instance, (instance.api as FieldApi).validity)
    return () => slots.default?.(validity.value as FieldValidityValue)
  },
})

/** The form control to label and validate. Renders an `<input>` element: the Input component. */
export const FieldControl = Input

export const Field = {
  Root: FieldRoot,
  Item: FieldItem,
  Label: FieldLabel,
  Description: FieldDescription,
  Error: FieldError,
  Validity: FieldValidity,
  Control: FieldControl,
}

/**
 * Whether a `Field.Root` is above (call it in `setup`). Unstable: lets a styled part that Base
 * UI's field requires render without one (the `ui` registry's `FieldDescription`).
 */
export function unstable_useHasFieldRoot(): boolean {
  return useFieldContext().provided
}
