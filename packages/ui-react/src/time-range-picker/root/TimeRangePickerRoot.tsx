'use client'
import * as React from 'react'
import type { TimeRange } from '@hamur/ui-core'
import { timeRangePickerPrimitive } from '@hamur/ui-dom/time-range-picker'
import { createPickerRoot } from '../../internals/picker/picker'
import type {
  TimePickerRootBaseProps,
  TimePickerRootChangeEventDetails,
  TimePickerRootChangeEventReason,
  TimePickerRootOpenChangeEventDetails,
  TimePickerRootOpenChangeEventReason,
} from '../../time-picker/root/TimePickerRootTypes'

const Root = createPickerRoot(timeRangePickerPrimitive) as React.FC<object>

/**
 * Groups all parts of a pair of time fields with a popup that picks a start and an end time. It
 * renders no element. Values are `{ start, end }` with `HH:mm` strings; `onValueChange` is called
 * only with a complete range, or `null`.
 *
 * Documentation: [Base UI Time Range Picker](https://base-ui.com/react/components/time-range-picker)
 */
export function TimeRangePickerRoot(componentProps: TimeRangePickerRoot.Props): React.JSX.Element {
  return <Root {...componentProps} />
}

export interface TimeRangePickerRootProps extends TimePickerRootBaseProps {
  /**
   * The range, `null` for none. Use when controlled.
   */
  value?: TimeRange | null | undefined
  /**
   * The range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: TimeRange | null | undefined
  /**
   * Event handler called when the range changes: a complete range, or `null` when a committed range
   * loses an end or its end falls before its start. Called for the inputs (`type`, `step`, `paste`,
   * `clear`, `blur`), the List and the Columns (`item-press`, `keyboard`; only once the end is
   * chosen) and a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: TimeRange | null, eventDetails: TimePickerRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether an end at or before the start is on the next day (a night shift). Without it such an end
   * is invalid.
   * @default false
   */
  overnight?: boolean | undefined
}

export namespace TimeRangePickerRoot {
  export type Props = TimeRangePickerRootProps
  export type ChangeEventReason = TimePickerRootChangeEventReason
  export type ChangeEventDetails = TimePickerRootChangeEventDetails
  export type OpenChangeEventReason = TimePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = TimePickerRootOpenChangeEventDetails
}
