import { fieldValidityMapping, isEligibleInput } from './field'
import type { RegisteredInputs } from './field'

export interface RadioGroupState {
  readOnly: boolean
  required: boolean
}

/** The state `valueChangeAction` adds (decision 210). */
export interface RadioGroupActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export const radioGroupStateAttributes = fieldValidityMapping

/** The state object of the group, filling the `undefined` flags with `false`. */
export function getRadioGroupState<FieldState extends { disabled: boolean }>(
  fieldState: FieldState,
  options: {
    disabled: boolean | undefined
    readOnly: boolean | undefined
    required: boolean | undefined
  },
) {
  return {
    ...fieldState,
    disabled: options.disabled ?? false,
    required: options.required ?? false,
    readOnly: options.readOnly ?? false,
  }
}

/** Whether the group counts as filled for the Field (a value is chosen). */
export function isRadioGroupFilled(checkedValue: unknown) {
  return checkedValue != null
}

/** Whether the group's value differs from the Field's initial value. */
export function isRadioGroupDirty(checkedValue: unknown, initialValue: unknown) {
  return checkedValue !== initialValue
}

/**
 * The value a form submits for the group: the chosen value, only while a checked radio belongs to
 * the form being submitted.
 */
export function getRadioGroupFormValue<Value>(
  checkedValue: Value | undefined,
  formElement: HTMLFormElement | null,
  registeredInputs: RegisteredInputs,
) {
  if (!formElement) {
    return checkedValue ?? null
  }

  for (const input of registeredInputs.keys()) {
    if (input.checked && isEligibleInput(input, formElement)) {
      return checkedValue ?? null
    }
  }

  return null
}
