import type { ChangeEventDetails } from '@hamur/ui-core'
import { durationFieldPrimitive } from '@hamur/ui-dom/duration-field'
import { createParts } from '../primitive'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRootDataAttributes,
  DateFieldSegment,
} from '../date-field'
import { segmentFieldRoot } from '../segment-field'

export type DurationFieldRootChangeEventReason =
  | 'type'
  | 'step'
  | 'paste'
  | 'clear'
  | 'blur'
  | 'none'
export type DurationFieldRootChangeEventDetails =
  ChangeEventDetails<DurationFieldRootChangeEventReason>

const parts = createParts(durationFieldPrimitive, { root: 'div' }, segmentFieldRoot)

/**
 * Groups all parts of a field that edits a length of time in segments (days, hours, minutes,
 * seconds, milliseconds). The value is an ISO 8601 duration such as `'PT1H30M'`, balanced to
 * `largestUnit`. An empty segment counts as 0 once another one is filled. Renders a `<div>` element.
 */
export const DurationFieldRoot = parts.Root

export const DurationFieldRootDataAttributes = DateFieldRootDataAttributes

export type {
  DateFieldClearState as DurationFieldClearState,
  DateFieldInputState as DurationFieldInputState,
  DateFieldParts as DurationFieldParts,
  DateFieldRootState as DurationFieldRootState,
  DateFieldSegmentState as DurationFieldSegmentState,
} from '../date-field'

export const DurationField = {
  Root: DurationFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
