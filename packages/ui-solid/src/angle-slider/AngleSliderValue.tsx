import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { formatAngleSliderValue } from '@hamur/ui-core'
import { angleSliderPrimitive, getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import type { AngleSliderRootState } from './context'

/**
 * Displays the value as text: "90°" by default.
 * Renders an `<output>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderValue(props: AngleSliderValueProps): JSX.Element {
  const instance = useRootInstance(angleSliderPrimitive, 'AngleSlider')
  const value = useSelect(instance, getAngleSliderValue)
  const format = useSelect(instance, (_, options) => options.format)
  const optionLocale = useSelect(instance, (_, options) => options.locale)
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(optionLocale)
  const slot = merge(props, {
    get children() {
      const formatted = formatAngleSliderValue(value(), locale(), format())
      return typeof props.children === 'function' ? props.children(formatted, value()) : formatted
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'output')
}

export interface AngleSliderValueState extends AngleSliderRootState {}

export interface AngleSliderValueProps
  extends
    Omit<PartProps<AngleSliderValueState>, 'children'>,
    Omit<JSX.OutputHTMLAttributes<HTMLOutputElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Replaces the text: receives the formatted value and the value in degrees.
   */
  children?: null | ((formattedValue: string, value: number) => JSX.Element) | undefined
}

export namespace AngleSliderValue {
  export type State = AngleSliderValueState
  export type Props = AngleSliderValueProps
}
