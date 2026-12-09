import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { angleSliderParts } from './AngleSliderRoot'
import type { AngleSliderRootState } from './context'

/**
 * A decorative mark on the circle at its own value, hidden from assistive technology.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderMarker(props: AngleSliderMarkerProps): JSX.Element {
  return createComponent(angleSliderParts.Marker, props as never)
}

export interface AngleSliderMarkerState extends AngleSliderRootState {
  /**
   * Whether the marker is at the value.
   */
  active: boolean
  /**
   * Whether the marker lies on the arc from 0 to the value.
   */
  filled: boolean
}

export interface AngleSliderMarkerProps
  extends
    PartProps<AngleSliderMarkerState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The marker's place in degrees, normalised into one turn.
   */
  value: number
}

export namespace AngleSliderMarker {
  export type State = AngleSliderMarkerState
  export type Props = AngleSliderMarkerProps
}
