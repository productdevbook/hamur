'use client'
import * as React from 'react'
import type { ColorChannel, WorkingColor } from '@hamur/ui-core'
import { colorPickerChannelSliderPrimitive } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { ScopeInput } from '../utils/ScopeInput'
import { useScopeInstance } from '../utils/colorPickerParts'

/**
 * The thumb of a channel slider, placed from the channel's value. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerChannelSliderThumb = function ColorPickerChannelSliderThumb(
  componentProps: ColorPickerChannelSliderThumb.Props,
) {
  const instance = useScopeInstance(
    colorPickerChannelSliderPrimitive,
    'ColorPickerChannelSlider',
    'ChannelSliderThumb',
  )
  const { getAriaValueText, children, ...rest } = componentProps
  const content = (
    <React.Fragment>
      {children}
      <ScopeInput instance={instance} slot="input" getAriaValueText={getAriaValueText} />
    </React.Fragment>
  )
  return usePart(instance, 'thumb', { ...(rest as UsePartProps), children: content }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerChannelSliderThumb.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface ColorPickerChannelSliderThumbProps extends BaseUIComponentProps<
  'div',
  ColorPickerChannelSliderThumbState
> {
  /**
   * Replaces the value text: `channel` is the slider's channel, `color` the working color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export namespace ColorPickerChannelSliderThumb {
  export type State = ColorPickerChannelSliderThumbState
  export type Props = ColorPickerChannelSliderThumbProps
}
