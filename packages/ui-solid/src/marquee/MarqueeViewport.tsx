import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMarqueeInstance } from './MarqueeRoot'
import type { MarqueeRootState } from './MarqueeRoot'

/**
 * The box that clips the moving content on its axis. Its CSS `gap` is the space between copies.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeViewport(props: MarqueeViewportProps): JSX.Element {
  return usePart(useMarqueeInstance(), 'viewport', props as UsePartProps, 'div')
}

export interface MarqueeViewportState extends MarqueeRootState {}

export interface MarqueeViewportProps
  extends
    PartProps<MarqueeViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MarqueeViewport {
  export type State = MarqueeViewportState
  export type Props = MarqueeViewportProps
}
