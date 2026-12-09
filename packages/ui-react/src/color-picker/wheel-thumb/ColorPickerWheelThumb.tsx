'use client'
import * as React from 'react'
import { colorPickerWheelPrimitive } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { ScopeInput } from '../utils/ScopeInput'
import { useScopeInstance } from '../utils/colorPickerParts'

/**
 * The thumb of the wheel, placed on the ring at the hue's angle. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerWheelThumb = function ColorPickerWheelThumb(
  componentProps: ColorPickerWheelThumb.Props,
) {
  const instance = useScopeInstance(colorPickerWheelPrimitive, 'ColorPickerWheel', 'WheelThumb')
  const { children, ...rest } = componentProps
  const content = (
    <React.Fragment>
      {children}
      <ScopeInput instance={instance} slot="input" />
    </React.Fragment>
  )
  return usePart(instance, 'thumb', { ...(rest as UsePartProps), children: content }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerWheelThumb.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorPickerWheelThumbState {
  /**
   * Whether a pointer drags on the wheel.
   */
  dragging: boolean
  /**
   * Whether the thumb's input has focus.
   */
  focused: boolean
}

export interface ColorPickerWheelThumbProps extends BaseUIComponentProps<
  'div',
  ColorPickerWheelThumbState
> {}

export namespace ColorPickerWheelThumb {
  export type State = ColorPickerWheelThumbState
  export type Props = ColorPickerWheelThumbProps
}
