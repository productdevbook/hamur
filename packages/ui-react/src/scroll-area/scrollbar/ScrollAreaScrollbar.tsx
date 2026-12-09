'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { scrollAreaParts } from '../root/ScrollAreaRoot'
import type { ScrollAreaRootState } from '../root/ScrollAreaRoot'

export const ScrollAreaScrollbarContext = React.createContext<
  'horizontal' | 'vertical' | undefined
>(undefined)

/**
 * A vertical or horizontal scrollbar for the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaScrollbar(componentProps: ScrollAreaScrollbar.Props) {
  return (
    <ScrollAreaScrollbarContext.Provider value={componentProps.orientation ?? 'vertical'}>
      <scrollAreaParts.Scrollbar {...componentProps} />
    </ScrollAreaScrollbarContext.Provider>
  )
}

export interface ScrollAreaScrollbarState extends ScrollAreaRootState {
  /**
   * Whether the scroll area is being hovered.
   */
  hovering: boolean
  /**
   * Whether the scroll area is being scrolled.
   */
  scrolling: boolean
  /**
   * The orientation of the scrollbar.
   */
  orientation: 'vertical' | 'horizontal'
}

export interface ScrollAreaScrollbarProps extends BaseUIComponentProps<
  'div',
  ScrollAreaScrollbarState
> {
  /**
   * Whether the scrollbar controls vertical or horizontal scroll.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | undefined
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
