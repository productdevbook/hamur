import type { YearString } from '@hamur/ui-core'
import { yearPickerPrimitive } from '@hamur/ui-dom/year-picker'
import { createPickerRoot } from '../internals/picker'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerUnitRootBaseProps,
  DatePickerVisibleYearChangeEventDetails,
} from '../date-picker/DatePickerRoot'

const Root = createPickerRoot(yearPickerPrimitive)

/**
 * Groups all parts of a field with a calendar popup that picks one year. It renders no element.
 * Values are four-digit year strings such as `'2026'`; `onValueChange` is called only with a
 * complete year, or `null`.
 *
 * Documentation: [Base UI Year Picker](https://base-ui.com/react/components/year-picker)
 */
export function YearPickerRoot(props: YearPickerRootProps) {
  return Root(props as Record<string, unknown>)
}

/** The props the year pickers add to the month and year pickers' shared ones. */
export interface YearPickerRootUnitProps extends DatePickerUnitRootBaseProps {
  /**
   * Whether a year cannot be chosen but can hold focus. `anchor` is the pending start of a range,
   * `null` otherwise. A typed year for which it returns `true` is invalid.
   */
  isYearUnavailable?: ((year: YearString, anchor: YearString | null) => boolean) | undefined
  /** Whether a year is skipped by navigation and cannot be chosen. */
  isYearDisabled?: ((year: YearString) => boolean) | undefined
}

export interface YearPickerRootProps extends YearPickerRootUnitProps {
  /** The year, `null` for none. Use when controlled. */
  value?: YearString | null | undefined
  /** The year when initially rendered. Use when uncontrolled. */
  defaultValue?: YearString | null | undefined
  /**
   * Event handler called when the year changes: a complete year, or `null`. Called for the field
   * (`type`, `step`, `paste`, `clear`, `blur`, and `none` for the form's reset), the calendar
   * (`pointer`, `keyboard`) and a preset (`item-press`). Never called with a partial value.
   */
  onValueChange?:
    | ((value: YearString | null, eventDetails: DatePickerUnitChangeEventDetails) => void)
    | undefined
  /**
   * `'bday'` gives the segment the `bday-year` autocomplete token, `'cc-exp'` the `cc-exp-year`
   * one.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}

export namespace YearPickerRoot {
  export type Props = YearPickerRootProps
  export type ChangeEventReason = DatePickerUnitChangeEventReason
  export type ChangeEventDetails = DatePickerUnitChangeEventDetails
  export type OpenChangeEventReason = DatePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
  export type VisibleYearChangeEventDetails = DatePickerVisibleYearChangeEventDetails
}
