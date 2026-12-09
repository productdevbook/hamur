import type { DateString } from '@hamur/ui-core'
import { datePickerPrimitive } from '@hamur/ui-dom/date-picker'
import { createPickerRoot } from '../internals/picker'
import type {
  DatePickerRootBaseProps,
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerRootViewProps,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails,
} from './DatePickerRootTypes'

export type {
  DatePickerAllLabels,
  DatePickerRootBaseProps,
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerRootViewProps,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerUnitRootBaseProps,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails,
} from './DatePickerRootTypes'

const Root = createPickerRoot(datePickerPrimitive)

export interface DatePickerRootProps extends DatePickerRootBaseProps, DatePickerRootViewProps {
  /** The date, `null` for none. Use when controlled. */
  value?: DateString | null | undefined
  /** The date when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the date changes: a complete, real date, or `null`. Called for the
   * field (`type`, `step`, `paste`, `clear`, `blur`), the calendar (`pointer`, `keyboard`) and a
   * preset (`item-press`). Never called with a partial value.
   */
  onValueChange?:
    | ((value: DateString | null, eventDetails: DatePickerRootChangeEventDetails) => void)
    | undefined
  /**
   * `'bday'` gives the segments the `bday-day`, `bday-month` and `bday-year` autocomplete tokens.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | undefined
}

/**
 * Groups all parts of a field with a calendar popup that picks one date. It renders no element.
 * Values are ISO 8601 strings such as `'2026-11-07'`; `onValueChange` is called only with a
 * complete, real date, or `null`.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export function DatePickerRoot(props: DatePickerRootProps) {
  return Root(props as Record<string, unknown>)
}

export namespace DatePickerRoot {
  export type Props = DatePickerRootProps
  export type ChangeEventReason = DatePickerRootChangeEventReason
  export type ChangeEventDetails = DatePickerRootChangeEventDetails
  export type OpenChangeEventReason = DatePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
  export type VisibleMonthChangeEventDetails = DatePickerVisibleMonthChangeEventDetails
  export type ViewChangeEventDetails = DatePickerViewChangeEventDetails
}
