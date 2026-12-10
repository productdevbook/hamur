'use client'
import type * as React from 'react'
import { getSliderValueText, getSliderViewValues, sliderPrimitive } from '@hamur/ui-dom/slider'
import type { SliderOptions, SliderView } from '@hamur/ui-dom/slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { SliderRootState } from '../root/SliderRoot'

/**
 * Displays the current value of the slider as text.
 * Renders an `<output>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderValue(componentProps: SliderValue.Props) {
  const instance = useRootInstance(instanceContext(sliderPrimitive), 'Slider')
  const options = instance.options as SliderOptions
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(options.locale)
  const { values } = getSliderViewValues(instance.state as SliderView, options)
  const { formatted, text } = getSliderValueText(values, locale, options.format)
  const { children } = componentProps
  const props = {
    ...componentProps,
    children: typeof children === 'function' ? children(formatted, values) : text,
  }
  return usePart(instance, 'value', props as UsePartProps, 'output')
}

export interface SliderValueState extends SliderRootState {}

export interface SliderValueProps extends Omit<
  BaseUIComponentProps<'output', SliderValueState>,
  'children'
> {
  children?:
    | null
    | ((formattedValues: readonly string[], values: readonly number[]) => React.ReactNode)
    | undefined
}

export namespace SliderValue {
  export type State = SliderValueState
  export type Props = SliderValueProps
}
