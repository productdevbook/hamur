import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useScrollAreaViewportContext } from './context'
import { parts } from './ScrollAreaRoot'
import type { ScrollAreaRootState } from './ScrollAreaRoot'

/**
 * A container for the content of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaContent(props: ScrollAreaContentProps): JSX.Element {
  useScrollAreaViewportContext()
  return createComponent(parts.Content, props as never)
}

export interface ScrollAreaContentState extends ScrollAreaRootState {}

export interface ScrollAreaContentProps
  extends
    PartProps<ScrollAreaContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ScrollAreaContent {
  export type State = ScrollAreaContentState
  export type Props = ScrollAreaContentProps
}
