'use client'
import type * as React from 'react'
import { angleSliderPrimitive } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AngleSliderRoot } from '../root/AngleSliderRoot'

/**
 * The circle that takes presses and drags: the value follows the pointer's angle around its
 * center.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderControl = function AngleSliderControl(
  componentProps: AngleSliderControl.Props,
) {
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  return usePart(instance, 'control', componentProps as unknown as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderControl.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type AngleSliderControlState = AngleSliderRoot.State

export interface AngleSliderControlProps extends BaseUIComponentProps<
  'div',
  AngleSliderControl.State
> {}

export namespace AngleSliderControl {
  export type State = AngleSliderControlState
  export type Props = AngleSliderControlProps
}
