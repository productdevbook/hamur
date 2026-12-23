'use client'
import type * as React from 'react'
import type {
  DurationFieldUnitDisplay,
  DurationLargestUnit,
  REASONS,
  TimeGranularity,
} from '@hamur/ui-core'
import { durationFieldPrimitive } from '@hamur/ui-dom/duration-field'
import { createSegmentFieldRoot } from '../../internals/segment-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from '../../date-field/root/DateFieldRootImpl'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'

/**
 * Groups all parts of a field that edits a length of time in segments (days, hours, minutes,
 * seconds, milliseconds). The value is an ISO 8601 duration such as `'PT1H30M'`, balanced to
 * `largestUnit`. An empty segment counts as 0 once another one is filled.
 * Renders a `<div>` element.
 */
export const DurationFieldRoot = createSegmentFieldRoot(durationFieldPrimitive) as (
  componentProps: DurationFieldRoot.Props,
) => React.JSX.Element

export interface DurationFieldRootProps extends Omit<
  DateFieldRootBaseProps,
  'onIncompleteChange' | 'forceLeadingZeros' | 'placeholderValue' | 'today' | 'timeZone'
> {
  /**
   * The duration as an ISO 8601 string such as `'PT1H30M'`, `null` for none. Use when controlled.
   */
  value?: string | null | undefined
  /**
   * The duration when initially rendered. Use when uncontrolled.
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the value changes, `null` once every segment is empty.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: DurationFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The shortest valid duration. A shorter one is invalid; typing is not blocked.
   */
  min?: string | undefined
  /**
   * The longest valid duration. A longer one is invalid; typing is not blocked. It bounds the
   * first segment, which otherwise ends at 999.
   */
  max?: string | undefined
  /**
   * The unit of the first segment, and the largest unit of the value.
   * @default 'hours'
   */
  largestUnit?: DurationLargestUnit | undefined
  /**
   * The finest segment shown. The default is the minute, or finer when `step` needs it.
   */
  granularity?: TimeGranularity | undefined
  /**
   * How far an arrow key moves, in seconds: a whole number of one segment's unit, within that
   * segment (`900`, not `90` or `5400`). It does not make a value invalid.
   */
  step?: number | undefined
  /**
   * How the unit words are written; `'none'` separates the numbers with the locale's time separator.
   * @default 'short'
   */
  unitDisplay?: DurationFieldUnitDisplay | undefined
}

export namespace DurationFieldRoot {
  export type State = DateFieldRootState
  export type Props = DurationFieldRootProps
  export type ChangeEventReason = DurationFieldRootChangeEventReason
  export type ChangeEventDetails = DurationFieldRootChangeEventDetails
}

export type DurationFieldRootChangeEventReason =
  | DateFieldRootChangeEventReason
  | typeof REASONS.none

export type DurationFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<DurationFieldRootChangeEventReason>

export type { DateFieldRootState as DurationFieldRootState }
