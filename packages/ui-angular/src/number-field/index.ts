import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from './parts'

export {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
}
export type {
  NumberFieldDecrementState,
  NumberFieldGroupState,
  NumberFieldIncrementState,
  NumberFieldInputState,
  NumberFieldRootState,
  NumberFieldScrubAreaCursorState,
  NumberFieldScrubAreaState,
} from './parts'

export type NumberFieldDirection = -1 | 1

export type NumberFieldChangeEventDetails = ChangeEventDetails & {
  direction?: NumberFieldDirection | undefined
}

export interface NumberFieldValueChangeEvent {
  value: number | null
  details: NumberFieldChangeEventDetails
}

export interface NumberFieldCommitEventDetails {
  reason: string
  event: Event
}

export interface NumberFieldValueCommittedEvent {
  value: number | null
  details: NumberFieldCommitEventDetails
}
