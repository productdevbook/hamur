'use client'
import type * as React from 'react'
import { formatAngleSliderValue } from '@hamur/ui-core'
import { angleSliderPrimitive, getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
import type { AngleSliderOptions, AngleSliderView } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { AngleSliderRootState } from '../root/AngleSliderRoot'

/**
 * Displays the value as text: "90°" by default.
 * Renders an `<output>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderValue = function AngleSliderValue(componentProps: AngleSliderValue.Props) {
  const instance = useRootInstance(instanceContext(angleSliderPrimitive), 'AngleSlider')
  const options = instance.options as AngleSliderOptions
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(options.locale)
  const value = getAngleSliderValue(instance.state as AngleSliderView, options)
  const formattedValue = formatAngleSliderValue(value, locale, options.format)
  const { children } = componentProps
  const props = {
    ...componentProps,
    children: typeof children === 'function' ? children(formattedValue, value) : formattedValue,
  }
  return usePart(instance, 'value', props as unknown as UsePartProps, 'output')
} as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderValue.Props, 'ref'> & React.RefAttributes<HTMLOutputElement>
>

export interface AngleSliderValueState extends AngleSliderRootState {}

export interface AngleSliderValueProps extends Omit<
  BaseUIComponentProps<'output', AngleSliderValueState>,
  'children'
> {
  /**
   * Replaces the text: receives the formatted value and the value in degrees.
   */
  children?: null | ((formattedValue: string, value: number) => React.ReactNode) | undefined
}

export namespace AngleSliderValue {
  export type State = AngleSliderValueState
  export type Props = AngleSliderValueProps
}
