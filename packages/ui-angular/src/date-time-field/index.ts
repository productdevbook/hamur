import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import { DateTimeFieldRoot } from './parts'

// The root and the shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { DateTimeFieldRoot } from './parts'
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
  DateFieldRootChangeEventDetails as DateTimeFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason as DateTimeFieldRootChangeEventReason,
  DateFieldSegmentState,
  DateFieldValueChangeEvent,
} from '../date-field'
export type { DateTimeFieldRootState } from './parts'

/** Every part of the date and time field, for `imports: [DateTimeField]`. The parts are DateField's. */
export const DateTimeField = [
  DateTimeFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
