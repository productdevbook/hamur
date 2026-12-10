import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import { TimeFieldRoot } from './parts'

// The root and the shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { TimeFieldRoot } from './parts'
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
  DateFieldRootChangeEventDetails as TimeFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason as TimeFieldRootChangeEventReason,
  DateFieldSegmentState,
  DateFieldValueChangeEvent,
} from '../date-field'
export type { TimeFieldRootState } from './parts'

/** Every part of the time field, for `imports: [TimeField]`. The parts are DateField's. */
export const TimeField = [
  TimeFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
