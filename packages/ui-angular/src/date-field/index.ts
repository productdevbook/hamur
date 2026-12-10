import { DateFieldInputContent } from './DateFieldInputContent'
import { DateFieldClear, DateFieldInput, DateFieldRoot, DateFieldSegment } from './parts'

export { DateFieldInputContent } from './DateFieldInputContent'
export { DateFieldClear, DateFieldInput, DateFieldRoot, DateFieldSegment } from './parts'
export type {
  DateFieldClearState,
  DateFieldInputState,
  DateFieldRootState,
  DateFieldSegmentState,
} from './parts'
export { DateFieldRootBase } from './DateFieldRoot'
export type { DateFieldKindInputs, DateFieldRootSource } from './DateFieldRoot'
export type {
  DateFieldIncompleteChangeEvent,
  DateFieldInputContentContext,
  DateFieldParts,
  DateFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason,
  DateFieldValueChangeEvent,
} from './types'

/** Every part of the date field, for `imports: [DateField]`. */
export const DateField = [
  DateFieldRoot,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
] as const
