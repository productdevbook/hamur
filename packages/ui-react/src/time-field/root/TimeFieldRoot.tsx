'use client'
import type * as React from 'react'
import type { TimeGranularity, TimeString } from '@hamur/ui-core'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { createSegmentFieldRoot } from '../../internals/segment-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from '../../date-field/root/DateFieldRootImpl'

/**
 * Groups all parts of a field that edits a time of day in segments (hour, minute, optional seconds, day period). Values are strings such as `'14:30'`, `'14:30:15'` or `'14:30:15.250'`; every HTML form is accepted and one canonical form is reported.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI TimeField](https://base-ui.com/react/components/time-field)
 */
export const TimeFieldRoot = createSegmentFieldRoot(timeFieldPrimitive) as (
  componentProps: TimeFieldRoot.Props,
) => React.JSX.Element

export interface TimeFieldRootProps extends DateFieldRootBaseProps {
  /**
   * The value, `null` for none. Use when controlled.
   */
  value?: TimeString | null | undefined
  /**
   * The value when initially rendered. Use when uncontrolled.
   */
  defaultValue?: TimeString | null | undefined
  /**
   * Event handler called when the value changes: a complete value, or `null` when a complete
   * field loses a segment or is cleared. Never called with a partial value; use
   * `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: TimeString | null, eventDetails: DateFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid value. A value before it is invalid; typing is not blocked.
   */
  min?: TimeString | undefined
  /**
   * The latest valid value. A value after it is invalid; typing is not blocked.
   * A `min` after `max` is a range that wraps across midnight.
   */
  max?: TimeString | undefined
  /**
   * The hour cycle, 12 (with a day period segment) or 24. The locale's by default.
   */
  hourCycle?: 12 | 24 | undefined
  /**
   * The finest segment shown. The default follows `step`: `'minute'`.
   */
  granularity?: TimeGranularity | undefined
  /**
   * The native `step` in seconds. The default 60 hides the seconds; a smaller step or a finer
   * `granularity` shows them. Arrow keys move the minute or second by it when it divides evenly.
   */
  step?: number | undefined
}

export namespace TimeFieldRoot {
  export type State = DateFieldRootState
  export type Props = TimeFieldRootProps
  export type ChangeEventReason = DateFieldRootChangeEventReason
  export type ChangeEventDetails = DateFieldRootChangeEventDetails
}

export type {
  DateFieldRootState as TimeFieldRootState,
  DateFieldRootChangeEventDetails as TimeFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason as TimeFieldRootChangeEventReason,
}
