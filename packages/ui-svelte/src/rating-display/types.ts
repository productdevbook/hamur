import type { RatingDisplayLabels, RatingFill } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type RatingDisplayRootLabels = RatingDisplayLabels

export interface RatingDisplayRootState {}

export interface RatingDisplayRootProps extends PartProps<RatingDisplayRootState> {
  /** The rating to show: any number, clamped to 0..`max`. */
  value: number
  /**
   * The number of stars.
   * @default 5
   */
  max?: number | undefined
  /**
   * The texts, in English by default. `{value}` and `{max}` are replaced, formatted with
   * `locale`.
   */
  labels?: Partial<RatingDisplayLabels> | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the numbers of the name.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
}

export interface RatingDisplayItemState {
  /** How much of the star the value fills. */
  fill: RatingFill
}

export interface RatingDisplayItemProps extends PartProps<RatingDisplayItemState> {
  /** The star, from 1 to `max`. */
  index: number
}
