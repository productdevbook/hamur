import type { Snippet } from 'svelte'
import type { DateRange } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element.svelte'
import type { DateFieldInputData } from '../date-field/types'
import type { DateFieldRootState } from '../date-field/types'
import type {
  DatePickerRootBaseProps,
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerRootViewProps,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails,
} from '../date-picker/types'

export type DateRangePickerRootOpenChangeEventReason = DatePickerRootOpenChangeEventReason
export type DateRangePickerRootOpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
export type DateRangePickerRootChangeEventReason = DatePickerRootChangeEventReason
export type DateRangePickerRootChangeEventDetails = DatePickerRootChangeEventDetails
export type DateRangePickerVisibleMonthChangeEventDetails = DatePickerVisibleMonthChangeEventDetails
export type DateRangePickerViewChangeEventDetails = DatePickerViewChangeEventDetails

export interface DateRangePickerRootProps extends DatePickerRootBaseProps, DatePickerRootViewProps {
  /** The range, `null` for none. Use when controlled. */
  value?: DateRange | null | undefined
  /** The range when initially rendered. Use when uncontrolled. */
  defaultValue?: DateRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs (`type`, `step`,
   * `paste`, `clear`, `blur`), the calendar (`pointer`, `keyboard`; only on the second press) and
   * a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: DateRange | null, details: DatePickerRootChangeEventDetails) => void)
    | undefined
}

export type DateRangePickerControlState = DateFieldRootState

export interface DateRangePickerControlProps extends PartProps<DateFieldRootState, HTMLDivElement> {
  id?: string | undefined
}

export interface DateRangePickerInputProps extends Pick<
  PartProps<DateFieldRootState, HTMLDivElement>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * The content: a snippet of `{ segments }`, as `DateField.Input` takes. Without it, every
   * segment renders in order.
   */
  children?: Snippet<[data: DateFieldInputData]> | undefined
  /**
   * Which end of the range the input edits.
   * @default 'start'
   */
  type?: 'start' | 'end' | undefined
}

export interface DateRangePickerClearState {
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether the picker is disabled. */
  disabled: boolean
}

export interface DateRangePickerClearProps extends PartProps<
  DateRangePickerClearState,
  HTMLButtonElement
> {}

export interface DateRangePickerSeparatorState {}

export interface DateRangePickerSeparatorProps extends PartProps<
  DateRangePickerSeparatorState,
  HTMLSpanElement
> {}
