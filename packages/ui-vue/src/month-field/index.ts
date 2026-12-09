import type { ChangeEventDetails } from '@hamur/ui-core'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { createParts } from '../primitive'
import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRootDataAttributes,
  DateFieldSegment,
} from '../date-field'
import { segmentFieldRoot } from '../segment-field'

export type MonthFieldRootChangeEventReason = 'type' | 'step' | 'paste' | 'clear' | 'blur' | 'none'
export type MonthFieldRootChangeEventDetails = ChangeEventDetails<MonthFieldRootChangeEventReason>

const parts = createParts(monthFieldPrimitive, { root: 'div' }, segmentFieldRoot)

export const MonthFieldRoot = parts.Root

export const MonthFieldRootDataAttributes = DateFieldRootDataAttributes

export type {
  DateFieldClearState as MonthFieldClearState,
  DateFieldInputState as MonthFieldInputState,
  DateFieldParts as MonthFieldParts,
  DateFieldRootState as MonthFieldRootState,
  DateFieldSegmentState as MonthFieldSegmentState,
} from '../date-field'

export const MonthField = {
  Root: MonthFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
