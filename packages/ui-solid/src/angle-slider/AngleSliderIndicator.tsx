import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { angleSliderParts } from './AngleSliderRoot'
import type { AngleSliderRootState } from './context'

/**
 * A layer the size of its box turned to the value, so a needle drawn at its top points at the
 * value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderIndicator(props: AngleSliderIndicatorProps): JSX.Element {
  return createComponent(angleSliderParts.Indicator, props as never)
}

export type AngleSliderIndicatorState = AngleSliderRootState

export interface AngleSliderIndicatorProps
  extends
    PartProps<AngleSliderIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AngleSliderIndicator {
  export type State = AngleSliderIndicatorState
  export type Props = AngleSliderIndicatorProps
}
