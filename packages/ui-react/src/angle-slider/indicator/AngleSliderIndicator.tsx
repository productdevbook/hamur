'use client'
import type * as React from 'react'
import { angleSliderPrimitive } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AngleSliderRoot } from '../root/AngleSliderRoot'

/**
 * A layer the size of its box turned to the value, so a needle drawn at its top points at the
 * value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderIndicator = function AngleSliderIndicator(
  componentProps: AngleSliderIndicator.Props,
) {
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  return usePart(instance, 'indicator', componentProps as unknown as UsePartProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderIndicator.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export type AngleSliderIndicatorState = AngleSliderRoot.State

export interface AngleSliderIndicatorProps extends BaseUIComponentProps<
  'div',
  AngleSliderIndicator.State
> {}

export namespace AngleSliderIndicator {
  export type State = AngleSliderIndicatorState
  export type Props = AngleSliderIndicatorProps
}
