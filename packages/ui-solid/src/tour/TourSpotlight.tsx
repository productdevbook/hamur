import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourSpotlightState {
  /** Whether the tour is open. */
  open: boolean
  /** Whether the last move came from scroll, resize or layout rather than a step change. */
  instant: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TourSpotlightProps extends PartProps<TourSpotlightState> {
  [attribute: string]: any
}

/**
 * A box at the hole, for a ring around the target. Not rendered while the step has no hole.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourSpotlight(props: TourSpotlightProps): JSX.Element {
  return createComponent(parts.Spotlight, props as never)
}

export namespace TourSpotlight {
  export type State = TourSpotlightState
  export type Props = TourSpotlightProps
}
