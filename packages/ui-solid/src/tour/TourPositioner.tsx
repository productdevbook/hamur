import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'
import { parts } from './TourRoot'

export interface TourPositionerState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether the target is hidden. */
  anchorHidden: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** Whether the last move came from scroll, resize or layout rather than a step change. */
  instant: boolean
}

export interface TourPositionerProps
  extends
    PartProps<TourPositionerState>,
    Omit<AnchorPositioningProps, 'anchor' | 'disableAnchorTracking'> {
  /**
   * Distance between the target and the popup in pixels. A step's `sideOffset` wins.
   * @default 12
   */
  sideOffset?: AnchorPositioningProps['sideOffset']
  [attribute: string]: any
}

/**
 * Positions the popup against the shown step's target, or in the middle of the viewport for a
 * centered step.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourPositioner(props: TourPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}

export namespace TourPositioner {
  export type State = TourPositionerState
  export type Props = TourPositionerProps
}
