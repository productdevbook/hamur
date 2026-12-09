import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import { MonthFieldRoot } from './parts'

// The root and the shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { MonthFieldRoot } from './parts'
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
export type { MonthFieldRootState } from './parts'
export type {
  DateFieldClearState as MonthFieldClearState,
  DateFieldIncompleteChangeEvent as MonthFieldIncompleteChangeEvent,
  DateFieldInputContentContext as MonthFieldInputContentContext,
  DateFieldInputState as MonthFieldInputState,
  DateFieldSegmentState as MonthFieldSegmentState,
  DateFieldValueChangeEvent as MonthFieldValueChangeEvent,
} from '../date-field'

/** Every part of the month field, for `imports: [MonthField]`. The parts are DateField's. */
export const MonthField = [
  MonthFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
