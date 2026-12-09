import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ScrollAreaOrientation } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { withProps } from '../internals/withProps'
import { useScrollAreaScrollbarContext } from './context'
import { parts } from './ScrollAreaRoot'

/**
 * The draggable part of the scrollbar that indicates the current scroll position.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaThumb(props: ScrollAreaThumbProps): JSX.Element {
  const scrollbar = useScrollAreaScrollbarContext()
  const own = withProps(props, {
    orientation: { get: () => scrollbar.orientation, enumerable: true },
  })
  return createComponent(parts.Thumb, own as never)
}

export interface ScrollAreaThumbState {
  /** Whether the scroll area is being scrolled. */
  scrolling: boolean
  /** The component orientation. */
  orientation: ScrollAreaOrientation
}

export interface ScrollAreaThumbProps
  extends
    PartProps<ScrollAreaThumbState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ScrollAreaThumb {
  export type State = ScrollAreaThumbState
  export type Props = ScrollAreaThumbProps
}
