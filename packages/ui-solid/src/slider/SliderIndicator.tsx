import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { sliderParts } from './SliderRoot'
import type { SliderRootState } from './context'

/**
 * Visualizes the current value of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderIndicator(props: SliderIndicatorProps): JSX.Element {
  return createComponent(sliderParts.Indicator, props as never)
}

export interface SliderIndicatorState extends SliderRootState {}

export interface SliderIndicatorProps
  extends
    PartProps<SliderIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SliderIndicator {
  export type State = SliderIndicatorState
  export type Props = SliderIndicatorProps
}
