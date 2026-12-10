'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { scrollAreaParts } from '../root/ScrollAreaRoot'
import type { ScrollAreaRootState } from '../root/ScrollAreaRoot'
import { ScrollAreaViewportContext } from '../viewport/ScrollAreaViewport'

/**
 * A container for the content of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaContent(componentProps: ScrollAreaContent.Props): React.JSX.Element {
  if (!React.useContext(ScrollAreaViewportContext)) {
    throw new Error(
      'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
    )
  }
  return <scrollAreaParts.Content {...componentProps} />
}

export interface ScrollAreaContentState extends ScrollAreaRootState {}

export interface ScrollAreaContentProps extends BaseUIComponentProps<
  'div',
  ScrollAreaContentState
> {}

export namespace ScrollAreaContent {
  export type State = ScrollAreaContentState
  export type Props = ScrollAreaContentProps
}
