import type { ChangeEventDetails, DateString, MonthString, YearString } from '@hamur/ui-core'
import type { DateFieldRootBaseProps, DateFieldRootChangeEventReason } from '../date-field/types'

export type { DateFieldRootState as MonthFieldRootState } from '../date-field/types'

export type MonthFieldRootChangeEventReason = DateFieldRootChangeEventReason | 'none'
export type MonthFieldRootChangeEventDetails = ChangeEventDetails<MonthFieldRootChangeEventReason>

export interface MonthFieldRootProps extends DateFieldRootBaseProps {
  /** The month, `null` for none. Use when controlled. */
  value?: MonthString | null | undefined
  /** The month when initially rendered. Use when uncontrolled. */
  defaultValue?: MonthString | null | undefined
  /**
   * Called when the month changes: a complete month, or `null` when a complete field loses a
   * segment or is cleared. Never called with a partial value; use `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: MonthString | null, details: MonthFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid month (`'2026-01'`). A date is read as its month, a year as its January.
   * A month before it is invalid; typing is not blocked.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest valid month. A date is read as its month, a year as its December. A month after
   * it is invalid; typing is not blocked.
   */
  max?: DateString | MonthString | YearString | undefined
  /** Whether a month cannot be chosen. A month for which it returns `true` is invalid. */
  isMonthUnavailable?: ((month: MonthString) => boolean) | undefined
  /**
   * `'bday'` gives the segments the `bday-month` and `bday-year` autocomplete tokens, `'cc-exp'`
   * the `cc-exp-month` and `cc-exp-year` ones.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}
