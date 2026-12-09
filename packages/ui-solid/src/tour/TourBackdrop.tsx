import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourBackdropState {
  /** Whether the tour is open. */
  open: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TourBackdropProps extends PartProps<TourBackdropState> {
  [attribute: string]: any
}

/**
 * The dim layer, with the hole cut out of it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourBackdrop(props: TourBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}

export namespace TourBackdrop {
  export type State = TourBackdropState
  export type Props = TourBackdropProps
}
