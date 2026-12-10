'use client'
import * as React from 'react'
import type { YearRange } from '@hamur/ui-core'
import { yearRangePickerPrimitive } from '@hamur/ui-dom/year-range-picker'
import { createPickerRoot } from '../../internals/picker/picker'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerVisibleYearChangeEventDetails,
} from '../../date-picker/root/DatePickerRootTypes'
import type { YearPickerRootUnitProps } from '../../year-picker/root/YearPickerRoot'

const Root = createPickerRoot(yearRangePickerPrimitive) as React.FC<object>

/**
 * Groups all parts of a pair of year fields with a calendar popup that picks a range of years. It
 * renders no element. Values are `{ start, end }` with year strings; `onValueChange` is called
 * only with a complete, ordered range, or `null`.
 *
 * Documentation: [Base UI Year Range Picker](https://base-ui.com/react/components/year-range-picker)
 */
export function YearRangePickerRoot(componentProps: YearRangePickerRoot.Props): React.JSX.Element {
  return <Root {...componentProps} />
}

export interface YearRangePickerRootProps extends YearPickerRootUnitProps {
  /**
   * The range, `null` for none. Use when controlled.
   */
  value?: YearRange | null | undefined
  /**
   * The range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: YearRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs, the calendar (only
   * on the second press) and a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: YearRange | null, eventDetails: DatePickerUnitChangeEventDetails) => void)
    | undefined
}

export namespace YearRangePickerRoot {
  export type Props = YearRangePickerRootProps
  export type ChangeEventReason = DatePickerUnitChangeEventReason
  export type ChangeEventDetails = DatePickerUnitChangeEventDetails
  export type OpenChangeEventReason = DatePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
  export type VisibleYearChangeEventDetails = DatePickerVisibleYearChangeEventDetails
}
