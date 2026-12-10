import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ScrollAreaRoot'

/**
 * The corner where the vertical and horizontal scrollbars meet.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaCorner(props: ScrollAreaCornerProps): JSX.Element {
  return createComponent(parts.Corner, props as never)
}

export interface ScrollAreaCornerState {}

export interface ScrollAreaCornerProps
  extends
    PartProps<ScrollAreaCornerState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ScrollAreaCorner {
  export type State = ScrollAreaCornerState
  export type Props = ScrollAreaCornerProps
}
