import type {
  ChangeEventDetails as CoreChangeEventDetails,
  DurationFieldUnitDisplay,
  DurationLargestUnit,
  TimeGranularity,
} from '@hamur/ui-core'
import { durationFieldPrimitive } from '@hamur/ui-dom/duration-field'
import { createSegmentFieldRoot } from '../date-field/segmentField'
import type {
  DateFieldRootBaseProps,
  DateFieldRootChangeEventReason,
  DateFieldRootState,
} from '../date-field/DateFieldRoot'

/**
 * Groups all parts of a field that edits a length of time in segments (days, hours, minutes,
 * seconds, milliseconds). The value is an ISO 8601 duration such as `'PT1H30M'`, balanced to
 * `largestUnit`. An empty segment counts as 0 once another one is filled.
 * Renders a `<div>` element.
 */
export function DurationFieldRoot(props: DurationFieldRootProps) {
  return createSegmentFieldRoot(durationFieldPrimitive)(props as never)
}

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

export type DurationFieldRootState = DateFieldRootState
export type DurationFieldRootChangeEventReason = DateFieldRootChangeEventReason | 'none'
export type DurationFieldRootChangeEventDetails =
  CoreChangeEventDetails<DurationFieldRootChangeEventReason>

export namespace DurationFieldRoot {
  export type State = DurationFieldRootState
  export type Props = DurationFieldRootProps
  export type ChangeEventReason = DurationFieldRootChangeEventReason
  export type ChangeEventDetails = DurationFieldRootChangeEventDetails
}
