import type { Snippet } from 'svelte'
import type {
  ProgressGroupGetAriaValueText,
  ProgressState,
  RangeGroupIndicatorState,
  RangeGroupItemState,
  RangeGroupState,
} from '@hamur/ui-core'
import type { ProgressLabelProps, ProgressValueProps } from '../progress/types'
import type { PartProps } from '../internals/primitive.svelte'

export interface ProgressGroupRootState extends ProgressState, RangeGroupState {}

export interface ProgressGroupRootProps extends PartProps<ProgressGroupRootState> {
  /**
   * Options to format each value and the total.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * A function that returns the `aria-valuetext` of each item, from its formatted value, its entry
   * in `value` (`null` while indeterminate) and its index.
   */
  getAriaValueText?: ProgressGroupGetAriaValueText | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the values.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The total every value is measured against.
   * @default 100
   */
  max?: number | undefined
  /**
   * The amounts, in segment order, or `null` while the progress is indeterminate. An entry that
   * is not a finite number, or is negative, counts as `0`.
   */
  value: readonly number[] | null
}

export interface ProgressGroupLabelState extends ProgressGroupRootState {}

export interface ProgressGroupLabelProps extends PartProps<ProgressGroupLabelState> {}

export interface ProgressGroupValueState extends ProgressGroupRootState {}

export interface ProgressGroupValueProps extends Pick<
  PartProps<ProgressGroupValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the total. It receives the formatted total (`'indeterminate'` while
   * indeterminate) and the raw total (`null` while indeterminate). Without it, the formatted
   * total is rendered.
   */
  children?: Snippet<[formattedValue: string | null, value: number | null]> | null | undefined
}

export interface ProgressGroupTrackState extends ProgressGroupRootState {}

export interface ProgressGroupTrackProps extends PartProps<ProgressGroupTrackState> {}

export interface ProgressGroupIndicatorState
  extends ProgressGroupRootState, RangeGroupIndicatorState {}

export interface ProgressGroupIndicatorProps extends PartProps<ProgressGroupIndicatorState> {
  /**
   * The position in `value` of the amount this segment draws.
   */
  index: number
}

export interface ProgressGroupItemState extends ProgressGroupRootState, RangeGroupItemState {}

export interface ProgressGroupItemProps extends PartProps<ProgressGroupItemState> {
  /**
   * A string value that provides a user-friendly name for `aria-valuenow`, the current value of
   * this item. Wins over the root's `getAriaValueText`.
   */
  'aria-valuetext'?: string | undefined
  /**
   * The position in `value` of the amount this progress bar reads.
   */
  index: number
}

export type ProgressGroupItemLabelProps = ProgressLabelProps

export type ProgressGroupItemValueProps = ProgressValueProps
