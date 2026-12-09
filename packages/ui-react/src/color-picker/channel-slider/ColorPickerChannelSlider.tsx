'use client'
import type * as React from 'react'
import type { ColorChannel } from '@hamur/ui-core'
import {
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
} from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { usePickerInstance } from '../utils/colorPickerParts'

const Parts = createParts(
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
) as unknown as { Root: React.FC<Record<string, unknown>> }

/**
 * A slider for one channel of the color (hue, alpha, a channel of the color space, or red, green
 * or blue), with Slider's keys and pointer session.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerChannelSlider = function ColorPickerChannelSlider(
  componentProps: ColorPickerChannelSlider.Props,
) {
  const root = usePickerInstance()
  return <Parts.Root {...(componentProps as object)} root={root} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerChannelSlider.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorPickerChannelSliderState {
  /**
   * The slider's orientation.
   */
  orientation: Orientation
  /**
   * Whether a pointer drags on the slider.
   */
  dragging: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
}

export interface ColorPickerChannelSliderProps extends BaseUIComponentProps<
  'div',
  ColorPickerChannelSliderState
> {
  /**
   * The channel the slider changes.
   */
  channel: ColorChannel
  /**
   * The slider's orientation. A vertical slider reads from the bottom.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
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
