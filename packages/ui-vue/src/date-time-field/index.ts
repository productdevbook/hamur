import { dateTimeFieldPrimitive } from '@hamur/ui-dom/date-time-field'
import { createParts } from '../primitive'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRootDataAttributes,
  DateFieldSegment,
} from '../date-field'
import { segmentFieldRoot } from '../segment-field'

const parts = createParts(dateTimeFieldPrimitive, { root: 'div' }, segmentFieldRoot)

/**
 * Groups all parts of a field that edits a date and a time in segments. Values are strings such
 * as `'2026-11-07T14:30'`; HTML's space instead of `T` is accepted. Renders a `<div>` element.
 */
export const DateTimeFieldRoot = parts.Root

export const DateTimeFieldRootDataAttributes = DateFieldRootDataAttributes

export type {
  DateFieldClearState as DateTimeFieldClearState,
  DateFieldInputState as DateTimeFieldInputState,
  DateFieldParts as DateTimeFieldParts,
  DateFieldRootChangeEventDetails as DateTimeFieldRootChangeEventDetails,
  DateFieldRootState as DateTimeFieldRootState,
  DateFieldSegmentState as DateTimeFieldSegmentState,
} from '../date-field'

export const DateTimeField = {
  Root: DateTimeFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
