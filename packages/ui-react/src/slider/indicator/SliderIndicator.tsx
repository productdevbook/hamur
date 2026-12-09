'use client'
import { sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import type { SliderOptions } from '@hamur/ui-dom/slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { SliderRootState } from '../root/SliderRoot'

/**
 * Visualizes the current value of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderIndicator(componentProps: SliderIndicator.Props) {
  const instance = useRootInstance(instanceContext(sliderPrimitive), 'Slider')
  const edge = (instance.options as SliderOptions).thumbAlignment === 'edge'
  const props = { suppressHydrationWarning: edge || undefined, ...componentProps }
  return usePart(instance, 'indicator', props as UsePartProps, sliderTags.indicator)
}

export interface SliderIndicatorState extends SliderRootState {}

export interface SliderIndicatorProps extends BaseUIComponentProps<'div', SliderIndicatorState> {}

export namespace SliderIndicator {
  export type State = SliderIndicatorState
  export type Props = SliderIndicatorProps
}
