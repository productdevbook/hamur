import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ScrollAreaOrientation } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { ScrollAreaScrollbarContextProvider } from './context'
import { parts } from './ScrollAreaRoot'
import type { ScrollAreaRootState } from './ScrollAreaRoot'

/**
 * A vertical or horizontal scrollbar for the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaScrollbar(props: ScrollAreaScrollbarProps): JSX.Element {
  return createComponent(ScrollAreaScrollbarContextProvider, {
    value: {
      get orientation() {
        return props.orientation ?? 'vertical'
      },
    },
    get children() {
      return createComponent(parts.Scrollbar, props as never)
    },
  })
}

export interface ScrollAreaScrollbarState extends ScrollAreaRootState {
  /** Whether the scroll area is being hovered. */
  hovering: boolean
  /** Whether the scroll area is being scrolled. */
  scrolling: boolean
  /** The orientation of the scrollbar. */
  orientation: ScrollAreaOrientation
}

export interface ScrollAreaScrollbarProps
  extends
    PartProps<ScrollAreaScrollbarState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the scrollbar controls vertical or horizontal scroll.
   * @default 'vertical'
   */
  orientation?: ScrollAreaOrientation | undefined
  /**
   * Whether to keep the HTML element in the DOM when the viewport isn't scrollable.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace ScrollAreaScrollbar {
  export type State = ScrollAreaScrollbarState
  export type Props = ScrollAreaScrollbarProps
}
