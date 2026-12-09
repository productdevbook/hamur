import type { Snippet } from 'svelte'
import type {
  MeterGroupGetAriaValueText,
  RangeGroupIndicatorState,
  RangeGroupItemState,
  RangeGroupState,
} from '@hamur/ui-core'
import type { MeterLabelProps, MeterValueProps } from '../meter/types'
import type { PartProps } from '../internals/primitive.svelte'

export interface MeterGroupRootState extends RangeGroupState {}

export interface MeterGroupRootProps extends PartProps<MeterGroupRootState> {
  /**
   * Options to format each value and the total.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns the `aria-valuetext` of each item, from its formatted value, its entry
   * in `value` and its index.
   */
  getAriaValueText?: MeterGroupGetAriaValueText | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the values.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The capacity every value is measured against.
   * @default 100
   */
  max?: number | undefined
  /**
   * The amounts, in segment order. An entry that is not a finite number, or is negative, counts
   * as `0`.
   */
  value: readonly number[]
}

export interface MeterGroupLabelState extends MeterGroupRootState {}

export interface MeterGroupLabelProps extends PartProps<MeterGroupLabelState> {}

export interface MeterGroupValueState extends MeterGroupRootState {}

export interface MeterGroupValueProps extends Pick<
  PartProps<MeterGroupValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the total. It receives the formatted total and the raw total.
   * Without it, the formatted total is rendered.
   */
  children?: Snippet<[formattedValue: string, value: number]> | null | undefined
}

export interface MeterGroupTrackState extends MeterGroupRootState {}

export interface MeterGroupTrackProps extends PartProps<MeterGroupTrackState> {}

export interface MeterGroupIndicatorState extends RangeGroupIndicatorState {}

export interface MeterGroupIndicatorProps extends PartProps<MeterGroupIndicatorState> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export interface MeterGroupItemState extends RangeGroupItemState {}

export interface MeterGroupItemProps extends PartProps<MeterGroupItemState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: string | undefined
  /**
   * The position in `value` of the amount this meter reads.
   */
  index: number
}

export type MeterGroupItemLabelProps = MeterLabelProps

export type MeterGroupItemValueProps = MeterValueProps
