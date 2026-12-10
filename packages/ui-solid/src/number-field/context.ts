import type { ChangeEventDetails, FieldRootState, NumberFieldDirection, Ref } from '@hamur/ui-core'
import { createPartContext } from '../internals/context'

export type NumberFieldRootChangeEventReason =
  | 'input-change'
  | 'input-clear'
  | 'input-blur'
  | 'input-paste'
  | 'keyboard'
  | 'increment-press'
  | 'decrement-press'
  | 'wheel'
  | 'scrub'
  | 'none'

export interface ChangeEventCustomProperties {
  direction?: NumberFieldDirection | undefined
}

export type NumberFieldRootChangeEventDetails =
  ChangeEventDetails<NumberFieldRootChangeEventReason> & ChangeEventCustomProperties

export type NumberFieldRootCommitEventReason =
  | 'input-blur'
  | 'input-clear'
  | 'keyboard'
  | 'increment-press'
  | 'decrement-press'
  | 'wheel'
  | 'scrub'
  | 'none'

export interface NumberFieldRootCommitEventDetails {
  reason: NumberFieldRootCommitEventReason
  event: Event
}

export interface NumberFieldRootState extends FieldRootState {
  /** The raw numeric value of the field. */
  value: number | null
  /** The formatted string value presented in the input element. */
  inputValue: string
  /** Whether the user must enter a value before submitting a form. */
  required: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the field value. */
  readOnly: boolean
  /** Whether the user is currently scrubbing the field. */
  scrubbing: boolean
  /** Whether a `valueCommittedAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueCommittedAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface NumberFieldScrubAreaContext {
  readonly isScrubbing: boolean
  readonly isTouchInput: boolean
  readonly isPointerLockDenied: boolean
  scrubAreaCursorRef: Ref<HTMLElement | null>
}

const scrubArea = createPartContext<NumberFieldScrubAreaContext>(
  'Base UI: NumberFieldScrubAreaContext is missing. NumberFieldScrubArea parts must be placed within <NumberField.ScrubArea>.',
)

export const NumberFieldScrubAreaContext = scrubArea.Context
export const useNumberFieldScrubAreaContext = scrubArea.use
