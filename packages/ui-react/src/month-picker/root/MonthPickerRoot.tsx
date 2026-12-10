'use client'
import * as React from 'react'
import type { CalendarPageBehavior, MonthString } from '@hamur/ui-core'
import { monthPickerPrimitive } from '@hamur/ui-dom/month-picker'
import { createPickerRoot } from '../../internals/picker/picker'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitRootBaseProps,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails,
} from '../../date-picker/root/DatePickerRootTypes'

const Root = createPickerRoot(monthPickerPrimitive) as React.FC<object>

/**
 * Groups all parts of a field with a calendar popup that picks one month. It renders no element.
 * Values are month strings such as `'2026-11'`; `onValueChange` is called only with a complete
 * month, or `null`.
 *
 * Documentation: [Base UI Month Picker](https://base-ui.com/react/components/month-picker)
 */
export function MonthPickerRoot(componentProps: MonthPickerRoot.Props): React.JSX.Element {
  return <Root {...componentProps} />
}

/** The props the month pickers add to the month and year pickers' shared ones. */
export interface MonthPickerRootUnitProps extends DatePickerUnitRootBaseProps {
  /**
   * Whether a month cannot be chosen but can hold focus. `anchor` is the pending start of a
   * range, `null` otherwise. A typed month for which it returns `true` is invalid.
   */
  isMonthUnavailable?: ((month: MonthString, anchor: MonthString | null) => boolean) | undefined
  /**
   * Whether a month is skipped by navigation and cannot be chosen.
   */
  isMonthDisabled?: ((month: MonthString) => boolean) | undefined
  /**
   * The number of years shown side by side.
   * @default 1
   */
  visibleYears?: number | undefined
  /**
   * Whether Previous and Next move by every visible year or by one.
   * @default 'visible'
   */
  pageBehavior?: CalendarPageBehavior | undefined
  /**
   * The view the calendar shows. Use when controlled.
   */
  view?: 'month' | 'year' | undefined
  /**
   * The view the calendar shows when the popup opens, and returns to after it closes. Use when
   * uncontrolled.
   * @default 'month'
   */
  defaultView?: 'month' | 'year' | undefined
  /**
   * Event handler called when the view changes: a ViewTrigger press, a press on a year, or the
   * return to `defaultView` after the popup closed (reason `'none'`).
   */
  onViewChange?:
    | ((view: 'month' | 'year', eventDetails: DatePickerViewChangeEventDetails) => void)
    | undefined
  /**
   * The views the user can reach, in any order. It must contain `'month'`.
   */
  views?: readonly ('month' | 'year')[] | undefined
}

export interface MonthPickerRootProps extends MonthPickerRootUnitProps {
  /**
   * The month, `null` for none. Use when controlled.
   */
  value?: MonthString | null | undefined
  /**
   * The month when initially rendered. Use when uncontrolled.
   */
  defaultValue?: MonthString | null | undefined
  /**
   * Event handler called when the month changes: a complete month, or `null`. Called for the
   * field (`type`, `step`, `paste`, `clear`, `blur`, and `none` for the form's reset), the
   * calendar (`pointer`, `keyboard`) and a preset (`item-press`). Never called with a partial
   * value.
   */
  onValueChange?:
    | ((value: MonthString | null, eventDetails: DatePickerUnitChangeEventDetails) => void)
    | undefined
  /**
   * `'bday'` gives the segments the `bday-month` and `bday-year` autocomplete tokens, `'cc-exp'`
   * the `cc-exp-month` and `cc-exp-year` ones.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
}

export namespace MonthPickerRoot {
  export type Props = MonthPickerRootProps
  export type ChangeEventReason = DatePickerUnitChangeEventReason
  export type ChangeEventDetails = DatePickerUnitChangeEventDetails
  export type OpenChangeEventReason = DatePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
  export type ViewChangeEventDetails = DatePickerViewChangeEventDetails
  export type VisibleYearChangeEventDetails = DatePickerVisibleYearChangeEventDetails
}
