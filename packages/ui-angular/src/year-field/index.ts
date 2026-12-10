import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import { YearFieldRoot } from './parts'

// The root and the shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { YearFieldRoot } from './parts'
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
export type { YearFieldRootState } from './parts'
export type {
  DateFieldClearState as YearFieldClearState,
  DateFieldIncompleteChangeEvent as YearFieldIncompleteChangeEvent,
  DateFieldInputContentContext as YearFieldInputContentContext,
  DateFieldInputState as YearFieldInputState,
  DateFieldSegmentState as YearFieldSegmentState,
  DateFieldValueChangeEvent as YearFieldValueChangeEvent,
} from '../date-field'

/** Every part of the year field, for `imports: [YearField]`. The parts are DateField's. */
export const YearField = [
  YearFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
