import type { ChangeEventDetails, FieldRootState, OTPValidationType } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { OTPValidationType }
export type { SeparatorProps as OTPFieldSeparatorProps } from '../separator/types'

export type OTPFieldRootChangeEventReason =
  | 'input-change'
  | 'input-clear'
  | 'input-paste'
  | 'keyboard'
export type OTPFieldRootChangeEventDetails = ChangeEventDetails<OTPFieldRootChangeEventReason>

export type OTPFieldRootInvalidEventReason = 'input-change' | 'input-paste'
export interface OTPFieldRootInvalidEventDetails {
  reason: OTPFieldRootInvalidEventReason
  event: Event
}

export type OTPFieldRootCompleteEventReason = 'input-change' | 'input-paste'
export interface OTPFieldRootCompleteEventDetails {
  reason: OTPFieldRootCompleteEventReason
  event: Event
}

export interface OTPFieldRootState extends FieldRootState {
  /** Whether all slots are filled. */
  complete: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** The number of slots. */
  length: number
  /** Whether the user should be unable to change the field value. */
  readOnly: boolean
  /** Whether the user must enter a value before submitting a form. */
  required: boolean
  /** The current value. */
  value: string
}

export interface OTPFieldInputState extends Omit<OTPFieldRootState, 'filled' | 'value'> {
  /** Whether the slot contains a character. */
  filled: boolean
  /** The index of the slot. */
  index: number
  /** The slot's character. */
  value: string
}

export interface OTPFieldRootProps extends PartProps<OTPFieldRootState> {
  /** The id of the first input element. */
  id?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Hint for form autofill.
   * @default 'one-time-code'
   */
  autoComplete?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** The number of slots. Must match the number of rendered `OTPField.Input` parts. */
  length: number
  /**
   * Whether to submit the owning form once the value is complete.
   * @default false
   */
  autoSubmit?: boolean | undefined
  /**
   * Whether to visually mask the entered characters, like a password.
   * @default false
   */
  mask?: boolean | undefined
  /** The virtual keyboard to show. Defaults to the one of the validation type. */
  inputMode?:
    | 'numeric'
    | 'text'
    | 'decimal'
    | 'tel'
    | 'search'
    | 'email'
    | 'url'
    | 'none'
    | undefined
  /**
   * The type of characters accepted.
   * @default 'numeric'
   */
  validationType?: OTPValidationType | undefined
  /** Transforms the typed or pasted text before it is validated. */
  normalizeValue?: ((value: string) => string) | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the field value.
   * @default false
   */
  readOnly?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** The value of the OTP field. */
  value?: string | undefined
  /**
   * The uncontrolled value of the OTP field when it's initially rendered.
   * @default ''
   */
  defaultValue?: string | undefined
  /** Callback fired when the value changes. Call `details.cancel()` to keep the old value. */
  onValueChange?:
    | ((value: string, eventDetails: OTPFieldRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when typed or pasted text has characters the validation type rejects. */
  onValueInvalid?:
    | ((value: string, eventDetails: OTPFieldRootInvalidEventDetails) => void)
    | undefined
  /** Callback fired when the value becomes complete. */
  onValueComplete?:
    | ((value: string, eventDetails: OTPFieldRootCompleteEventDetails) => void)
    | undefined
}

export interface OTPFieldInputProps extends PartProps<OTPFieldInputState> {}
