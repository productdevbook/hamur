'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useMarqueeInstance } from '../root/MarqueeRoot'
import type { MarqueeRootState } from '../root/MarqueeRoot'

/**
 * The box that clips the moving content on its axis. Its CSS `gap` is the space between copies.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeViewport(componentProps: MarqueeViewport.Props) {
  return usePart(useMarqueeInstance(), 'viewport', componentProps as UsePartProps, 'div')
}

export interface MarqueeViewportState extends MarqueeRootState {}

export interface MarqueeViewportProps extends BaseUIComponentProps<'div', MarqueeViewportState> {}

export namespace MarqueeViewport {
  export type State = MarqueeViewportState
  export type Props = MarqueeViewportProps
}
