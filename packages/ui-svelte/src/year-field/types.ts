import type { ChangeEventDetails, DateString, MonthString, YearString } from '@hamur/ui-core'
import type { DateFieldRootBaseProps, DateFieldRootChangeEventReason } from '../date-field/types'

export type { DateFieldRootState as YearFieldRootState } from '../date-field/types'

export type YearFieldRootChangeEventReason = DateFieldRootChangeEventReason | 'none'
export type YearFieldRootChangeEventDetails = ChangeEventDetails<YearFieldRootChangeEventReason>

export interface YearFieldRootProps extends DateFieldRootBaseProps {
  /** The year, `null` for none. Use when controlled. */
  value?: YearString | null | undefined
  /** The year when initially rendered. Use when uncontrolled. */
  defaultValue?: YearString | null | undefined
  /**
   * Called when the year changes: a complete year, or `null` when the field is cleared. Never
   * called with a partial value; use `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: YearString | null, details: YearFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The earliest valid year (`'1990'`). A date or a month is read as its year. A year before it
   * is invalid; typing is not blocked.
   */
  min?: DateString | MonthString | YearString | undefined
  /**
   * The latest valid year. A date or a month is read as its year. A year after it is invalid;
   * typing is not blocked.
   */
  max?: DateString | MonthString | YearString | undefined
  /** Whether a year cannot be chosen. A year for which it returns `true` is invalid. */
  isYearUnavailable?: ((year: YearString) => boolean) | undefined
  /**
   * `'bday'` gives the segment the `bday-year` autocomplete token, `'cc-exp'` the `cc-exp-year`
   * one.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}
