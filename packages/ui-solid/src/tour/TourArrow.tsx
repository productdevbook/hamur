import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourArrowState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether the arrow cannot be centered on the target. */
  uncentered: boolean
}

export interface TourArrowProps extends PartProps<TourArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the target. Not rendered for a centered step.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourArrow(props: TourArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}

export namespace TourArrow {
  export type State = TourArrowState
  export type Props = TourArrowProps
}
