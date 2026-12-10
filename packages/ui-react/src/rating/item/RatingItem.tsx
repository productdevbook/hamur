'use client'
import type * as React from 'react'
import type { RatingFill } from '@hamur/ui-core'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { parts } from '../root/RatingRoot'
import type { RatingRootState } from '../root/RatingRoot'

/**
 * One star of the rating: a radio whose name carries its value ("3 stars"), or the exact value
 * on the checked star ("2.5 stars").
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export const RatingItem = parts.Item as unknown as React.ForwardRefExoticComponent<
  Omit<RatingItem.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface RatingItemState extends RatingRootState {
  /**
   * Whether the rating's value is in this star.
   */
  checked: boolean
  /**
   * Whether the star cannot be chosen: it or the rating is disabled, or it is below `min`.
   */
  disabled: boolean
  /**
   * How much of the star the shown value (the preview, else the value) fills.
   */
  fill: RatingFill
}

export interface RatingItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'span', RatingItemState>, 'value'> {
  /**
   * The star, from 1 to `max`.
   */
  value: number
  /**
   * Whether the star cannot be chosen. The arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace RatingItem {
  export type State = RatingItemState
  export type Props = RatingItemProps
}
