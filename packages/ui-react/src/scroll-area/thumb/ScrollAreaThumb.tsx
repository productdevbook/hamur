'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { scrollAreaParts } from '../root/ScrollAreaRoot'
import { ScrollAreaScrollbarContext } from '../scrollbar/ScrollAreaScrollbar'

const Thumb = scrollAreaParts.Thumb as unknown as React.FC<
  ScrollAreaThumb.Props & { orientation: 'horizontal' | 'vertical' }
>

/**
 * The draggable part of the scrollbar that indicates the current scroll position.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaThumb(componentProps: ScrollAreaThumb.Props): React.JSX.Element {
  const orientation = React.useContext(ScrollAreaScrollbarContext)
  if (orientation === undefined) {
    throw new Error(
      'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
    )
  }
  return <Thumb {...componentProps} orientation={orientation} />
}

export interface ScrollAreaThumbState {
  /**
   * Whether the scroll area is being scrolled.
   */
  scrolling: boolean
  /**
   * The component orientation.
   */
  orientation: 'horizontal' | 'vertical'
}

export interface ScrollAreaThumbProps extends BaseUIComponentProps<'div', ScrollAreaThumbState> {}

export namespace ScrollAreaThumb {
  export type State = ScrollAreaThumbState
  export type Props = ScrollAreaThumbProps
}
