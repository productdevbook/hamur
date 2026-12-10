'use client'
import type * as React from 'react'
import { angleSliderPrimitive } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AngleSliderRootState } from '../root/AngleSliderRoot'

/**
 * A decorative mark on the circle at its own value, hidden from assistive technology.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderMarker = function AngleSliderMarker(
  componentProps: AngleSliderMarker.Props,
) {
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  return usePart(instance, 'marker', componentProps as unknown as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderMarker.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface AngleSliderMarkerProps extends BaseUIComponentProps<
  'div',
  AngleSliderMarker.State
> {
  /**
   * The marker's place in degrees, normalised into one turn.
   */
  value: number
}

export namespace AngleSliderMarker {
  export type State = AngleSliderMarkerState
  export type Props = AngleSliderMarkerProps
}
