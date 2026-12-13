'use client'
import * as React from 'react'
import type { TimeString } from '@hamur/ui-core'
import { timePickerPrimitive } from '@hamur/ui-dom/time-picker'
import { createPickerRoot } from '../../internals/picker/picker'
import type {
  TimePickerRootBaseProps,
  TimePickerRootChangeEventDetails,
  TimePickerRootChangeEventReason,
  TimePickerRootOpenChangeEventDetails,
  TimePickerRootOpenChangeEventReason,
} from './TimePickerRootTypes'

const Root = createPickerRoot(timePickerPrimitive) as React.FC<object>

/**
 * Groups all parts of a time field with a popup that picks a time from a List or from Columns. It
 * renders no element. Values are `HH:mm` strings (`HH:mm:ss` with seconds); `onValueChange` is
 * called only with a complete time, or `null`.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerRoot(componentProps: TimePickerRoot.Props): React.JSX.Element {
  return <Root {...componentProps} />
}

export interface TimePickerRootProps extends TimePickerRootBaseProps {
  /**
   * The time, `null` for none. Use when controlled.
   */
  value?: TimeString | null | undefined
  /**
   * The time when initially rendered. Use when uncontrolled.
   */
  defaultValue?: TimeString | null | undefined
  /**
   * Event handler called when the time changes: a complete time, or `null`. Called for the field
   * (`type`, `step`, `paste`, `clear`, `blur`), the List and the Columns (`item-press`, `keyboard`)
   * and a preset (`item-press`). Never called with a partial value.
   */
  onValueChange?:
    | ((value: TimeString | null, eventDetails: TimePickerRootChangeEventDetails) => void)
    | undefined
  /**
   * The autofill hint of the field.
   */
  autoComplete?: string | undefined
}

export namespace TimePickerRoot {
  export type Props = TimePickerRootProps
  export type ChangeEventReason = TimePickerRootChangeEventReason
  export type ChangeEventDetails = TimePickerRootChangeEventDetails
  export type OpenChangeEventReason = TimePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = TimePickerRootOpenChangeEventDetails
}
