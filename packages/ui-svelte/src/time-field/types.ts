import type { TimeGranularity, TimeString } from '@hamur/ui-core'
import type { DateFieldRootBaseProps, DateFieldRootChangeEventDetails } from '../date-field/types'

export type {
  DateFieldRootState as TimeFieldRootState,
  DateFieldRootChangeEventReason as TimeFieldRootChangeEventReason,
  DateFieldRootChangeEventDetails as TimeFieldRootChangeEventDetails,
} from '../date-field/types'

export interface TimeFieldRootProps extends DateFieldRootBaseProps {
  /** The value, `null` for none. Use when controlled. */
  value?: TimeString | null | undefined
  /** The value when initially rendered. Use when uncontrolled. */
  defaultValue?: TimeString | null | undefined
  /**
   * Called when the value changes: a complete value, or `null` when a complete field loses a
   * segment or is cleared. Never called with a partial value; use `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: TimeString | null, details: DateFieldRootChangeEventDetails) => void)
    | undefined
  /** The earliest valid value. A value before it is invalid; typing is not blocked. */
  min?: TimeString | undefined
  /**
   * The latest valid value. A value after it is invalid; typing is not blocked. A `min` after
   * `max` is a range that wraps across midnight.
   */
  max?: TimeString | undefined
  /** The hour cycle, 12 (with a day period segment) or 24. The locale's by default. */
  hourCycle?: 12 | 24 | undefined
  /** The finest segment shown. The default follows `step`: `'minute'`. */
  granularity?: TimeGranularity | undefined
  /**
   * The native `step` in seconds. The default 60 hides the seconds; a smaller step or a finer
   * `granularity` shows them. Arrow keys move the minute or second by it when it divides evenly.
   */
  step?: number | undefined
}
