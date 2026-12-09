'use client'
import type * as React from 'react'
import type { RatingFill } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { parts } from '../root/RatingDisplayRoot'

/**
 * One star of the display, presentational: its fill from the value, and `--rating-item-fill`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingDisplayItem = parts.Item as unknown as React.ForwardRefExoticComponent<
  Omit<RatingDisplayItem.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface RatingDisplayItemState {
  /**
   * How much of the star the value fills.
   */
  fill: RatingFill
}

export interface RatingDisplayItemProps extends BaseUIComponentProps<
  'span',
  RatingDisplayItemState
> {
  /**
   * The star, from 1 to `max`.
   */
  index: number
}

export namespace RatingDisplayItem {
  export type State = RatingDisplayItemState
  export type Props = RatingDisplayItemProps
}
