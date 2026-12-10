import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { RatingFill } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './RatingRoot'
import type { RatingRootState } from './RatingRoot'

/**
 * One star of the rating: a radio whose name carries its value ("3 stars"), or the exact value
 * on the checked star ("2.5 stars").
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Rating](https://base-ui.com/react/components/rating)
 */
export function RatingItem(props: RatingItemProps): JSX.Element {
  return createComponent(parts.Item, props as never)
}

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
  extends
    PartProps<RatingItemState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The star, from 1 to `max`.
   */
  value: number
  /**
   * Whether the star cannot be chosen. The arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace RatingItem {
  export type State = RatingItemState
  export type Props = RatingItemProps
}
