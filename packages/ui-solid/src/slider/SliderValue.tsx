import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getSliderValueText, getSliderViewValues, sliderPrimitive } from '@hamur/ui-dom/slider'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import type { SliderRootState } from './context'

/**
 * Displays the current value of the slider as text.
 * Renders an `<output>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderValue(props: SliderValueProps): JSX.Element {
  const instance = useRootInstance(sliderPrimitive, 'Slider')
  const values = useSelect(instance, (state, options) => getSliderViewValues(state, options).values)
  const format = useSelect(instance, (_, options) => options.format)
  const optionLocale = useSelect(instance, (_, options) => options.locale)
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(optionLocale)
  const slot = merge(props, {
    get children() {
      const { formatted, text } = getSliderValueText(values(), locale(), format())
      return typeof props.children === 'function' ? props.children(formatted, values()) : text
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'output')
}

type SliderValueChildren = (
  formattedValues: readonly string[],
  values: readonly number[],
) => JSX.Element

export interface SliderValueState extends SliderRootState {}

export interface SliderValueProps
  extends
    Omit<PartProps<SliderValueState>, 'children'>,
    Omit<JSX.OutputHTMLAttributes<HTMLOutputElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A function that renders the value. It receives the formatted values and the raw values.
   * Without it, the formatted values are rendered, joined by an en dash.
   */
  children?: null | SliderValueChildren | undefined
}

export namespace SliderValue {
  export type State = SliderValueState
  export type Props = SliderValueProps
}
