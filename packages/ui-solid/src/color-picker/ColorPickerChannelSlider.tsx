import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ColorChannel } from '@hamur/ui-core'
import {
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
} from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { scopeOf } from './context'

const parts = createParts(
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
  undefined,
  scopeOf,
)

/**
 * A slider for one channel of the color (hue, alpha, a channel of the color space, or red, green
 * or blue), with Slider's keys and pointer session.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */

export function ColorPickerChannelSlider(props: ColorPickerChannelSliderProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ColorPickerChannelSliderState {
  /**
   * The slider's orientation.
   */
  orientation: 'horizontal' | 'vertical'
  /**
   * Whether a pointer drags on the slider.
   */
  dragging: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
}

export interface ColorPickerChannelSliderProps
  extends
    PartProps<ColorPickerChannelSliderState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The channel the slider changes.
   */
  channel: ColorChannel
  /**
   * The slider's orientation. A vertical slider reads from the bottom.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * The step of the arrow keys and the pointer. The channel's own by default.
   */
  step?: number | undefined
  /**
   * The step with Shift and Page Up or Page Down. The channel's own by default.
   */
  largeStep?: number | undefined
}

export namespace ColorPickerChannelSlider {
  export type State = ColorPickerChannelSliderState
  export type Props = ColorPickerChannelSliderProps
}
