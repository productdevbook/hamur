'use client'
import type * as React from 'react'
import type { DateString, DateTimeString, TimeGranularity } from '@hamur/ui-core'
import { dateTimeFieldPrimitive } from '@hamur/ui-dom/date-time-field'
import { createSegmentFieldRoot } from '../../internals/segment-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from '../../date-field/root/DateFieldRootImpl'

/**
 * Groups all parts of a field that edits a date and a time in segments. Values are strings such as `'2026-11-07T14:30'`; HTML's space instead of `T` is accepted.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI DateTimeField](https://base-ui.com/react/components/date-time-field)
 */
export const DateTimeFieldRoot = createSegmentFieldRoot(dateTimeFieldPrimitive) as (
  componentProps: DateTimeFieldRoot.Props,
) => React.JSX.Element

export interface DateTimeFieldRootProps extends DateFieldRootBaseProps {
  /**
   * The value, `null` for none. Use when controlled.
   */
  value?: DateTimeString | null | undefined
  /**
   * The value when initially rendered. Use when uncontrolled.
   */
  defaultValue?: DateTimeString | null | undefined
  /**
   * Event handler called when the value changes: a complete value, or `null` when a complete
   * field loses a segment or is cleared. Never called with a partial value; use
   * `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: DateTimeString | null, eventDetails: DateFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid value. A value before it is invalid; typing is not blocked.
   */
  min?: DateTimeString | undefined
  /**
   * The latest valid value. A value after it is invalid; typing is not blocked.

   */
  max?: DateTimeString | undefined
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
  /**
   * Whether a date cannot be chosen. A value on a date for which it returns `true` is invalid.
   */
  isDateUnavailable?: ((date: DateString) => boolean) | undefined
}

export namespace DateTimeFieldRoot {
  export type State = DateFieldRootState
  export type Props = DateTimeFieldRootProps
  export type ChangeEventReason = DateFieldRootChangeEventReason
  export type ChangeEventDetails = DateFieldRootChangeEventDetails
}

export type {
  DateFieldRootState as DateTimeFieldRootState,
  DateFieldRootChangeEventDetails as DateTimeFieldRootChangeEventDetails,
  DateFieldRootChangeEventReason as DateTimeFieldRootChangeEventReason,
}
