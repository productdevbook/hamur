import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { createParts } from '../primitive'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRootDataAttributes,
  DateFieldSegment,
} from '../date-field'
import { segmentFieldRoot } from '../segment-field'

const parts = createParts(timeFieldPrimitive, { root: 'div' }, segmentFieldRoot)

/**
 * Groups all parts of a field that edits a time of day in segments (hour, minute, optional
 * seconds, day period). Values are strings such as `'14:30'`, `'14:30:15'` or `'14:30:15.250'`;
 * every HTML form is accepted and one canonical form is reported. Renders a `<div>` element.
 */
export const TimeFieldRoot = parts.Root

export const TimeFieldRootDataAttributes = DateFieldRootDataAttributes

export type {
  DateFieldClearState as TimeFieldClearState,
  DateFieldInputState as TimeFieldInputState,
  DateFieldParts as TimeFieldParts,
  DateFieldRootChangeEventDetails as TimeFieldRootChangeEventDetails,
  DateFieldRootState as TimeFieldRootState,
  DateFieldSegmentState as TimeFieldSegmentState,
} from '../date-field'

export const TimeField = {
  Root: TimeFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
