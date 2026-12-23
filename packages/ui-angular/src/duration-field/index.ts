import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import type { DateFieldRootChangeEventReason } from '../date-field'
import { DurationFieldRoot } from './parts'

// The root and the shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { DurationFieldRoot } from './parts'
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
export type {
  DateFieldClearState,
  DateFieldIncompleteChangeEvent,
  DateFieldInputContentContext,
  DateFieldInputState,
  DateFieldParts,
  DateFieldSegmentState,
  DateFieldValueChangeEvent,
} from '../date-field'
export type { DurationFieldRootState } from './parts'

export type DurationFieldRootChangeEventReason = DateFieldRootChangeEventReason | 'none'
export type DurationFieldRootChangeEventDetails =
  ChangeEventDetails<DurationFieldRootChangeEventReason>

/** Every part of the duration field, for `imports: [DurationField]`. The parts are DateField's. */
export const DurationField = [
  DurationFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
