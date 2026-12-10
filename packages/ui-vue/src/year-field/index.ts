import type { ChangeEventDetails } from '@hamur/ui-core'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { createParts } from '../primitive'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRootDataAttributes,
  DateFieldSegment,
} from '../date-field'
import { segmentFieldRoot } from '../segment-field'

export type YearFieldRootChangeEventReason = 'type' | 'step' | 'paste' | 'clear' | 'blur' | 'none'
export type YearFieldRootChangeEventDetails = ChangeEventDetails<YearFieldRootChangeEventReason>

const parts = createParts(yearFieldPrimitive, { root: 'div' }, segmentFieldRoot)

export const YearFieldRoot = parts.Root

export const YearFieldRootDataAttributes = DateFieldRootDataAttributes

export type {
  DateFieldClearState as YearFieldClearState,
  DateFieldInputState as YearFieldInputState,
  DateFieldParts as YearFieldParts,
  DateFieldRootState as YearFieldRootState,
  DateFieldSegmentState as YearFieldSegmentState,
} from '../date-field'

export const YearField = {
  Root: YearFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
