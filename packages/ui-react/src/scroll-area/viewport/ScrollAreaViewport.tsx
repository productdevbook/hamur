'use client'
import * as React from 'react'
import { DISABLE_SCROLLBAR_CLASS_NAME } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { scrollAreaParts } from '../root/ScrollAreaRoot'
import type { ScrollAreaRootState } from '../root/ScrollAreaRoot'

export const ScrollAreaViewportContext = React.createContext(false)

/**
 * The actual scrollable container of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaViewport(componentProps: ScrollAreaViewport.Props): React.JSX.Element {
  const { className } = componentProps
  const merged = (state: ScrollAreaViewportState) => {
    const own = typeof className === 'function' ? className(state) : className
    return own ? `${DISABLE_SCROLLBAR_CLASS_NAME} ${own}` : DISABLE_SCROLLBAR_CLASS_NAME
  }
  return (
    <ScrollAreaViewportContext.Provider value>
      <scrollAreaParts.Viewport {...componentProps} className={merged} />
    </ScrollAreaViewportContext.Provider>
  )
}

export interface ScrollAreaViewportProps extends BaseUIComponentProps<
  'div',
  ScrollAreaViewportState
> {}

export interface ScrollAreaViewportState extends ScrollAreaRootState {}

export namespace ScrollAreaViewport {
  export type Props = ScrollAreaViewportProps
  export type State = ScrollAreaViewportState
}
