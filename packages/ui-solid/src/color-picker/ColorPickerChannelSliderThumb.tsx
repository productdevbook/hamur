import { createComponent, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ColorChannel, WorkingColor } from '@hamur/ui-core'
import { colorPickerChannelSliderPrimitive } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { invoke, usePart } from '../internals/primitive'
import { ScopeInput, rangeInputs, useScopeInstance } from './context'

/**
 * The thumb of a channel slider, placed from the channel's value. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerChannelSliderThumb(
  props: ColorPickerChannelSliderThumbProps,
): JSX.Element {
  const instance = useScopeInstance(
    colorPickerChannelSliderPrimitive,
    'ColorPickerChannelSlider',
    'ChannelSliderThumb',
  )
  const inputs = rangeInputs(instance)
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function' && children.length
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        createComponent(ScopeInput, {
          instance,
          slot: 'input',
          ref: inputs.ref('input'),
          get getAriaValueText() {
            return props.getAriaValueText
          },
        }),
      ]
    })
  return usePart(
    instance,
    'thumb',
    merge(omit(props, 'getAriaValueText', 'children'), {
      children: content,
      onChange(event: Event) {
        invoke((props as Record<string, unknown>).onChange, event)
        inputs.putBack(event)
      },
    }) as never,
    'div',
  )
}

export interface ColorPickerChannelSliderThumbState {
  /**
   * Whether a pointer drags on the slider.
   */
  dragging: boolean
  /**
   * Whether the thumb's input has focus.
   */
  focused: boolean
}

export interface ColorPickerChannelSliderThumbProps
  extends
    PartProps<ColorPickerChannelSliderThumbState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Replaces the value text: `channel` is the slider's channel, `color` the working color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export namespace ColorPickerChannelSliderThumb {
  export type State = ColorPickerChannelSliderThumbState
  export type Props = ColorPickerChannelSliderThumbProps
}
