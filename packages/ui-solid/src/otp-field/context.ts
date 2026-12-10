import type { ChangeEventDetails, FieldRootState, OTPValidationType } from '@hamur/ui-core'

export type { OTPValidationType }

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
