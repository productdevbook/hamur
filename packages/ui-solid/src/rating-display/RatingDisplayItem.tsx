import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { RatingFill } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './RatingDisplayRoot'

/**
 * One star of the display, presentational: its fill from the value, and `--rating-item-fill`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingDisplayItem(props: RatingDisplayItemProps): JSX.Element {
  return createComponent(parts.Item, props as never)
}

export interface RatingDisplayItemState {
  /**
   * How much of the star the value fills.
   */
  fill: RatingFill
}

export interface RatingDisplayItemProps
  extends
    PartProps<RatingDisplayItemState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The star, from 1 to `max`.
   */
  index: number
}

export namespace RatingDisplayItem {
  export type State = RatingDisplayItemState
  export type Props = RatingDisplayItemProps
}
