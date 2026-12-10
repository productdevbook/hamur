import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DISABLE_SCROLLBAR_CLASS_NAME } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { withProps } from '../internals/withProps'
import { ScrollAreaViewportContextProvider } from './context'
import { parts } from './ScrollAreaRoot'
import type { ScrollAreaRootState } from './ScrollAreaRoot'

/**
 * The actual scrollable container of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaViewport(props: ScrollAreaViewportProps): JSX.Element {
  // The class that hides the native scrollbar comes before the author's.
  const own = withProps(props, {
    class: {
      value: (state: ScrollAreaViewportState) => {
        const own = props.class as unknown
        const text = typeof own === 'function' ? own(state) : own
        const fromState = typeof props.className === 'function' ? props.className(state) : undefined
        const rest = text && fromState ? `${text} ${fromState}` : text || fromState
        return rest ? `${DISABLE_SCROLLBAR_CLASS_NAME} ${rest}` : DISABLE_SCROLLBAR_CLASS_NAME
      },
      enumerable: true,
    },
    className: { value: undefined, enumerable: true },
  })
  return createComponent(ScrollAreaViewportContextProvider, {
    value: {},
    get children() {
      return createComponent(parts.Viewport, own as never)
    },
  })
}

export interface ScrollAreaViewportState extends ScrollAreaRootState {}

export interface ScrollAreaViewportProps
  extends
    PartProps<ScrollAreaViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ScrollAreaViewport {
  export type State = ScrollAreaViewportState
  export type Props = ScrollAreaViewportProps
}
